FROM node:20-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
# --ignore-scripts: postinstall (prisma generate) skip karo
RUN npm ci --ignore-scripts --include=dev

# Prisma pehle copy karo, phir generate karo
COPY prisma ./prisma
RUN npx prisma generate

COPY . .

RUN npx tsc --noEmitOnError 2>&1 || (echo "TSC FAILED" && exit 1)
RUN test -f dist/server.js || (echo "dist/server.js MISSING" && exit 1)


FROM node:20-alpine AS production

WORKDIR /app

RUN addgroup -g 1001 -S nodejs && adduser -S orderslice -u 1001

COPY --from=builder --chown=orderslice:nodejs /app/package.json /app/package-lock.json ./
COPY --from=builder --chown=orderslice:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=orderslice:nodejs /app/dist ./dist
COPY --from=builder --chown=orderslice:nodejs /app/generated ./generated
COPY --from=builder --chown=orderslice:nodejs /app/prisma ./prisma

USER orderslice

ENV NODE_ENV=production

# Railway dynamically assigns PORT — don't hardcode
EXPOSE ${PORT:-4000}

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:${PORT:-4000}/health || exit 1

CMD ["node", "dist/server.js"]


