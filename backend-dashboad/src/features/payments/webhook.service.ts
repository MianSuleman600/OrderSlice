import type { Request, Response } from "express";
import { PaymentRepository } from "./payment.repository.js";
import { verifyHMAC } from "./encryption.service.js";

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

    const config = await PaymentRepository.getGatewayConfig(transaction.shopId, transaction.provider);
    if (!config?.encryptedSecretKey) {
      return res.status(500).json({ success: false, message: "Gateway not configured" });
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

  if (signature) {
    const config = await PaymentRepository.getPlatformSettings();
    if (config) {
      const secretKey = config.easypaisaSecretKey;
      if (secretKey) {
        const isValid = verifyHMAC(rawBody, signature, secretKey);
        if (!isValid) {
          return res.status(403).json({ status: "FAIL", message: "Invalid signature" });
        }
      }
    }
  }

  const { orderRef, status, transactionRef } = req.body;
  if (!orderRef) {
    return res.status(400).json({ status: "FAIL", message: "Missing order reference" });
  }

  try {
    const transaction = await PaymentRepository.getTransactionByGatewayId(orderRef);
    if (!transaction) {
      return res.status(404).json({ status: "FAIL", message: "Transaction not found" });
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
