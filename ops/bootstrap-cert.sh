#!/usr/bin/env bash
set -euo pipefail

DOMAIN="class.skylery.cn"
WEBROOT="/www/wwwroot/default"
VHOST_DIR="/www/server/panel/vhost/nginx"
VHOST="$VHOST_DIR/50-class-skylery.conf"
TEMP="$VHOST_DIR/.50-class-skylery.acme.conf"
CERT_DIR="/www/server/panel/vhost/letsencrypt/$DOMAIN"
ACME_SH="/root/.acme.sh/acme.sh"

if ! getent ahostsv4 "$DOMAIN" >/dev/null 2>&1; then
  echo "DNS lookup failed for $DOMAIN" >&2
  exit 1
fi

if [ -s "$CERT_DIR/fullchain.pem" ] && [ -s "$CERT_DIR/privkey.pem" ]; then
  echo "Certificate already exists at $CERT_DIR"
  exit 0
fi

test -d "$WEBROOT/.well-known/acme-challenge"
BACKUP=""
if [ -f "$VHOST" ]; then
  BACKUP="$VHOST.before-acme.$(date +%Y%m%dT%H%M%S)"
  cp -p "$VHOST" "$BACKUP"
fi

cleanup() {
  status=$?
  rm -f "$TEMP"
  if [ "$status" -ne 0 ]; then
    if [ -n "$BACKUP" ] && [ -f "$BACKUP" ]; then
      cp -p "$BACKUP" "$VHOST"
    else
      rm -f "$VHOST"
    fi
    nginx -t >/dev/null 2>&1 && systemctl reload nginx || true
  fi
}
trap cleanup EXIT

cat > "$TEMP" <<'NGINX'
server {
    listen 80;
    server_name class.skylery.cn;
    root /www/wwwroot/default;
    location ^~ /.well-known/acme-challenge/ {
        default_type text/plain;
        try_files $uri =404;
    }
    location / {
        return 503;
    }
}
NGINX
mv -f "$TEMP" "$VHOST"
nginx -t
systemctl reload nginx
sleep 1

PROBE="$WEBROOT/.well-known/acme-challenge/class-skylery-probe.txt"
printf 'class-skylery-acme-ok' > "$PROBE"
chmod 0644 "$PROBE"
curl -fsS --max-time 10 --resolve "$DOMAIN:80:127.0.0.1" \
  "http://$DOMAIN/.well-known/acme-challenge/class-skylery-probe.txt" |
  grep -qx 'class-skylery-acme-ok'
rm -f "$PROBE"

test -x "$ACME_SH"
"$ACME_SH" --issue --server letsencrypt -d "$DOMAIN" -w "$WEBROOT" --keylength 2048 --force
mkdir -p "$CERT_DIR"
chmod 0700 "$CERT_DIR"
"$ACME_SH" --install-cert -d "$DOMAIN" \
  --key-file "$CERT_DIR/privkey.pem" \
  --fullchain-file "$CERT_DIR/fullchain.pem" \
  --reloadcmd "nginx -t && systemctl reload nginx"

test -s "$CERT_DIR/fullchain.pem"
test -s "$CERT_DIR/privkey.pem"
echo "Certificate issued for $DOMAIN"
