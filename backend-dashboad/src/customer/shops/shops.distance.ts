import { Prisma } from "../../../generated/prisma/client.js";

const EARTH_RADIUS_KM = 6371;

export function deliveryCandidates(lat: number, lng: number, profileFilter = Prisma.empty) {
  return Prisma.sql`
    radius AS (
      SELECT LEAST(pi(), COALESCE(MAX("serviceRadiusKm"), 0) / ${EARTH_RADIUS_KM}) AS angle
      FROM "ShopSettings" WHERE "serviceRadiusKm" > 0
        AND "latitude" IS NOT NULL AND "longitude" IS NOT NULL
    ), candidates AS (
      SELECT s.id, s."isAcceptingOrders", cfg."serviceRadiusKm", cfg."openingMinutes", cfg."closingMinutes",
        COALESCE((SELECT name FROM pg_timezone_names WHERE name = cfg.timezone), 'Asia/Karachi') AS timezone,
        2 * ${EARTH_RADIUS_KM} * asin(sqrt(LEAST(1,
          power(sin(radians(cfg.latitude - ${lat}) / 2), 2) +
          cos(radians(${lat})) * cos(radians(cfg.latitude)) * power(sin(radians(cfg.longitude - ${lng}) / 2), 2)
        ))) AS distance
      FROM radius r
      JOIN "ShopSettings" cfg ON cfg.latitude BETWEEN ${lat} - degrees(r.angle) AND ${lat} + degrees(r.angle)
      JOIN "Shop" s ON s.id = cfg."shopId"
      JOIN "ShopProfile" p ON p."shopId" = s.id
      WHERE s.status = 'active' AND s."deletedAt" IS NULL
        AND cfg.longitude BETWEEN -180 AND 180 AND cfg.latitude BETWEEN -90 AND 90
        AND (abs(radians(${lat})) + r.angle >= pi() / 2 OR
          LEAST(abs(cfg.longitude - ${lng}), 360 - abs(cfg.longitude - ${lng})) <=
          degrees(asin(LEAST(1, sin(r.angle) / NULLIF(cos(radians(${lat})), 0)))) + 0.00000001)
        ${profileFilter}
    )`;
}

export function shopsByDistance(input: {
  lat: number;
  lng: number;
  search?: string | undefined;
  cuisineType?: string | undefined;
  limit: number;
  offset: number;
}) {
  const { lat, lng, search, cuisineType, limit, offset } = input;
  return Prisma.sql`
    WITH ${deliveryCandidates(lat, lng, Prisma.sql`
        ${search ? Prisma.sql`AND (strpos(lower(p."shopName"), lower(${search})) > 0 OR strpos(lower(p.description), lower(${search})) > 0 OR strpos(lower(p.city), lower(${search})) > 0 OR strpos(lower(p."cuisineType"), lower(${search})) > 0)` : Prisma.empty}
        ${cuisineType ? Prisma.sql`AND strpos(lower(p."cuisineType"), lower(${cuisineType})) > 0` : Prisma.empty}
    `)}, timed AS (
      SELECT *, EXTRACT(HOUR FROM now() AT TIME ZONE timezone) * 60
        + EXTRACT(MINUTE FROM now() AT TIME ZONE timezone) AS minute
      FROM candidates WHERE distance <= "serviceRadiusKm"
    ), matches AS (
      SELECT id, distance AS "distanceKm", "isAcceptingOrders" AND CASE
        WHEN "openingMinutes" IS NULL OR "closingMinutes" IS NULL OR "openingMinutes" = "closingMinutes" THEN true
        WHEN "openingMinutes" < "closingMinutes" THEN minute >= "openingMinutes" AND minute < "closingMinutes"
        ELSE minute >= "openingMinutes" OR minute < "closingMinutes"
      END AS "isOpenNow"
      FROM timed
    ), page AS (
      SELECT * FROM matches ORDER BY "isOpenNow" DESC, "distanceKm", id LIMIT ${limit} OFFSET ${offset}
    )
    SELECT (SELECT count(*)::int FROM matches) AS total,
      COALESCE(jsonb_agg(to_jsonb(page) ORDER BY page."isOpenNow" DESC, page."distanceKm", page.id), '[]'::jsonb) AS page
    FROM page`;
}
