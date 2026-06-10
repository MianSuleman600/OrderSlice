import type { Request, Response } from "express";
import { PaymentRepository } from "./payment.repository.js";
import { GatewayAdapterRegistry, resolveCredentials } from "./gateway.adapter.js";
import { prisma } from "../../config/prisma.js";
import { env } from "../../config/env.js";
import type { PaymentGatewayProvider } from "../../../generated/prisma/client.js";

/**
 * Defense-in-depth amount check. Gateways echo the settled amount in MINOR
 * units (paisa/cents = rupees × 100). When that field is present on a
 * signature-verified payload, it MUST equal the amount we stored for this
 * transaction — otherwise a partial/over settlement would silently flip the
 * order to "paid". If the field is absent or unparseable we return true (the
 * signature already covers payload integrity, so we don't block a legitimate
 * settlement just because the gateway omitted the echo).
 */
function gatewayAmountMatches(
  storedAmount: { toString(): string } | number,
  reported: unknown,
  unit: "minor" | "major" = "minor",
): boolean {
  if (reported === undefined || reported === null || reported === "") {
    return true;
  }
  const num = Number(reported);
  if (!Number.isFinite(num)) return true;
  // Normalise both sides to minor units (paisa). JazzCash reports paisa
  // ("minor"); EasyPaisa reports rupees ("major").
  const reportedMinor = unit === "minor" ? Math.round(num) : Math.round(num * 100);
  const expectedMinor = Math.round(Number(storedAmount.toString()) * 100);
  return reportedMinor === expectedMinor;
}

/**
 * Keeps a webhook-settled transaction's linked Order paymentStatus in sync.
 * Only touches paymentStatus (never the kitchen order.status). Idempotent, and
 * a "failed" settlement never downgrades an order that is already "paid".
 */
async function syncOrderPaymentStatus(
  orderId: string | null | undefined,
  paymentStatus: "paid" | "failed" | "refunded",
) {
  if (!orderId) return;

  if (paymentStatus === "failed") {
    await prisma.order.updateMany({
      where: { id: orderId, NOT: { paymentStatus: "paid" } },
      data: { paymentStatus: "failed" },
    });
    return;
  }

  await prisma.order.updateMany({
    where: { id: orderId },
    data: { paymentStatus },
  });
}

export async function handleJazzCashWebhook(req: Request, res: Response) {
  const { pp_TxnRefNo, pp_ResponseCode, pp_ResponseMessage, pp_SecureHash, pp_Amount } = req.body;

  if (!pp_TxnRefNo || !pp_SecureHash) {
    return res.status(400).json({ success: false, message: "Missing required parameters" });
  }

  try {
    const transaction = await PaymentRepository.getTransactionByGatewayId(pp_TxnRefNo);
    if (!transaction) {
      return res.status(404).json({ success: false, message: "Transaction not found" });
    }

    // Already settled (either direction) — return 200 to stop JazzCash IPN retries.
    if (transaction.status === "succeeded" || transaction.status === "failed") {
      return res.status(200).json({ success: true, message: "Already processed" });
    }

    const adapter = GatewayAdapterRegistry.get(transaction.provider);
    const credentials = await resolveCredentials(transaction.shopId, transaction.provider);

    // Verify signature locally. verifyPayment returns false for two distinct reasons:
    //   A. HMAC mismatch  → untrusted payload, must reject
    //   B. HMAC valid but pp_ResponseCode != "000" → genuine payment decline
    const isLocallyVerified = await adapter.verifyPayment(
      {
        gatewayTxnId: pp_TxnRefNo,
        rawData: req.body,
      },
      credentials
    );

    if (!isLocallyVerified) {
      // Use the Inquiry API to resolve which case we're in.
      const statusResult = await adapter.checkStatus(pp_TxnRefNo, credentials);

      if (statusResult.isSettled) {
        // Case A resolved: HMAC issue but payment actually succeeded — mark paid.
        await PaymentRepository.updateTransaction(transaction.id, {
          status: "succeeded",
          processedAt: new Date(),
          gatewayResponse: (req.body ?? statusResult.gatewayData) as any,
        });
        await syncOrderPaymentStatus(transaction.orderId, "paid");
        return res.status(200).json({ success: true });
      }

      // Inquiry confirms not settled.
      if (pp_ResponseCode && pp_ResponseCode !== "000") {
        // Case B: HMAC was valid but payment was declined (e.g. 999, insufficient balance).
        // Inquiry agrees it's not settled → genuine decline. Mark failed, return 200
        // so JazzCash stops retrying this IPN.
        await PaymentRepository.updateTransaction(transaction.id, {
          status: "failed",
          errorMessage: pp_ResponseMessage ?? "Payment failed",
          gatewayResponse: req.body as any,
        });
        await syncOrderPaymentStatus(transaction.orderId, "failed");
        return res.status(200).json({ success: true });
      }

      // Case A: HMAC mismatch with no clear response code — reject as untrusted.
      return res.status(403).json({ success: false, message: "Signature verification failed" });
    }

    // Signature matched — reconcile the authenticated amount before settling.
    if (pp_ResponseCode === "000" && !gatewayAmountMatches(transaction.amount, pp_Amount)) {
      console.error(
        `[JazzCash webhook] AMOUNT MISMATCH for txn ${pp_TxnRefNo}: gateway pp_Amount=${pp_Amount} (paisa) vs stored=${transaction.amount} (Rs). Refusing to mark paid.`,
      );
      await PaymentRepository.updateTransaction(transaction.id, {
        status: "failed",
        errorMessage: "Amount mismatch between gateway and stored transaction",
        gatewayResponse: req.body as any,
      });
      await syncOrderPaymentStatus(transaction.orderId, "failed");
      return res.status(409).json({ success: false, message: "Amount mismatch" });
    }

    if (pp_ResponseCode === "000") {
      await PaymentRepository.updateTransaction(transaction.id, {
        status: "succeeded",
        processedAt: new Date(),
        gatewayResponse: req.body as any,
      });
      await syncOrderPaymentStatus(transaction.orderId, "paid");
    } else {
      await PaymentRepository.updateTransaction(transaction.id, {
        status: "failed",
        errorMessage: pp_ResponseMessage ?? "Payment failed",
        gatewayResponse: req.body as any,
      });
      await syncOrderPaymentStatus(transaction.orderId, "failed");
    }

    res.status(200).json({ success: true });
  } catch (error) {
    console.error("[JazzCash webhook] processing error:", error);
    res.status(500).json({ success: false, message: "Webhook processing failed" });
  }
}

export async function handleEasyPaisaWebhook(req: Request, res: Response) {
  const signature = req.headers["x-signature"] as string;
  // Easypaisa's authoritative IPN uses snake_case fields; accept the older
  // camelCase names too for backward compatibility.
  const b = req.body ?? {};
  const orderRef = b.order_id ?? b.orderRef ?? b.orderRefNumber;
  const status = b.transaction_status ?? b.status;
  const transactionRef = b.transaction_id ?? b.transactionRef;
  const reportedAmount = b.transaction_amount ?? b.amount;

  if (!orderRef) {
    return res.status(400).json({ status: "FAIL", message: "Missing order reference" });
  }

  try {
    const transaction = await PaymentRepository.getTransactionByGatewayId(orderRef);
    if (!transaction) {
      return res.status(404).json({ status: "FAIL", message: "Transaction not found" });
    }

    if (transaction.status === "succeeded") {
      return res.status(200).json({ status: "OK", message: "Already processed" });
    }

    const adapter = GatewayAdapterRegistry.get(transaction.provider);
    const credentials = await resolveCredentials(transaction.shopId, transaction.provider);

    // Verify signature locally over the EXACT raw body bytes (set by the
    // express.json verify hook for /api/v1/webhooks paths).
    const isLocallyVerified = await adapter.verifyPayment(
      {
        gatewayTxnId: orderRef,
        rawData: { ...req.body, signature },
        rawBody: (req as { rawBody?: string }).rawBody ?? JSON.stringify(req.body),
        signature,
      },
      credentials
    );

    if (!isLocallyVerified) {
      // Fallback: check status via S2S API
      const statusResult = await adapter.checkStatus(orderRef, credentials);
      if (!statusResult.isSettled) {
        return res.status(403).json({ status: "FAIL", message: "Invalid signature or payment failed" });
      }

      await PaymentRepository.updateTransaction(transaction.id, {
        status: "succeeded",
        processedAt: new Date(),
        transactionId: transactionRef ?? transaction.transactionId,
        gatewayResponse: (req.body ?? statusResult.gatewayData) as any,
      });
      await syncOrderPaymentStatus(transaction.orderId, "paid");
      return res.status(200).json({ status: "OK", message: "IPN received" });
    }

    const isSuccess = status === "PAID" || status === "success" || status === "OK";

    // Reconcile the reported amount before settling (EasyPaisa reports rupees).
    if (isSuccess && !gatewayAmountMatches(transaction.amount, reportedAmount, "major")) {
      console.error(
        `[EasyPaisa webhook] AMOUNT MISMATCH for txn ${orderRef}: gateway amount=${reportedAmount} (cents) vs stored=${transaction.amount} (Rs). Refusing to mark paid.`,
      );
      await PaymentRepository.updateTransaction(transaction.id, {
        status: "failed",
        errorMessage: "Amount mismatch between gateway and stored transaction",
        gatewayResponse: req.body as any,
      });
      await syncOrderPaymentStatus(transaction.orderId, "failed");
      return res.status(409).json({ status: "FAIL", message: "Amount mismatch" });
    }

    if (isSuccess) {
      await PaymentRepository.updateTransaction(transaction.id, {
        status: "succeeded",
        processedAt: new Date(),
        transactionId: transactionRef ?? transaction.transactionId,
        gatewayResponse: req.body as any,
      });
      await syncOrderPaymentStatus(transaction.orderId, "paid");
    } else {
      await PaymentRepository.updateTransaction(transaction.id, {
        status: "failed",
        errorMessage: "Payment failed or cancelled",
        gatewayResponse: req.body as any,
      });
      await syncOrderPaymentStatus(transaction.orderId, "failed");
    }

    res.status(200).json({ status: "OK", message: "IPN received" });
  } catch (error) {
    console.error("[EasyPaisa webhook] processing error:", error);
    res.status(500).json({ status: "FAIL", message: "Processing error" });
  }
}

// ── Browser return endpoints (hosted-checkout landing) ───────────────────────
// The gateway sends the customer's BROWSER here after payment (form POST for
// JazzCash, redirect for EasyPaisa). We verify, settle, then 302-redirect the
// browser to the customer-app result page carrying ?status & ?orderId.

function firstStr(v: unknown): string | undefined {
  if (typeof v === "string") return v;
  if (Array.isArray(v) && typeof v[0] === "string") return v[0];
  return undefined;
}

async function processGatewayReturn(provider: PaymentGatewayProvider, req: Request, res: Response) {
  let txnRef = firstStr(req.query.txnRef);
  // Fallback base when orderId is not yet known (e.g. transaction lookup failure).
  // We no longer read ppmpf_2 because JazzCash rejects URLs-with-query-params in
  // that field (pp_ResponseCode=110) and then excludes it from its own hash, causing
  // a guaranteed HMAC mismatch. The order path is reconstructed from the transaction.
  const fallbackBase = firstStr(req.query.redirect) || env.frontend.url || "https://order-slice-losz.vercel.app";

  const finish = (status: "success" | "failed" | "pending" | "error", orderId?: string | null) => {
    // Redirect to the specific order page when orderId is available so the customer
    // lands on the right page regardless of what was in the original form fields.
    const base = orderId
      ? `${env.frontend.url || "https://order-slice-losz.vercel.app"}/orders/${orderId}`
      : fallbackBase;
    const sep = base.includes("?") ? "&" : "?";
    const tail = `status=${status}${orderId ? `&orderId=${encodeURIComponent(orderId)}` : ""}`;
    return res.redirect(302, `${base}${sep}${tail}`);
  };

  let transaction = null;
  try {
    if (txnRef) {
      transaction = await PaymentRepository.getTransaction(txnRef);
    } else {
      // JazzCash echoes pp_TxnRefNo which maps to transactionId in DB.
      const gatewayTxnId = firstStr(req.body?.pp_TxnRefNo) || firstStr(req.query?.pp_TxnRefNo) || firstStr(req.body?.orderRefNum) || firstStr(req.query?.orderRefNum);
      if (gatewayTxnId) {
        transaction = await PaymentRepository.getTransactionByGatewayId(gatewayTxnId);
        if (transaction) {
          txnRef = transaction.id;
        }
      }
    }
  } catch (lookupErr) {
    console.error(`[${provider} return] DB lookup error:`, lookupErr);
    return finish("error");
  }

  if (!transaction) return finish("error");
  if (transaction.status === "succeeded") return finish("success", transaction.orderId);

  // Gateway result params arrive in the body (form POST) and/or query (redirect).
  const rawData = { ...(req.query as Record<string, unknown>), ...(req.body as Record<string, unknown>) } as Record<string, string>;

  try {
    const adapter = GatewayAdapterRegistry.get(transaction.provider);
    const credentials = await resolveCredentials(transaction.shopId, transaction.provider);

    const verified = await adapter.verifyPayment(
      {
        gatewayTxnId: transaction.transactionId ?? "",
        rawData,
        rawBody: (req as { rawBody?: string }).rawBody,
        signature: req.headers["x-signature"] as string | undefined,
      },
      credentials,
    );

    if (verified) {
      // JazzCash echoes pp_Amount in paisa ("minor"); EasyPaisa in rupees ("major").
      const reported = provider === "jazzcash" ? rawData.pp_Amount : (rawData.transaction_amount ?? rawData.amount);
      const unit = provider === "jazzcash" ? "minor" : "major";
      if (!gatewayAmountMatches(transaction.amount, reported, unit)) {
        await PaymentRepository.updateTransaction(transaction.id, {
          status: "failed",
          errorMessage: "Amount mismatch on gateway return",
          gatewayResponse: rawData as any,
        });
        await syncOrderPaymentStatus(transaction.orderId, "failed");
        return finish("failed", transaction.orderId);
      }
      await PaymentRepository.updateTransaction(transaction.id, {
        status: "succeeded",
        processedAt: new Date(),
        gatewayResponse: rawData as any,
      });
      await syncOrderPaymentStatus(transaction.orderId, "paid");
      return finish("success", transaction.orderId);
    }

    // Not verified. For JazzCash the ReturnURL POST IS the callback → it may have
    // failed, OR the Integrity Salt is misconfigured causing a false HMAC mismatch.
    // Mirror what the webhook handler does: fall back to the Inquiry API before
    // permanently marking failed, so a misconfigured salt doesn't strand customers.
    if (provider === "jazzcash") {
      const gatewayTxnId = firstStr(rawData.pp_TxnRefNo) || transaction.transactionId || undefined;
      if (gatewayTxnId) {
        try {
          const statusResult = await adapter.checkStatus(gatewayTxnId, credentials);
          if (statusResult.isSettled) {
            console.log(`[jazzcash return] Inquiry API confirmed payment settled despite local HMAC mismatch — marking succeeded. txn=${transaction.id}`);
            await PaymentRepository.updateTransaction(transaction.id, {
              status: "succeeded",
              processedAt: new Date(),
              gatewayResponse: rawData as any,
            });
            await syncOrderPaymentStatus(transaction.orderId, "paid");
            return finish("success", transaction.orderId);
          }
        } catch (inquiryErr) {
          console.error(`[jazzcash return] Inquiry API fallback failed:`, inquiryErr);
        }
      }
      // Inquiry confirmed not settled (or inquiry unavailable) → genuinely failed.
      await PaymentRepository.updateTransaction(transaction.id, {
        status: "failed",
        errorMessage: firstStr(rawData.pp_ResponseMessage) ?? "Payment was not completed",
        gatewayResponse: rawData as any,
      });
      await syncOrderPaymentStatus(transaction.orderId, "failed");
      return finish("failed", transaction.orderId);
    }
    // For EasyPaisa the IPN webhook is authoritative → leave pending; the IPN (or
    // the reconciliation cron) will settle it. The customer still sees a result.
    return finish("pending", transaction.orderId);
  } catch (error) {
    console.error(`[${provider} return] processing error:`, error);
    return finish("pending", transaction.orderId);
  }
}

export function handleJazzCashReturn(req: Request, res: Response) {
  return processGatewayReturn("jazzcash", req, res);
}

export function handleEasyPaisaReturn(req: Request, res: Response) {
  return processGatewayReturn("easypaisa", req, res);
}

