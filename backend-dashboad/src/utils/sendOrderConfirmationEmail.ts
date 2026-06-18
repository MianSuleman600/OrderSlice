import nodemailer from "nodemailer";
import { env } from "../config/env.js";

interface OrderItem {
  name: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

interface SendOrderConfirmationEmailInput {
  to: string;
  orderId: string;
  shopName: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  taxAmount: number;
  totalAmount: number;
  orderType: string;
  paymentType: string | null | undefined;
}

function paymentLabel(type: string | null | undefined): string {
  if (type === "jazzcash") return "JazzCash";
  if (type === "easypaisa") return "EasyPaisa";
  if (type === "cash") return "Cash on Delivery";
  return type ?? "N/A";
}

function orderTypeLabel(type: string): string {
  if (type === "delivery" || type === "online") return "Home Delivery";
  if (type === "takeaway") return "Takeaway / Pickup";
  if (type === "dine_in") return "Dine In";
  return type;
}

function formatPKR(amount: number): string {
  return `Rs. ${amount.toFixed(0)}`;
}

function buildHtml(input: SendOrderConfirmationEmailInput): string {
  const shortId = input.orderId.slice(-6).toUpperCase();
  const itemRows = input.items
    .map(
      (i) =>
        `<tr>
          <td style="padding:6px 0;border-bottom:1px solid #f0f0f0;">${i.name}</td>
          <td style="padding:6px 0;border-bottom:1px solid #f0f0f0;text-align:center;">${i.quantity}</td>
          <td style="padding:6px 0;border-bottom:1px solid #f0f0f0;text-align:right;">${formatPKR(i.subtotal)}</td>
        </tr>`,
    )
    .join("\n");

  const deliveryRow =
    input.deliveryFee > 0
      ? `<tr><td style="padding:4px 0;color:#666;">Delivery Fee</td><td style="padding:4px 0;text-align:right;">${formatPKR(input.deliveryFee)}</td></tr>`
      : "";

  const taxRow =
    input.taxAmount > 0
      ? `<tr><td style="padding:4px 0;color:#666;">Tax</td><td style="padding:4px 0;text-align:right;">${formatPKR(input.taxAmount)}</td></tr>`
      : "";

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:24px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;max-width:600px;width:100%;">

        <!-- Header -->
        <tr><td style="background:#e8363a;padding:28px 32px;text-align:center;">
          <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:900;letter-spacing:0.5px;">Order Confirmed!</h1>
          <p style="margin:8px 0 0;color:#ffcccc;font-size:13px;">Thank you for ordering from ${input.shopName}</p>
        </td></tr>

        <!-- Order ID -->
        <tr><td style="padding:24px 32px 0;text-align:center;">
          <p style="margin:0;font-size:12px;color:#888;text-transform:uppercase;letter-spacing:1px;">Order Number</p>
          <p style="margin:4px 0 0;font-size:28px;font-weight:900;color:#1a1a1a;font-family:monospace;">#${shortId}</p>
          <p style="margin:8px 0 0;font-size:12px;color:#666;">${orderTypeLabel(input.orderType)} &bull; ${paymentLabel(input.paymentType)}</p>
        </td></tr>

        <!-- Items -->
        <tr><td style="padding:24px 32px 0;">
          <p style="margin:0 0 12px;font-size:12px;font-weight:700;color:#888;text-transform:uppercase;letter-spacing:0.8px;">Your Order</p>
          <table width="100%" cellpadding="0" cellspacing="0">
            <thead>
              <tr style="border-bottom:2px solid #f0f0f0;">
                <th style="padding:6px 0;text-align:left;font-size:11px;color:#888;font-weight:700;text-transform:uppercase;">Item</th>
                <th style="padding:6px 0;text-align:center;font-size:11px;color:#888;font-weight:700;text-transform:uppercase;">Qty</th>
                <th style="padding:6px 0;text-align:right;font-size:11px;color:#888;font-weight:700;text-transform:uppercase;">Price</th>
              </tr>
            </thead>
            <tbody>${itemRows}</tbody>
          </table>
        </td></tr>

        <!-- Totals -->
        <tr><td style="padding:16px 32px 0;">
          <table width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;">
            <tr><td style="padding:4px 0;color:#666;">Subtotal</td><td style="padding:4px 0;text-align:right;">${formatPKR(input.subtotal)}</td></tr>
            ${deliveryRow}
            ${taxRow}
            <tr style="border-top:2px solid #1a1a1a;">
              <td style="padding:10px 0 4px;font-size:15px;font-weight:900;color:#1a1a1a;">Total</td>
              <td style="padding:10px 0 4px;font-size:15px;font-weight:900;color:#e8363a;text-align:right;">${formatPKR(input.totalAmount)}</td>
            </tr>
          </table>
        </td></tr>

        <!-- Footer -->
        <tr><td style="padding:24px 32px 28px;text-align:center;border-top:1px solid #f0f0f0;margin-top:16px;">
          <p style="margin:0;font-size:12px;color:#aaa;">We'll keep you updated on your order status.</p>
          <p style="margin:8px 0 0;font-size:11px;color:#ccc;">Powered by OrderSlice</p>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function buildText(input: SendOrderConfirmationEmailInput): string {
  const shortId = input.orderId.slice(-6).toUpperCase();
  const lines = [
    `Order Confirmed! — ${input.shopName}`,
    `Order #${shortId}`,
    `${orderTypeLabel(input.orderType)} | ${paymentLabel(input.paymentType)}`,
    "",
    "Items:",
    ...input.items.map((i) => `  ${i.name} x${i.quantity} — ${formatPKR(i.subtotal)}`),
    "",
    `Subtotal: ${formatPKR(input.subtotal)}`,
    ...(input.deliveryFee > 0 ? [`Delivery: ${formatPKR(input.deliveryFee)}`] : []),
    ...(input.taxAmount > 0 ? [`Tax: ${formatPKR(input.taxAmount)}`] : []),
    `Total: ${formatPKR(input.totalAmount)}`,
    "",
    "Thank you for your order!",
  ];
  return lines.join("\n");
}

export async function sendOrderConfirmationEmail(
  input: SendOrderConfirmationEmailInput,
): Promise<void> {
  if (!env.smtp.isConfigured) {
    console.info("[Email] SMTP not configured — order confirmation email skipped.");
    return;
  }

  const transporter = nodemailer.createTransport({
    host:   env.smtp.host,
    port:   env.smtp.port,
    secure: env.smtp.port === 465,
    auth: { user: env.smtp.user!, pass: env.smtp.pass! },
  });

  const shortId = input.orderId.slice(-6).toUpperCase();

  await transporter.sendMail({
    from:    env.smtp.from,
    to:      input.to,
    subject: `Order #${shortId} confirmed — ${input.shopName}`,
    text:    buildText(input),
    html:    buildHtml(input),
  });
}
