# ══════════════════════════════════════════════════════════════════════════════
# OrderSlice Backend — Multi-stage Docker build
# ══════════════════════════════════════════════════════════════════════════════

# ── Build stage ──────────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
# --ignore-scripts hata diya — sharp ko native binary chahiye
RUN npm ci --include=dev

COPY prisma ./prisma
RUN npx prisma generate

COPY . .

RUN npx tsc --noEmitOnError 2>&1 || (echo "❌ TSC FAILED" && exit 1)
RUN test -f dist/server.js || (echo "❌ dist/server.js NOT FOUND" && exit 1)

# ── Production stage ─────────────────────────────────────────────────────────
FROM node:20-alpine AS production

WORKDIR /app

RUN addgroup -g 1001 -S nodejs && adduser -S orderslice -u 1001

COPY --from=builder /app/package.json /app/package-lock.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/generated ./generated
COPY --from=builder /app/prisma ./prisma

USER orderslice

ENV NODE_ENV=production

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:${PORT:-4000}/health || exit 1

# Exec form — node PID 1, Railway sab output capture karta hai
CMD ["node", "dist/server.js"]
