# H:\OrderSlice\project\OrderSlice\backend-dashboad\Dockerfile
FROM node:20-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
# Prisma pehle copy karo taake npm ci postinstall script execute kar sake
COPY prisma ./prisma

RUN npm ci --include=dev

COPY . .

RUN npx tsc --noEmitOnError 2>&1 || (echo "TSC FAILED" && exit 1)
# Prisma 7 runtime needs the raw .ts source files alongside compiled .js
# Copy originals over tsc output so both .js and .ts exist in dist/generated/
RUN cp -r generated/prisma/internal/*.ts dist/generated/prisma/internal/
RUN test -f dist/server.js || (echo "dist/server.js MISSING" && exit 1)


FROM node:20-alpine AS production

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

CMD ["node", "dist/server.js"]


