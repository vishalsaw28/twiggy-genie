CREATE TABLE "ChatSession" (
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "tokenHash" TEXT NOT NULL,
    "sealed" TEXT,
    "lease" TEXT,
    "busyUntil" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3) NOT NULL,
    PRIMARY KEY ("userId", "tokenHash")
);
CREATE INDEX "ChatSession_expiresAt_idx" ON "ChatSession"("expiresAt");

CREATE TABLE "RateLimit" (
    "key" TEXT PRIMARY KEY,
    "hits" INTEGER NOT NULL,
    "resetAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "RateLimit_resetAt_idx" ON "RateLimit"("resetAt");
