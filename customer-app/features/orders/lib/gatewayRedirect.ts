import type { PaymentInitResult } from '../types';

/**
 * Sends the customer to the payment gateway's hosted checkout.
 *
 * JazzCash and EasyPaisa both require a browser FORM-POST (not a GET redirect),
 * so when the backend returns `formPost` we build a hidden form and submit it.
 * A plain `redirectUrl` (GET) is still supported as a fallback.
 *
 * Returns true if a redirect/submit was triggered, false if there was nothing
 * to redirect to (caller should then route to the order page).
 */
export function redirectToGateway(result: PaymentInitResult | null | undefined): boolean {
  if (!result) return false;
  if (typeof window === 'undefined') return false;

  if (result.formPost?.url && result.formPost.fields) {
    const { url, fields } = result.formPost;
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = url;
    form.style.display = 'none';

    for (const [name, value] of Object.entries(fields)) {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = name;
      input.value = value ?? '';
      form.appendChild(input);
    }

    document.body.appendChild(form);
    form.submit();
    return true;
  }

  if (result.redirectUrl) {
    window.location.href = result.redirectUrl;
    return true;
  }

  return false;
}
