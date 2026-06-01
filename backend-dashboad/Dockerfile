# ══════════════════════════════════════════════════════════════════════════════
# OrderSlice Backend — Multi-stage Docker build
# ══════════════════════════════════════════════════════════════════════════════
#
# Stage 1: Install deps + build TypeScript
# Stage 2: Production image with only compiled output + node_modules

# ── Build stage ──────────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

# Copy prisma schema
COPY prisma ./prisma

# Install dependencies (skip postinstall to avoid prisma generate during install)
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --include=dev

# Copy remaining source
COPY . .

# Generate Prisma client & build TypeScript
ARG DIRECT_URL=postgresql://dummy:dummy@localhost:5432/dummy
RUN npx prisma generate && npx tsc

# ── Production stage ─────────────────────────────────────────────────────────
FROM node:20-alpine AS production

WORKDIR /app

# Security: run as non-root
RUN addgroup -g 1001 -S nodejs && \
    adduser  -S orderslice -u 1001

# Copy only what's needed
COPY --from=builder /app/package.json /app/package-lock.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/generated ./generated
COPY --from=builder /app/prisma ./prisma

# Explicit port
ENV PORT=4000
ENV NODE_ENV=production

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:4000/health || exit 1

EXPOSE 4000

# Debug: verify node works, then start server
CMD node -e "console.log('[DEBUG] Node version:', process.version);console.log('[DEBUG] PORT:', process.env.PORT);console.log('[DEBUG] DATABASE_URL set:', !!process.env.DATABASE_URL);console.log('[DEBUG] DIRECT_URL set:', !!process.env.DIRECT_URL);console.log('[DEBUG] Starting server...');" && node dist/server.js 2>&1; echo "SERVER EXIT CODE: $?"
