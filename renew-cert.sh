#!/bin/bash
set -e

# Renew Let's Encrypt certificate for example.com, www.example.com, grafana.example.com, and jaeger.example.com
# Then sync the cert into Kubernetes and restart ingress.

cd /root/myweb

echo "Stopping Ingress Controller (if needed) to free port 80..."
kubectl -n ingress-nginx scale deployment ingress-nginx-controller --replicas=0 || true

echo "Renewing certificate..."
docker compose run --rm certbot certonly --webroot \
  -w /var/www/certbot \
  -d example.com \
  -d www.example.com \
  -d grafana.example.com \
  -d jaeger.example.com \
  --email "${CERTBOT_EMAIL:-your-email@example.com}" \
  --agree-tos \
  --no-eff-email \
  --cert-name example.com \
  --force-renewal --non-interactive

echo "Exporting TLS cert and key..."
docker compose run --rm --entrypoint cat certbot /etc/letsencrypt/live/example.com/fullchain.pem > tls.crt
docker compose run --rm --entrypoint cat certbot /etc/letsencrypt/live/example.com/privkey.pem > tls.key

echo "Updating Kubernetes TLS secret..."
kubectl -n myweb delete secret [author]-tls || true
kubectl -n myweb create secret tls [author]-tls --cert=tls.crt --key=tls.key
rm -f tls.crt tls.key

echo "Restarting ingress controller..."
kubectl -n ingress-nginx rollout restart deployment ingress-nginx-controller
kubectl -n ingress-nginx rollout status deployment ingress-nginx-controller --timeout=120s

echo "Certificate renewal complete."

