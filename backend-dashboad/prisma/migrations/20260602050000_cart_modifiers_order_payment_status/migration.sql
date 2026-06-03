-- Customer-selected recipe modifiers persisted on the cart line.
ALTER TABLE "CartItem" ADD COLUMN "selectedModifiers" JSONB;

-- Denormalised payment state on the order, kept in sync by the payment flow.
CREATE TYPE "OrderPaymentStatus" AS ENUM ('unpaid', 'paid', 'refunded', 'failed');
ALTER TABLE "Order" ADD COLUMN "paymentStatus" "OrderPaymentStatus" NOT NULL DEFAULT 'unpaid';
