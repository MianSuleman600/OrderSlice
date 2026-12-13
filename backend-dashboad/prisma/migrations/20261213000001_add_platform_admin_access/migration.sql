CREATE TYPE "AdminAccess" AS ENUM ('platform', 'operations', 'finance', 'support');
ALTER TABLE "User" ADD COLUMN "adminAccess" "AdminAccess";
