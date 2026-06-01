# ══════════════════════════════════════════════════════════════════════════════
# OrderSlice Backend — Multi-stage Docker build
# ══════════════════════════════════════════════════════════════════════════════
# ── Build stage ──────────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --include=dev

COPY prisma ./prisma
RUN npx prisma generate

COPY . .

# Build TypeScript — fail loudly if tsc errors
RUN npx tsc --noEmitOnError 2>&1 || (echo "❌ TSC FAILED — check errors above" && exit 1)

# Verify dist was actually created
RUN echo "✅ dist/ contents:" && ls -la dist/ && \
    echo "✅ Entry point check:" && \
    (test -f dist/server.js && echo "dist/server.js EXISTS ✅") || \
    (echo "❌ dist/server.js NOT FOUND — check tsconfig outDir" && ls -la dist/ && exit 1)

# ── Production stage ─────────────────────────────────────────────────────────
FROM node:20-alpine AS production

WORKDIR /app

RUN addgroup -g 1001 -S nodejs && \
    adduser -S orderslice -u 1001

COPY --from=builder /app/package.json /app/package-lock.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/generated ./generated
COPY --from=builder /app/prisma ./prisma

# Railway injects PORT dynamically — don't hardcode 4000
ENV NODE_ENV=production

# Verify required env vars at startup + start server
CMD ["sh", "-c", "\
  echo '========================================' && \
  echo '[START] Node:' $(node --version) && \
  echo '[START] PORT:' ${PORT:-NOT SET} && \
  echo '[START] DATABASE_URL:' ${DATABASE_URL:+SET} ${DATABASE_URL:-❌ MISSING} && \
  echo '[START] DIRECT_URL:' ${DIRECT_URL:+SET} ${DIRECT_URL:-❌ MISSING} && \
  echo '[START] dist/server.js:' $(test -f dist/server.js && echo EXISTS || echo MISSING) && \
  echo '========================================' && \
  exec node dist/server.js \
"]

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:${PORT:-4000}/health || exit 1
