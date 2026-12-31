#!/usr/bin/env bash
set -euo pipefail

ARCHIVE="${1:?release archive required}"
RELEASE_ID="${2:?release id required}"
APP_ROOT="/opt/class-skylery"
RELEASES="$APP_ROOT/releases"
CURRENT="$APP_ROOT/current"
UNIT="/etc/systemd/system/class-skylery.service"
BACKUP_ROOT="$APP_ROOT/backups"

if [ "$(id -u)" -ne 0 ]; then
  echo "install-release.sh must run as root" >&2
  exit 1
fi
test -f "$ARCHIVE"
test -s /etc/class-skylery/box.env
id classbox >/dev/null 2>&1 || useradd --system --user-group --no-create-home --shell /sbin/nologin classbox
install -d -m 0700 -o classbox -g classbox /var/lib/class-skylery-box
install -d -m 0700 -o classbox -g classbox /var/lib/class-skylery-keys
mkdir -p "$RELEASES" "$BACKUP_ROOT"
RELEASE="$RELEASES/$RELEASE_ID"
test ! -e "$RELEASE" || { echo "Release already exists: $RELEASE" >&2; exit 1; }
STAGE="$RELEASES/.$RELEASE_ID.staging"
mkdir "$STAGE"
tar -xzf "$ARCHIVE" -C "$STAGE" --no-same-owner

test -f "$STAGE/server.py"
test -f "$STAGE/public/index.html"
test -f "$STAGE/public/app.js"
test -f "$STAGE/public/style.css"
chown -R root:classbox "$STAGE"
chmod -R u=rwX,g=rX,o= "$STAGE"

mv "$STAGE" "$RELEASE"

BACKUP_ID="$(date +%Y%m%dT%H%M%S)"
BACKUP="$BACKUP_ROOT/$BACKUP_ID"
mkdir -p "$BACKUP"
if [ -f "$UNIT" ]; then
  cp -p "$UNIT" "$BACKUP/class-skylery.service"
fi
if [ -L "$CURRENT" ]; then
  readlink "$CURRENT" > "$BACKUP/current-target"
fi

install -m 0644 "$RELEASE/ops/class-skylery.service" "$UNIT"
ln -s "$RELEASE" "$CURRENT.next"
mv -Tf "$CURRENT.next" "$CURRENT"

systemctl daemon-reload
systemctl enable class-skylery.service >/dev/null

healthy=0
if systemctl restart class-skylery.service; then
  for attempt in $(seq 1 20); do
    if curl -fsS --max-time 2 http://127.0.0.1:18770/api/health >/dev/null; then
      healthy=1
      break
    fi
    sleep 0.5
  done
fi

if [ "$healthy" -ne 1 ]; then
  echo "New release failed health check; rolling back" >&2
  journalctl -u class-skylery.service -n 60 --no-pager >&2 || true
  if [ -f "$BACKUP/class-skylery.service" ]; then
    install -m 0644 "$BACKUP/class-skylery.service" "$UNIT"
    systemctl daemon-reload
  fi
  if [ -f "$BACKUP/current-target" ]; then
    ln -s "$(cat "$BACKUP/current-target")" "$CURRENT.rollback"
    mv -Tf "$CURRENT.rollback" "$CURRENT"
    systemctl restart class-skylery.service
  else
    systemctl disable --now class-skylery.service || true
    if [ ! -f "$BACKUP/class-skylery.service" ]; then
      rm -f "$UNIT"
      systemctl daemon-reload
    fi
  fi
  echo "Failed release retained"
  exit 1
fi

echo "Release $RELEASE_ID installed at $RELEASE"
echo "Previous release backup: $BACKUP"
