#!/bin/sh
set -eu

# Docker/Swarm secrets: VAR_FILE=/run/secrets/x  ->  VAR=<file contents>
for var in DATABASE_URL BETTER_AUTH_SECRET ADMIN_PASSWORD MINIO_SECRET_KEY; do
  eval "file_path=\${${var}_FILE:-}"
  if [ -n "$file_path" ] && [ -f "$file_path" ]; then
    eval "export ${var}=\"\$(cat \"$file_path\")\""
    echo "[entrypoint] ${var} carregada de ${file_path}"
  fi
done

# Fail fast: sem storage, todo upload de jogo quebraria em runtime.
for var in DATABASE_URL BETTER_AUTH_SECRET BETTER_AUTH_URL \
           MINIO_ENDPOINT MINIO_BUCKET MINIO_ACCESS_KEY MINIO_SECRET_KEY; do
  eval "value=\${${var}:-}"
  if [ -z "$value" ]; then
    echo "[entrypoint] ERRO: ${var} não definida" >&2
    exit 1
  fi
done

echo "[entrypoint] aplicando migrations (prisma migrate deploy)..."
# The CLI lives in isolation at /opt/prisma with its own deps; its config
# (prisma.config.ts there) points at /app/prisma with absolute paths.
(cd /opt/prisma && node node_modules/prisma/build/index.js migrate deploy)

echo "[entrypoint] subindo Next.js na porta ${PORT:-3000}"
exec "$@"
