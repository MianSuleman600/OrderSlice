import { Order } from "@/src/features/orders/schemas/orderSchemas";
import { formatPKR } from "@/src/features/orders/utils/orderUtils";

interface PrintReceiptProps {
  order: Order & { address?: string };
  shop: {
    name: string;
    address: string;
    phone: string;
    footerNote: string;
  };
}

export function PrintReceipt({ order, shop }: PrintReceiptProps) {
  return (
    /* FIX: Ensure 'hidden' is only for screen. 
       Added 'pb-10' to prevent the printer from cutting off the footer text.
    */
    <div className="hidden print:block receipt-print-area bg-white !text-black font-mono w-[80mm] mx-auto text-[12px] leading-tight pb-10">
      {/* SHOP HEADER */}
      <div className="text-center mb-4 border-b border-black pb-2">
        <h1 className="text-lg font-bold uppercase">{shop.name}</h1>
        <p>{shop.address}</p>
        <p>Ph: {shop.phone}</p>
      </div>

      {/* ORDER INFO */}
      <div className="mb-2 flex justify-between">
        <span className="font-bold">ID: #{order.id.slice(-6)}</span>
        <span>{new Date().toLocaleDateString()}</span>
      </div>
      <div className="mb-2 border-b border-black pb-1">
        <p className="font-bold uppercase">Customer: {order.customerName}</p>
        {/* Force visibility of address */}
        <p className="text-[10px] italic leading-tight">
          {order.address || "Counter Pickup"}
        </p>
      </div>

      {/* ITEMS TABLE */}
      <table className="w-full mb-3">
        <thead>
          <tr className="border-b border-black text-left">
            <th className="py-1">Item</th>
            <th className="text-center">Qty</th>
            <th className="text-right">Price</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.id} className="border-b border-gray-100 last:border-0">
              <td className="py-1">{item.name}</td>
              <td className="text-center">x{item.quantity}</td>
              <td className="text-right">{formatPKR(item.price * item.quantity)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* TOTALS */}
      <div className="border-t border-black pt-2 space-y-1">
        <div className="flex justify-between">
          <span>Subtotal:</span>
          <span>{formatPKR(order.subtotal)}</span>
        </div>
        <div className="flex justify-between border-b border-gray-100 pb-1">
          <span>Delivery:</span>
          <span>{formatPKR(order.deliveryFee)}</span>
        </div>
        <div className="flex justify-between font-bold text-sm pt-1">
          <span className="uppercase">Grand Total:</span>
          <span>{formatPKR(order.amount)}</span>
        </div>
      </div>

      {/* DYNAMIC FOOTER - Ensure no 'print:hidden' is nearby */}
      <div className="mt-6 text-center border-t border-dotted border-black pt-4">
        <p className="font-bold uppercase tracking-tight">{shop.footerNote}</p>
        <p className="text-[9px] mt-2 opacity-70 italic font-sans">
          Generated via OrderSlice Dashboard
        </p>
      </div>
    </div>
  );
}