#!/usr/bin/env bash
set -euo pipefail

SOURCE="${1:-/opt/class-skylery/current/ops/class-skylery.nginx.conf}"
VHOST_DIR="/www/server/panel/vhost/nginx"
TARGET="$VHOST_DIR/50-class-skylery.conf"
APP_ROOT="/opt/class-skylery"

if [ "$(id -u)" -ne 0 ]; then
  echo "activate-domain.sh must run as root" >&2
  exit 1
fi
test -f "$SOURCE"
test -s /www/server/panel/vhost/letsencrypt/class.skylery.cn/fullchain.pem
test -s /www/server/panel/vhost/letsencrypt/class.skylery.cn/privkey.pem

BACKUP_DIR="$APP_ROOT/backups/nginx-$(date +%Y%m%dT%H%M%S)"
mkdir -p "$BACKUP_DIR"
cp -p "$TARGET" "$BACKUP_DIR/50-class-skylery.conf" 2>/dev/null || true
cp -p "$SOURCE" "$TARGET"
chmod 0644 "$TARGET"

if ! nginx -t; then
  if [ -f "$BACKUP_DIR/50-class-skylery.conf" ]; then
    cp -p "$BACKUP_DIR/50-class-skylery.conf" "$TARGET"
  else
    rm -f "$TARGET"
  fi
  nginx -t || true
  echo "Nginx validation failed; previous config restored" >&2
  exit 1
fi

systemctl reload nginx

healthy=0
for attempt in $(seq 1 20); do
  if response="$(curl -fsS --max-time 5 \
    --resolve class.skylery.cn:443:127.0.0.1 \
    https://class.skylery.cn/api/health 2>/dev/null)"; then
    healthy=1
    break
  fi
  sleep 0.5
done

if [ "$healthy" -ne 1 ]; then
  echo "HTTPS health check failed after Nginx reload" >&2
  if [ -f "$BACKUP_DIR/50-class-skylery.conf" ]; then
    cp -p "$BACKUP_DIR/50-class-skylery.conf" "$TARGET"
  else
    rm -f "$TARGET"
  fi
  nginx -t
  systemctl reload nginx || true
  echo "Previous Nginx configuration restored" >&2
  exit 1
fi

printf '%s\n' "$response"
echo "class.skylery.cn activated"
