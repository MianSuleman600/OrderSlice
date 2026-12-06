BEGIN;

-- Seed initial launch delivery zones (Faisalabad + Aminpur Bangla + major cities)
INSERT INTO "DeliveryZone" ("id", "name", "nameUr", "slug", "level", "parentId", "centerLat", "centerLng", "isActive", "sortOrder", "createdAt", "updatedAt")
VALUES
  ('dz-fsd-district', 'Faisalabad', 'فیصل آباد', 'faisalabad', 'DISTRICT', NULL, 31.4187, 73.0791, true, 1, NOW(), NOW()),
  ('dz-lhr-district', 'Lahore', 'لاہور', 'lahore', 'DISTRICT', NULL, 31.5204, 74.3587, true, 2, NOW(), NOW()),
  ('dz-isb-district', 'Islamabad', 'اسلام آباد', 'islamabad', 'DISTRICT', NULL, 33.6844, 73.0479, true, 3, NOW(), NOW()),
  ('dz-khi-district', 'Karachi', 'کراچی', 'karachi', 'DISTRICT', NULL, 24.8607, 67.0011, true, 4, NOW(), NOW())
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "DeliveryZone" ("id", "name", "nameUr", "slug", "level", "parentId", "centerLat", "centerLng", "isActive", "sortOrder", "createdAt", "updatedAt")
VALUES
  ('dz-aminpur-town', 'Aminpur Bangla', 'امین پور بنگلہ', 'aminpur-bangla', 'TOWN', 'dz-fsd-district', 31.5646, 73.1128, true, 1, NOW(), NOW()),
  ('dz-fsd-city-town', 'Faisalabad City', 'فیصل آباد سٹی', 'faisalabad-city', 'TOWN', 'dz-fsd-district', 31.4187, 73.0791, true, 2, NOW(), NOW()),
  ('dz-jaranwala-town', 'Jaranwala', 'جڑانوالہ', 'jaranwala', 'TOWN', 'dz-fsd-district', 31.3342, 73.4194, true, 3, NOW(), NOW()),
  ('dz-samundri-town', 'Samundri', 'سمندری', 'samundri', 'TOWN', 'dz-fsd-district', 31.0639, 72.9519, true, 4, NOW(), NOW()),
  ('dz-lhr-gulberg', 'Gulberg & Model Town', 'گلبرگ / ماڈل ٹاؤن', 'lahore-gulberg', 'TOWN', 'dz-lhr-district', 31.5102, 74.3441, true, 1, NOW(), NOW()),
  ('dz-lhr-dha', 'DHA & Cantt', 'ڈی ایچ اے / کینٹ', 'lahore-dha', 'TOWN', 'dz-lhr-district', 31.4697, 74.3879, true, 2, NOW(), NOW()),
  ('dz-lhr-johar', 'Johar Town', 'جوہر ٹاؤن', 'lahore-johar-town', 'TOWN', 'dz-lhr-district', 31.4697, 74.2728, true, 3, NOW(), NOW()),
  ('dz-isb-f-sectors', 'F-Sectors & Blue Area', 'ایف سیکٹرز / بلیو ایریا', 'islamabad-f-sectors', 'TOWN', 'dz-isb-district', 33.7104, 73.0551, true, 1, NOW(), NOW()),
  ('dz-khi-clifton', 'Clifton & Defence', 'کلفٹن / ڈیفنس', 'karachi-clifton-dha', 'TOWN', 'dz-khi-district', 24.8138, 67.0299, true, 1, NOW(), NOW())
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "DeliveryZone" ("id", "name", "nameUr", "slug", "level", "parentId", "centerLat", "centerLng", "isActive", "sortOrder", "createdAt", "updatedAt")
VALUES
  ('dz-aminpur-main', 'Main Bazar Aminpur', 'مین بازار امین پور', 'main-bazar-aminpur', 'AREA', 'dz-aminpur-town', 31.5646, 73.1128, true, 1, NOW(), NOW()),
  ('dz-aminpur-jhumra', 'Chak Jhumra Road', 'چک جھمرہ روڈ', 'chak-jhumra-road-aminpur', 'AREA', 'dz-aminpur-town', 31.5680, 73.1180, true, 2, NOW(), NOW()),
  ('dz-fsd-dground', 'D Ground', 'ڈی گراؤنڈ', 'd-ground-faisalabad', 'AREA', 'dz-fsd-city-town', 31.4096, 73.1066, true, 1, NOW(), NOW()),
  ('dz-fsd-peoples', 'Peoples Colony', 'پیپلز کالونی', 'peoples-colony-faisalabad', 'AREA', 'dz-fsd-city-town', 31.4114, 73.1165, true, 2, NOW(), NOW()),
  ('dz-fsd-madina', 'Madina Town', 'مدینہ ٹاؤن', 'madina-town-faisalabad', 'AREA', 'dz-fsd-city-town', 31.4227, 73.1145, true, 3, NOW(), NOW())
ON CONFLICT ("slug") DO NOTHING;

COMMIT;
