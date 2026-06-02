import "dotenv/config";
import { PrismaClient } from "../generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.DIRECT_URL! });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const SHOP_ID = "4db24331-6189-4650-9773-91de0be4172e";
const DAY_MS = 86400000;
const HOUR_MS = 3600000;
const NOW = Date.now();

function hoursAgo(h: number): Date {
  return new Date(NOW - h * HOUR_MS);
}

type OrderSeedStatus = "new" | "accepted" | "preparing" | "ready" | "dispatched" | "delivered" | "cancelled";
type OrderSeedType = "delivery" | "takeaway" | "dine_in" | "online";
type PaymentSeedType = "cash" | "online" | "jazzcash" | "easypaisa";

const ORDERS_SEED: Array<{
  status: OrderSeedStatus;
  orderType: OrderSeedType;
  paymentType: PaymentSeedType;
  createdAt: Date;
  tableNumber: string | null;
  items: Array<{ name: string; quantity: number; unitPrice: number; sizeName?: string | null }>;
}> = [
  // ── Today's active orders ──
  {
    status: "preparing", orderType: "delivery", paymentType: "cash",
    createdAt: hoursAgo(1), tableNumber: null,
    items: [
      { name: "Chicken Fajita Pizza", quantity: 1, unitPrice: 850, sizeName: "Large" },
      { name: "Garlic Bread", quantity: 2, unitPrice: 250 },
    ],
  },
  {
    status: "new", orderType: "dine_in", paymentType: "online",
    createdAt: hoursAgo(1.5), tableNumber: "5",
    items: [
      { name: "Beef Burger", quantity: 2, unitPrice: 420 },
      { name: "French Fries", quantity: 1, unitPrice: 250, sizeName: "Large" },
      { name: "Coca Cola", quantity: 2, unitPrice: 80 },
    ],
  },
  {
    status: "ready", orderType: "delivery", paymentType: "jazzcash",
    createdAt: hoursAgo(2), tableNumber: null,
    items: [
      { name: "Chicken Tikka Pizza", quantity: 1, unitPrice: 720, sizeName: "Medium" },
    ],
  },
  {
    status: "accepted", orderType: "takeaway", paymentType: "cash",
    createdAt: hoursAgo(2.5), tableNumber: null,
    items: [
      { name: "BBQ Wings", quantity: 6, unitPrice: 120 },
      { name: "Pasta Alfredo", quantity: 1, unitPrice: 490 },
    ],
  },
  // ── Today's completed orders ──
  {
    status: "delivered", orderType: "delivery", paymentType: "easypaisa",
    createdAt: hoursAgo(3.5), tableNumber: null,
    items: [
      { name: "Lahori Pizza", quantity: 1, unitPrice: 950, sizeName: "Large" },
      { name: "Drink", quantity: 1, unitPrice: 70 },
    ],
  },
  {
    status: "delivered", orderType: "delivery", paymentType: "cash",
    createdAt: hoursAgo(4), tableNumber: null,
    items: [
      { name: "Chicken Shawarma", quantity: 3, unitPrice: 180 },
      { name: "Garlic Sauce", quantity: 2, unitPrice: 30 },
    ],
  },
  {
    status: "delivered", orderType: "dine_in", paymentType: "online",
    createdAt: hoursAgo(5), tableNumber: "3",
    items: [
      { name: "Margherita Pizza", quantity: 1, unitPrice: 650, sizeName: "Medium" },
      { name: "Drink", quantity: 1, unitPrice: 70 },
    ],
  },
  // ── Yesterday's orders ──
  {
    status: "delivered", orderType: "delivery", paymentType: "jazzcash",
    createdAt: hoursAgo(20), tableNumber: null,
    items: [
      { name: "Chicken Fajita Pizza", quantity: 1, unitPrice: 850, sizeName: "Large" },
      { name: "Drink", quantity: 2, unitPrice: 70 },
    ],
  },
  {
    status: "delivered", orderType: "delivery", paymentType: "cash",
    createdAt: hoursAgo(22), tableNumber: null,
    items: [
      { name: "Zinger Burger", quantity: 2, unitPrice: 340 },
      { name: "French Fries", quantity: 1, unitPrice: 170, sizeName: "Half" },
    ],
  },
  {
    status: "delivered", orderType: "takeaway", paymentType: "cash",
    createdAt: hoursAgo(24), tableNumber: null,
    items: [
      { name: "Deal 1", quantity: 1, unitPrice: 550 },
    ],
  },
  // ── 3 days ago ──
  {
    status: "delivered", orderType: "delivery", paymentType: "online",
    createdAt: hoursAgo(52), tableNumber: null,
    items: [
      { name: "Urban Special Pizza", quantity: 1, unitPrice: 1299, sizeName: "Large" },
      { name: "Crispy Wings 5pcs", quantity: 1, unitPrice: 250 },
      { name: "Cola 1.5 Ltr", quantity: 1, unitPrice: 150 },
    ],
  },
  {
    status: "delivered", orderType: "delivery", paymentType: "jazzcash",
    createdAt: hoursAgo(54), tableNumber: null,
    items: [
      { name: "Chicken Tikka Pizza", quantity: 1, unitPrice: 850, sizeName: "Medium" },
    ],
  },
  // ── 7 days ago ──
  {
    status: "delivered", orderType: "delivery", paymentType: "easypaisa",
    createdAt: hoursAgo(120), tableNumber: null,
    items: [
      { name: "Mighty Burger", quantity: 2, unitPrice: 650 },
      { name: "Cola 500 Ml", quantity: 2, unitPrice: 80 },
      { name: "French Fries", quantity: 1, unitPrice: 300, sizeName: "Full" },
    ],
  },
  {
    status: "delivered", orderType: "delivery", paymentType: "cash",
    createdAt: hoursAgo(126), tableNumber: null,
    items: [
      { name: "Deal 2", quantity: 1, unitPrice: 770 },
    ],
  },
  {
    status: "cancelled", orderType: "delivery", paymentType: "jazzcash",
    createdAt: hoursAgo(48), tableNumber: null,
    items: [
      { name: "Tandoori Pizza", quantity: 1, unitPrice: 800, sizeName: "Large" },
      { name: "Drink", quantity: 1, unitPrice: 70 },
    ],
  },
  // ── 14 days ago ──
  {
    status: "delivered", orderType: "delivery", paymentType: "cash",
    createdAt: hoursAgo(200), tableNumber: null,
    items: [
      { name: "Chicken Fajita Pizza", quantity: 1, unitPrice: 430, sizeName: "Small" },
    ],
  },
  {
    status: "delivered", orderType: "dine_in", paymentType: "online",
    createdAt: hoursAgo(220), tableNumber: "7",
    items: [
      { name: "Beef Burger", quantity: 2, unitPrice: 420 },
      { name: "French Fries", quantity: 1, unitPrice: 250, sizeName: "Large" },
    ],
  },
  {
    status: "delivered", orderType: "delivery", paymentType: "easypaisa",
    createdAt: hoursAgo(240), tableNumber: null,
    items: [
      { name: "Chicken Fajita Pizza", quantity: 1, unitPrice: 1199, sizeName: "Large" },
    ],
  },
  // ── 21 days ago ──
  {
    status: "delivered", orderType: "delivery", paymentType: "jazzcash",
    createdAt: hoursAgo(340), tableNumber: null,
    items: [
      { name: "Urban Special Pizza", quantity: 1, unitPrice: 1699, sizeName: "XL" },
    ],
  },
  {
    status: "delivered", orderType: "delivery", paymentType: "online",
    createdAt: hoursAgo(360), tableNumber: null,
    items: [
      { name: "Margherita Pizza", quantity: 1, unitPrice: 650, sizeName: "Medium" },
    ],
  },
  // ── 28 days ago ──
  {
    status: "delivered", orderType: "delivery", paymentType: "cash",
    createdAt: hoursAgo(500), tableNumber: null,
    items: [
      { name: "Zinger Shawarma", quantity: 3, unitPrice: 299 },
      { name: "Cola 500 Ml", quantity: 2, unitPrice: 80 },
      { name: "French Fries", quantity: 1, unitPrice: 170, sizeName: "Half" },
    ],
  },
  {
    status: "delivered", orderType: "takeaway", paymentType: "easypaisa",
    createdAt: hoursAgo(550), tableNumber: null,
    items: [
      { name: "Deal 3", quantity: 1, unitPrice: 999 },
    ],
  },
];

async function seedOrders() {
  console.log("Seeding orders for shop:", SHOP_ID);

  // Get or create a walk-in customer
  let customerId: string | null = null;
  const existingCustomer = await prisma.customer.findFirst();
  if (existingCustomer) {
    customerId = existingCustomer.id;
  }

  // Get a real menu item ID for the order item FK
  const menuItemIds = await prisma.menuItem.findMany({ where: { shopId: SHOP_ID }, select: { id: true } });
  const fallbackMenuItemId = menuItemIds[0]?.id || "00000000-0000-0000-0000-000000000000";

  let created = 0;
  for (const order of ORDERS_SEED) {
    const createdAt = order.createdAt;
    const updatedAt = new Date(createdAt.getTime() + Math.random() * 30 * 60000); // 0-30 min later

    const subtotal = order.items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
    const tax = Math.round(subtotal * 0.15 * 100) / 100;
    const deliveryFee = order.orderType === "delivery" ? 50 : 0;
    const total = subtotal + tax + deliveryFee;

    const newOrder = await prisma.order.create({
      data: {
        shopId: SHOP_ID,
        customerId,
        status: order.status,
        orderType: order.orderType,
        totalAmount: total,
        paymentType: order.paymentType,
        tableNumber: order.tableNumber,
        taxAmount: tax,
        deliveryFee,
        createdAt,
        updatedAt,
        items: {
          create: order.items.map((item) => ({
            name: item.name,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            baseUnitPrice: item.unitPrice,
            subtotal: item.unitPrice * item.quantity,
            sizeName: item.sizeName,
            menuItemId: fallbackMenuItemId,
          })),
        },
      },
    });

    // Create payment transaction for online payments (not cash on delivery)
    if (order.paymentType !== "cash") {
      const provider = order.paymentType === "online" ? "jazzcash" as const : order.paymentType as "jazzcash" | "easypaisa";
      await prisma.paymentTransaction.create({
        data: {
          shopId: SHOP_ID,
          orderId: newOrder.id,
          amount: total,
          status: order.status === "cancelled" ? "refunded" as const : "succeeded" as const,
          provider,
          createdAt,
          transactionId: `TXN-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        },
      });
    }

    created++;
  }

  console.log(`Created ${created} orders with items & payment transactions.`);

  // Show summary
  const counts = await prisma.order.groupBy({
    by: ["status"],
    where: { shopId: SHOP_ID },
    _count: true,
  });
  console.log("\nOrder summary by status:");
  for (const row of counts) {
    console.log(`  ${row.status}: ${row._count}`);
  }
}

seedOrders()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
