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

# Generate Prisma client (dummy DATABASE_URL needed for prisma.config.ts, client gen doesn't connect)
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

# Startup script — runs migration then starts server
RUN printf '#!/bin/sh\nnpx prisma migrate deploy 2>&1 || echo "Migration skipped or failed — continuing..."\nexec node dist/server.js\n' > /usr/local/bin/start.sh && chmod +x /usr/local/bin/start.sh

# Switch to non-root user
USER orderslice

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://localhost:4000/health').then(r => r.ok ? process.exit(0) : process.exit(1)).catch(() => process.exit(1))"

EXPOSE 4000

CMD ["/usr/local/bin/start.sh"]
