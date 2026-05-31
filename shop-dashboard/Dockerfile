FROM node:20-alpine

WORKDIR /app

RUN addgroup -g 1001 -S nextjs && \
    adduser -S nextjs -u 1001

COPY package.json package-lock.json ./

RUN npm install

COPY . .

RUN chown -R nextjs:nextjs /app

USER nextjs

EXPOSE 3000

CMD ["npm", "run", "dev", "--", "-p", "3000"]