#!/bin/bash
set -e

# Renew Let's Encrypt certificate for nasily.cn, www.nasily.cn, grafana.nasily.cn, and jaeger.nasily.cn
# Then sync the cert into Kubernetes and restart ingress.

cd /root/myweb

echo "Stopping Ingress Controller (if needed) to free port 80..."
kubectl -n ingress-nginx scale deployment ingress-nginx-controller --replicas=0 || true

echo "Renewing certificate..."
docker compose run --rm certbot certonly --webroot \
  -w /var/www/certbot \
  -d nasily.cn \
  -d www.nasily.cn \
  -d grafana.nasily.cn \
  -d jaeger.nasily.cn \
  --email "${CERTBOT_EMAIL:-your-email@example.com}" \
  --agree-tos \
  --no-eff-email \
  --cert-name nasily.cn \
  --force-renewal --non-interactive

echo "Exporting TLS cert and key..."
docker compose run --rm --entrypoint cat certbot /etc/letsencrypt/live/nasily.cn/fullchain.pem > tls.crt
docker compose run --rm --entrypoint cat certbot /etc/letsencrypt/live/nasily.cn/privkey.pem > tls.key

echo "Updating Kubernetes TLS secret..."
kubectl -n myweb delete secret nasily-tls || true
kubectl -n myweb create secret tls nasily-tls --cert=tls.crt --key=tls.key
rm -f tls.crt tls.key

echo "Restarting ingress controller..."
kubectl -n ingress-nginx rollout restart deployment ingress-nginx-controller
kubectl -n ingress-nginx rollout status deployment ingress-nginx-controller --timeout=120s

echo "Certificate renewal complete."
