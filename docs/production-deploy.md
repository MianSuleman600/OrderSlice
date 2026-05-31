# OrderSlice — Production Deployment Guide

## Prerequisites

- VPS (2 vCPU, 4GB+ RAM, Ubuntu 22.04 recommended)
- Domain name (for SSL)
- Docker & Docker Compose installed
- Git installed

## Step 1: Install Docker on VPS

```bash
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
# Log out and back in
```

## Step 2: Clone the repo

```bash
git clone https://github.com/MianSuleman600/OrderSlice.git
cd OrderSlice
```

## Step 3: Configure environment

```bash
cp .env.example .env
nano .env  # Fill in all values (see .env.example for docs)
```

## Step 4: Deploy

```bash
# Method A: Using deploy script
chmod +x scripts/deploy.sh
./scripts/deploy.sh up

# Method B: Direct docker compose
docker compose up -d --build
```

## Step 5: Verify

```bash
# Check all services are running
docker compose ps

# Check backend health
curl http://localhost:4000/health

# Tail logs
docker compose logs -f
```

## Services

| Service         | Internal URL            | Public URL                            |
|-----------------|-------------------------|---------------------------------------|
| Backend API     | http://backend:4000     | https://api.yourdomain.com            |
| Admin Panel     | http://shop-admin:3000  | https://admin.yourdomain.com          |
| Shop Dashboard  | http://shop-dashboard:3000 | https://dashboard.yourdomain.com   |
| Customer App    | http://customer-app:3000 | https://yourdomain.com               |

## Without nginx (no domain)

If you don't have a domain yet, you can access services by their port:

| Service         | URL                          |
|-----------------|------------------------------|
| Backend API     | http://VPS_IP:4000           |
| Admin Panel     | http://VPS_IP:3001           |
| Shop Dashboard  | http://VPS_IP:3002           |
| Customer App    | http://VPS_IP:3003           |

To enable this, uncomment the `ports:` sections in docker-compose.yml for each frontend.

## Updates

```bash
git pull origin main
docker compose up -d --build
```

## Backup

Database is on Supabase (managed) — no backup needed.
Redis data is ephemeral; it will rebuild from scratch if volume is lost.

## Troubleshooting

```bash
# Check logs of a specific service
docker compose logs backend

# Rebuild a specific service
docker compose up -d --build shop-admin

# Full restart
docker compose down && docker compose up -d --build

# Check disk usage
docker system df
```
