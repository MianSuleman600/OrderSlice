const RAW_WHATSAPP = process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP?.trim() ?? '';
const WHATSAPP_DIGITS = RAW_WHATSAPP.replace(/\D/g, '');

export const SUPPORT_EMAIL = 'hello@orderslice.pk';

export const SUPPORT_WHATSAPP_NUMBER = WHATSAPP_DIGITS || null;

export function getWhatsAppSupportUrl(
  message = 'Assalam-o-Alaikum OrderSlice Support, I need help with my order.',
): string {
  const encoded = encodeURIComponent(message);
  if (WHATSAPP_DIGITS) {
    return `https://wa.me/${WHATSAPP_DIGITS}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}
