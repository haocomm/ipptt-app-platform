#!/bin/bash
# Generate self-signed TLS certificates for development
# For production, use Let's Encrypt or proper CA-signed certificates

SSL_DIR="src/infrastructure/nginx/ssl"
mkdir -p "$SSL_DIR"

openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout "$SSL_DIR/key.pem" \
  -out "$SSL_DIR/cert.pem" \
  -subj "/C=TH/ST=Bangkok/L=Bangkok/O=IPPTT/CN=localhost"

echo "Self-signed certificates generated in $SSL_DIR/"
echo "  - cert.pem (certificate)"
echo "  - key.pem  (private key)"
