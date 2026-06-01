import type { Request, Response } from "express";
import { PaymentRepository } from "./payment.repository.js";
import { decrypt, verifyHMAC } from "./encryption.service.js";
import { GatewayAdapterRegistry } from "./gateway.adapter.js";

function getDecryptedSecretKey(config: { encryptedSecretKey?: string | null; encryptedWebhookSecret?: string | null }): string | null {
  try {
    if (config.encryptedSecretKey) return decrypt(config.encryptedSecretKey);
    if (config.encryptedWebhookSecret) return decrypt(config.encryptedWebhookSecret);
    return null;
  } catch {
    return null;
  }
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

    if (transaction.status === "succeeded") {
      return res.status(200).json({ success: true, message: "Already processed" });
    }

    const config = await PaymentRepository.getGatewayConfig(transaction.shopId, transaction.provider);
    if (!config) {
      return res.status(500).json({ success: false, message: "Gateway not configured for this shop" });
    }

    const secretKey = getDecryptedSecretKey(config);
    if (!secretKey) {
      return res.status(500).json({ success: false, message: "Gateway credentials missing" });
    }

    const hashData = `${pp_TxnRefNo}&${pp_ResponseCode}`;
    const expectedHash = verifyHMAC(hashData, pp_SecureHash, secretKey);

    if (!expectedHash) {
      return res.status(403).json({ success: false, message: "Invalid signature" });
    }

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
  const rawBody = JSON.stringify(req.body);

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

    const config = await PaymentRepository.getGatewayConfig(transaction.shopId, transaction.provider);
    if (!config) {
      return res.status(500).json({ status: "FAIL", message: "Gateway not configured for this shop" });
    }

    const secretKey = getDecryptedSecretKey(config);
    if (secretKey && signature) {
      const isValid = verifyHMAC(rawBody, signature, secretKey);
      if (!isValid) {
        return res.status(403).json({ status: "FAIL", message: "Invalid signature" });
      }
    }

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
