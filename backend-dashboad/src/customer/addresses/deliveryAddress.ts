import { AppError } from "../../utils/AppError.js";
import { isWithinServiceRadius } from "../../utils/geo.utils.js";

export function assertDeliveryRadius(
  shop: { latitude: number | null; longitude: number | null; serviceRadiusKm: number } | null,
  address: { latitude: number | null; longitude: number | null },
) {
  if (!shop || shop.latitude == null || shop.longitude == null ||
      address.latitude == null || address.longitude == null) {
    throw new AppError("A shop pin and delivery pin are required to verify delivery.", 422, "DELIVERY_PIN_REQUIRED");
  }
  if (!isWithinServiceRadius(shop.latitude, shop.longitude, address.latitude, address.longitude, shop.serviceRadiusKm)) {
    throw new AppError(
      `Delivery address is outside the shop's service area (${shop.serviceRadiusKm} km radius).`,
      400,
      "OUT_OF_DELIVERY_AREA",
    );
  }
}

export function normalizePakistaniMobile(value: string | null | undefined): string | null {
  const phone = value?.trim().replace(/[\s()-]/g, "");
  if (!phone) return null;
  if (/^03\d{9}$/.test(phone)) return `+92${phone.slice(1)}`;
  return /^\+923\d{9}$/.test(phone) ? phone : null;
}

export function deliveryRecipient(data: {
  isForSomeoneElse?: boolean | undefined;
  recipientName?: string | null | undefined;
  recipientPhone?: string | null | undefined;
}) {
  if (!data.isForSomeoneElse) {
    return { isForSomeoneElse: false, recipientName: null, recipientPhone: null };
  }

  const recipientName = data.recipientName?.trim();
  const recipientPhone = normalizePakistaniMobile(data.recipientPhone);
  if (!recipientName || !recipientPhone) {
    throw new AppError("Enter the recipient's name and a valid Pakistani mobile number", 422, "INVALID_RECIPIENT");
  }
  return { isForSomeoneElse: true, recipientName, recipientPhone };
}
