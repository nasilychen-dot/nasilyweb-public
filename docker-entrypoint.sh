#!/bin/sh
set -e

CERT_DIR=/etc/letsencrypt/live/example.com
KEY_FILE="$CERT_DIR/privkey.pem"
CERT_FILE="$CERT_DIR/fullchain.pem"

if [ ! -f "$KEY_FILE" ] || [ ! -f "$CERT_FILE" ]; then
  echo "[entrypoint] TLS certificate missing, creating temporary self-signed certificate..."
  mkdir -p "$CERT_DIR"
  openssl req -x509 -nodes -newkey rsa:2048 -days 365 \
    -keyout "$KEY_FILE" \
    -out "$CERT_FILE" \
    -subj "/C=CN/ST=State/L=City/O=Organization/CN=example.com"
fi

exec nginx -g 'daemon off;'
