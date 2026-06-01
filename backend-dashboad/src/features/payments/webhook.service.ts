import type { Request, Response } from "express";
import { PaymentRepository } from "./payment.repository.js";
import { GatewayAdapterRegistry, resolveCredentials } from "./gateway.adapter.js";

export async function handleJazzCashWebhook(req: Request, res: Response) {
  const { pp_TxnRefNo, pp_ResponseCode, pp_ResponseMessage, pp_SecureHash } = req.body;

  if (!pp_TxnRefNo || !pp_SecureHash) {
    return res.status(400).json({ success: false, message: "Missing required parameters" });
  }

  try {
    const transaction = await PaymentRepository.getTransactionByGatewayId(pp_TxnRefNo);
    if (!transaction) {
      return res.status(404).json({ success: false, message: "Transaction not found" });
    }

    if (transaction.status === "succeeded") {
      return res.status(200).json({ success: true, message: "Already processed" });
    }

    const adapter = GatewayAdapterRegistry.get(transaction.provider);
    const credentials = await resolveCredentials(transaction.shopId, transaction.provider);

    // Verify signature locally
    const isLocallyVerified = await adapter.verifyPayment(
      {
        gatewayTxnId: pp_TxnRefNo,
        rawData: req.body,
      },
      credentials
    );

    if (!isLocallyVerified) {
      // Fallback: check status via S2S API
      const statusResult = await adapter.checkStatus(pp_TxnRefNo, credentials);
      if (!statusResult.isSettled) {
        return res.status(403).json({ success: false, message: "Invalid signature or payment failed" });
      }

      await PaymentRepository.updateTransaction(transaction.id, {
        status: "succeeded",
        processedAt: new Date(),
        gatewayResponse: (req.body ?? statusResult.gatewayData) as any,
      });
      return res.status(200).json({ success: true });
    }

    // Signature matched
    if (pp_ResponseCode === "000") {
      await PaymentRepository.updateTransaction(transaction.id, {
        status: "succeeded",
        processedAt: new Date(),
        gatewayResponse: req.body as any,
      });
    } else {
      await PaymentRepository.updateTransaction(transaction.id, {
        status: "failed",
        errorMessage: pp_ResponseMessage ?? "Payment failed",
        gatewayResponse: req.body as any,
      });
    }

    res.status(200).json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: "Webhook processing failed" });
  }
}

export async function handleEasyPaisaWebhook(req: Request, res: Response) {
  const signature = req.headers["x-signature"] as string;
  const { orderRef, status, transactionRef } = req.body;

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

    // Verify signature locally
    const isLocallyVerified = await adapter.verifyPayment(
      {
        gatewayTxnId: orderRef,
        rawData: { ...req.body, signature },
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
      return res.status(200).json({ status: "OK", message: "IPN received" });
    }

    // Signature matched
    if (status === "success" || status === "OK") {
      await PaymentRepository.updateTransaction(transaction.id, {
        status: "succeeded",
        processedAt: new Date(),
        transactionId: transactionRef ?? transaction.transactionId,
        gatewayResponse: req.body as any,
      });
    } else {
      await PaymentRepository.updateTransaction(transaction.id, {
        status: "failed",
        errorMessage: "Payment failed or cancelled",
        gatewayResponse: req.body as any,
      });
    }

    res.status(200).json({ status: "OK", message: "IPN received" });
  } catch (error) {
    res.status(500).json({ status: "FAIL", message: "Processing error" });
  }
}

