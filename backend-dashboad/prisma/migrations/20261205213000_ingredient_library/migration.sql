BEGIN;

-- AlterTable
ALTER TABLE "ShopSettings" ADD COLUMN     "showInstructionChips" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "MenuItem" ADD COLUMN     "nameUr" TEXT,
ADD COLUMN     "spiceLevel" INTEGER;

-- AlterTable
ALTER TABLE "Modifier" ADD COLUMN     "ingredientId" TEXT;

-- AlterTable
ALTER TABLE "Variant" ADD COLUMN     "servesPeople" INTEGER,
ADD COLUMN     "slices" INTEGER;

-- AlterTable
ALTER TABLE "InventoryItem" ADD COLUMN     "ingredientId" TEXT;

-- CreateTable
CREATE TABLE "Ingredient" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "nameUr" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "isVeg" BOOLEAN,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Ingredient_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Ingredient_slug_key" ON "Ingredient"("slug");

-- AddForeignKey
ALTER TABLE "Modifier" ADD CONSTRAINT "Modifier_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "Ingredient"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryItem" ADD CONSTRAINT "InventoryItem_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "Ingredient"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Ingredient" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "Ingredient" FROM anon, authenticated;
ALTER TABLE "MenuItem" ADD CONSTRAINT "MenuItem_spiceLevel_check" CHECK ("spiceLevel" BETWEEN 0 AND 3);
ALTER TABLE "Variant" ADD CONSTRAINT "Variant_servesPeople_check" CHECK ("servesPeople" > 0);
ALTER TABLE "Variant" ADD CONSTRAINT "Variant_slices_check" CHECK ("slices" > 0);

INSERT INTO "Ingredient" ("id", "slug", "nameEn", "nameUr", "imageUrl", "isVeg", "updatedAt")
SELECT gen_random_uuid()::text, slug, name_en, name_ur, '/ingredients/' || slug || '.webp', veg, CURRENT_TIMESTAMP
FROM (VALUES
  ('achar', 'Achar', 'اچار', true),
  ('bbq-sauce', 'BBQ Sauce', 'بار بی کیو ساس', NULL),
  ('beef-patty', 'Beef Patty', 'بیف پیٹی', false),
  ('beef-pepperoni', 'Beef Pepperoni', 'بیف پیپرونی', false),
  ('black-olives', 'Black Olives', 'کالے زیتون', true),
  ('black-pepper', 'Black Pepper', 'کالی مرچ', true),
  ('burger-bun', 'Burger Bun', 'برگر بن', NULL),
  ('capsicum', 'Capsicum', 'شملہ مرچ', true),
  ('chapli-kabab', 'Chapli Kabab', 'چپلی کباب', false),
  ('cheddar-cheese', 'Cheddar Cheese', 'چیڈر چیز', NULL),
  ('chicken-fajita', 'Chicken Fajita', 'چکن فجیتا', false),
  ('chicken-patty', 'Chicken Patty', 'چکن پیٹی', false),
  ('chicken-sausage', 'Chicken Sausage', 'چکن ساسیج', false),
  ('chicken-shawarma', 'Chicken Shawarma', 'چکن شوارما', false),
  ('chicken-tikka', 'Chicken Tikka', 'چکن تکہ', false),
  ('chilli-flakes', 'Chilli Flakes', 'کٹی لال مرچ', true),
  ('chilli-garlic-sauce', 'Chilli Garlic Sauce', 'مرچ لہسن کی ساس', NULL),
  ('coleslaw', 'Coleslaw', 'کول سلا', NULL),
  ('coriander', 'Coriander', 'دھنیا', true),
  ('cucumber', 'Cucumber', 'کھیرا', true),
  ('french-fries', 'French Fries', 'فرنچ فرائز', true),
  ('fried-egg', 'Fried Egg', 'تلا ہوا انڈا', false),
  ('garlic-mayo', 'Garlic Mayo', 'گارلک مایونیز', NULL),
  ('green-chilli', 'Green Chilli', 'ہری مرچ', true),
  ('hari-chutney', 'Hari Chutney', 'ہری چٹنی', NULL),
  ('hot-sauce', 'Hot Sauce', 'تیز مرچ کی ساس', NULL),
  ('imli-chutney', 'Imli Chutney', 'املی کی چٹنی', NULL),
  ('jalapeno', 'Jalapeño', 'ہالاپینو', true),
  ('ketchup', 'Ketchup', 'کیچپ', true),
  ('lemon', 'Lemon', 'لیموں', true),
  ('lettuce', 'Lettuce', 'سلاد پتہ', true),
  ('malai-boti', 'Malai Boti', 'ملائی بوٹی', false),
  ('mayonnaise', 'Mayonnaise', 'مایونیز', NULL),
  ('mint', 'Mint', 'پودینہ', true),
  ('mozzarella-cheese', 'Mozzarella Cheese', 'موزریلا چیز', NULL),
  ('mushroom', 'Mushroom', 'مشروم', true),
  ('mustard', 'Mustard', 'سرسوں', true),
  ('naan', 'Naan', 'نان', NULL),
  ('onion', 'Onion', 'پیاز', true),
  ('oregano', 'Oregano', 'اوریگانو', true),
  ('pan-crust', 'Pan Crust', 'پین کرسٹ', NULL),
  ('paratha', 'Paratha', 'پراٹھا', NULL),
  ('pickled-cucumber', 'Pickled Cucumber', 'اچاری کھیرا', true),
  ('pineapple', 'Pineapple', 'انناس', true),
  ('pizza-sauce', 'Pizza Sauce', 'پیزا ساس', NULL),
  ('qeema', 'Qeema', 'قیمہ', false),
  ('raita', 'Raita', 'رائتہ', true),
  ('seekh-kabab', 'Seekh Kabab', 'سیخ کباب', false),
  ('shami-kabab', 'Shami Kabab', 'شامی کباب', false),
  ('stuffed-crust', 'Stuffed Crust', 'اسٹفڈ کرسٹ', NULL),
  ('sweet-chilli-sauce', 'Sweet Chilli Sauce', 'میٹھی مرچ کی ساس', NULL),
  ('sweetcorn', 'Sweetcorn', 'مکئی کے دانے', true),
  ('thin-crust', 'Thin Crust', 'تھن کرسٹ', NULL),
  ('tomato', 'Tomato', 'ٹماٹر', true),
  ('tortilla-wrap', 'Tortilla Wrap', 'ٹورٹیلا ریپ', NULL),
  ('zinger-fillet', 'Zinger Fillet', 'زنگر فلے', false)
) AS catalog(slug, name_en, name_ur, veg)
ON CONFLICT ("slug") DO NOTHING;

COMMIT;
