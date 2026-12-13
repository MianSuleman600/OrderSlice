CREATE TABLE "AdminSession" (
  id TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "lastActiveAt" TIMESTAMP(3) NOT NULL,
  "verifiedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "AdminSession_userId_idx" ON "AdminSession" ("userId");
CREATE INDEX "AdminSession_expiresAt_idx" ON "AdminSession" ("expiresAt");
ALTER TABLE "AdminSession" ENABLE ROW LEVEL SECURITY;
