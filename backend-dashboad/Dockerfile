# H:\OrderSlice\project\OrderSlice\backend-dashboad\Dockerfile
FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
# Prisma pehle copy karo taake npm ci postinstall script execute kar sake
COPY prisma ./prisma

RUN npm ci --include=dev

COPY . .

# CRITICAL: Generate the Prisma Client inside the container before compiling TypeScript
RUN npx prisma generate

# Compile TypeScript (compiles both the app and the freshly generated client)
RUN npx tsc --noEmitOnError 2>&1 || (echo "TSC FAILED" && exit 1)

# Ensure the server build file exists
RUN test -f dist/server.js || (echo "dist/server.js MISSING" && exit 1)


FROM node:22-alpine AS production

WORKDIR /app

RUN addgroup -g 1001 -S nodejs && adduser -S orderslice -u 1001

COPY --from=builder --chown=orderslice:nodejs /app/package.json /app/package-lock.json ./
COPY --from=builder --chown=orderslice:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=orderslice:nodejs /app/dist ./dist
COPY --from=builder --chown=orderslice:nodejs /app/generated ./generated
COPY --from=builder --chown=orderslice:nodejs /app/prisma ./prisma
COPY --from=builder --chown=orderslice:nodejs /app/prisma.config.js ./

USER orderslice

ENV NODE_ENV=production

# Railway dynamically assigns PORT — don't hardcode
EXPOSE ${PORT:-4000}

# Apply any pending DB migrations before starting (idempotent — only applies
# unapplied migrations). Fails the boot loudly if a migration can't apply,
# rather than running the server against a stale schema.
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]



