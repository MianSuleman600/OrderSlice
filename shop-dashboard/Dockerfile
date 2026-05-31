FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

RUN addgroup -g 1001 -S nodejs && \
    adduser -S orderslice -u 1001

COPY --from=builder --chown=orderslice:nodejs /app/public ./public
COPY --from=builder --chown=orderslice:nodejs /app/.next/standalone ./
COPY --from=builder --chown=orderslice:nodejs /app/.next/static ./.next/static

USER orderslice

EXPOSE 3000

CMD ["node", "server.js"]
