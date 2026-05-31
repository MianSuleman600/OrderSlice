# ══════════════════════════════════════════════════════════════════════════════
# OrderSlice Backend — Multi-stage Docker build
# ══════════════════════════════════════════════════════════════════════════════
#
# Stage 1: Install deps + build TypeScript
# Stage 2: Production image with only compiled output + node_modules

# ── Build stage ──────────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

# Build args for Supabase (required for prisma generate)
ARG SUPABASE_URL
ARG SUPABASE_ANON_KEY
ARG SUPABASE_SERVICE_ROLE_KEY

ENV SUPABASE_URL=${SUPABASE_URL}
ENV SUPABASE_ANON_KEY=${SUPABASE_ANON_KEY}
ENV SUPABASE_SERVICE_ROLE_KEY=${SUPABASE_SERVICE_ROLE_KEY}

# Copy prisma and already-generated client (skip network download)
COPY prisma ./prisma
COPY generated ./generated

# Install dependencies (skip postinstall to avoid prisma generate during install)
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --include=dev

# Copy remaining source
COPY . .

# Build TypeScript only (skip prisma generate since we copied it)
RUN npx tsc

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

# Switch to non-root user
USER orderslice

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://localhost:4000/health').then(r => r.ok ? process.exit(0) : process.exit(1)).catch(() => process.exit(1))"

EXPOSE 4000

CMD ["node", "dist/server.js"]
