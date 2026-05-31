FROM nginx:1.27-alpine

RUN apk add --no-cache certbot certbot-nginx

COPY nginx.conf /etc/nginx/nginx.conf

RUN mkdir -p /var/www/certbot /etc/nginx/ssl

EXPOSE 80 443
