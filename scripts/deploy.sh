#!/usr/bin/env bash
# ══════════════════════════════════════════════════════════════════════════════
# OrderSlice — Production Deploy Script
# ══════════════════════════════════════════════════════════════════════════════
#
# Usage:
#   chmod +x scripts/deploy.sh
#   ./scripts/deploy.sh
#
# Prerequisites:
#   - Docker & Docker Compose installed on the VPS
#   - .env file configured with production values
#   - DNS A records pointing to this server's IP
#   - Domain names purchased (or use IP-based access without nginx)
#
# Commands:
#   ./scripts/deploy.sh            → Build & start all services
#   ./scripts/deploy.sh logs       → Tail logs from all services
#   ./scripts/deploy.sh restart    → Restart all services
#   ./scripts/deploy.sh stop       → Stop all services
#   ./scripts/deploy.sh update     → Pull latest code & rebuild
# =============================================================================

set -euo pipefail

COMPOSE_FILE="docker-compose.yml"
PROJECT_NAME="orderslice"

log() { echo -e "\033[1;32m[+] $1\033[0m"; }
err() { echo -e "\033[1;31m[!] $1\033[0m"; exit 1; }

# Check prerequisites
command -v docker >/dev/null 2>&1 || err "Docker is not installed"
command -v docker compose >/dev/null 2>&1 || err "Docker Compose is not installed"
[ -f ".env" ] || err ".env file not found — copy .env.example to .env and fill it out"

case "${1:-up}" in
  up)
    log "Building and starting all services..."
    docker compose -f "$COMPOSE_FILE" --project-name "$PROJECT_NAME" up -d --build
    log "All services started. Check status with: docker compose ps"
    ;;
  logs)
    docker compose -f "$COMPOSE_FILE" --project-name "$PROJECT_NAME" logs -f
    ;;
  restart)
    log "Restarting all services..."
    docker compose -f "$COMPOSE_FILE" --project-name "$PROJECT_NAME" restart
    log "Services restarted."
    ;;
  stop)
    log "Stopping all services..."
    docker compose -f "$COMPOSE_FILE" --project-name "$PROJECT_NAME" down
    log "Services stopped."
    ;;
  update)
    log "Pulling latest code..."
    git pull origin main
    log "Rebuilding and restarting..."
    docker compose -f "$COMPOSE_FILE" --project-name "$PROJECT_NAME" up -d --build
    log "Update complete."
    ;;
  status)
    docker compose -f "$COMPOSE_FILE" --project-name "$PROJECT_NAME" ps
    ;;
  *)
    echo "Usage: $0 {up|logs|restart|stop|update|status}"
    exit 1
    ;;
esac
