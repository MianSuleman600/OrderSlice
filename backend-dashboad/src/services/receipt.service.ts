import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';

const log = logger.child({ module: 'receipt' });

async function sendEmailReceipt(email: string, order: any, shopName: string) {
  const html = generateReceiptHtml(order, shopName);

  if (!env.smtp.isConfigured) {
    log.warn({ orderId: order.id }, 'SMTP not configured — skipping email receipt');
    return;
  }

  try {
    const transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: Number(env.smtp.port),
      auth: {
        user: env.smtp.user,
        pass: env.smtp.pass,
      },
    });

    await transporter.sendMail({
      from: `"${shopName}" <${env.smtp.from}>`,
      to: email,
      subject: `Order Receipt - ${shopName}`,
      html,
    });

    log.info({ orderId: order.id, email }, 'Receipt email sent');
  } catch (err) {
    log.error({ err, orderId: order.id }, 'Failed to send receipt email');
  }
}

function generateReceiptHtml(order: any, shopName: string): string {
  const items = order.items?.map((item: any) => `
    <tr>
      <td style="padding: 8px 0; border-bottom: 1px solid #eee;">${item.name} x${item.quantity}</td>
      <td style="padding: 8px 0; border-bottom: 1px solid #eee; text-align: right;">PKR ${Number(item.unitPrice) * item.quantity}</td>
    </tr>
  `).join('');

  return `
    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto;">
      <div style="background: #f97316; color: white; padding: 24px; text-align: center; border-radius: 12px 12px 0 0;">
        <h1 style="margin: 0; font-size: 20px;">${shopName}</h1>
        <p style="margin: 4px 0 0; opacity: 0.85;">Order Receipt</p>
      </div>
      <div style="padding: 24px; border: 1px solid #e5e5e5; border-top: none;">
        <p><strong>Order #:</strong> ${order.id.slice(-8).toUpperCase()}</p>
        <p><strong>Date:</strong> ${new Date(order.createdAt).toLocaleDateString('en-PK')}</p>
        <p><strong>Status:</strong> ${order.status}</p>

        <table style="width: 100%; margin-top: 16px;">
          <thead>
            <tr>
              <th style="text-align: left; padding: 8px 0; border-bottom: 2px solid #333;">Item</th>
              <th style="text-align: right; padding: 8px 0; border-bottom: 2px solid #333;">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${items}
          </tbody>
          <tfoot>
            <tr>
              <td style="padding: 12px 0 0;"><strong>Total</strong></td>
              <td style="padding: 12px 0 0; text-align: right;"><strong>PKR ${Number(order.totalAmount)}</strong></td>
            </tr>
          </tfoot>
        </table>

        <p style="margin-top: 24px; color: #666; font-size: 13px;">
          Thank you for your order! Visit us again.
        </p>
      </div>
    </div>
  `;
}

function generateWhatsAppMessage(order: any, shopName: string): string {
  const items = order.items?.map((item: any) =>
    `${item.name} x${item.quantity} = PKR ${Number(item.unitPrice) * item.quantity}`
  ).join('\n');

  return `🧾 *Order Receipt - ${shopName}*\n\nOrder #: ${order.id.slice(-8).toUpperCase()}\nStatus: ${order.status}\n\n${items}\n\nTotal: PKR ${Number(order.totalAmount)}\n\nThank you for your order!`;
}

export const ReceiptService = {
  async sendReceipt(order: any, customer: any, shopName: string) {
    if (customer?.email) {
      await sendEmailReceipt(customer.email, order, shopName);
    }

    return {
      emailSent: !!customer?.email,
      whatsappMessage: generateWhatsAppMessage(order, shopName),
      whatsappUrl: customer?.phone
        ? `https://wa.me/${String(customer.phone).replace(/^0/, '92')}?text=${encodeURIComponent(generateWhatsAppMessage(order, shopName))}`
        : null,
    };
  },

  generateWhatsAppMessage,
};
