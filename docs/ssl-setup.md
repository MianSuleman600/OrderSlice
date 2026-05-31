# SSL Setup with Let's Encrypt

Run these commands ONCE on your VPS after DNS is configured.

## 1. Install certbot

```bash
sudo apt update && sudo apt install -y certbot
```

## 2. Get certificates

Replace `orderslice.com` with your actual domain:

```bash
# Get cert for all your domains at once
sudo certbot certonly --standalone \
  -d orderslice.com \
  -d www.orderslice.com \
  -d api.orderslice.com \
  -d admin.orderslice.com \
  -d dashboard.orderslice.com
```

## 3. Copy certs to nginx SSL volume

```bash
# Create the nginx ssl directory
sudo mkdir -p /etc/nginx/ssl

# Copy certs (adjust domain name)
sudo cp -L /etc/letsencrypt/live/orderslice.com/fullchain.pem /etc/nginx/ssl/
sudo cp -L /etc/letsencrypt/live/orderslice.com/privkey.pem /etc/nginx/ssl/
```

## 4. Update nginx config

In `nginx/nginx.conf`, update `server_name` directives and SSL paths to match your domain.

## 5. Uncomment nginx service in docker-compose.yml

In `docker-compose.yml`, uncomment the `nginx:` service block and its volumes.

## 6. Restart with nginx

```bash
docker compose up -d --build
```

## Auto-renewal

Let's Encrypt certs expire every 90 days. Set up auto-renewal:

```bash
sudo crontab -e
```

Add this line to renew certs and copy them to nginx:

```
0 3 * * * certbot renew --quiet && cp -L /etc/letsencrypt/live/orderslice.com/fullchain.pem /etc/nginx/ssl/ && cp -L /etc/letsencrypt/live/orderslice.com/privkey.pem /etc/nginx/ssl/ && docker compose restart nginx
```
