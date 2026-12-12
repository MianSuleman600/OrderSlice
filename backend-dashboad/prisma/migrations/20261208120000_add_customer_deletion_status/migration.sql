-- AlterEnum
-- Customer account deletion lifecycle.
--   pending_deletion → deletion started, login blocked, retry job finishes cleanup
--   deleted          → login removed and personal data anonymized (terminal)
ALTER TYPE "CustomerStatus" ADD VALUE 'pending_deletion';
ALTER TYPE "CustomerStatus" ADD VALUE 'deleted';
