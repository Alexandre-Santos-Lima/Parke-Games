# syntax=docker/dockerfile:1.7

ARG PRISMA_VERSION=7.8.0

########################################
# 1. deps — install with the project's package manager (bun)
########################################
FROM oven/bun:1.3-alpine AS deps
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

########################################
# 2. builder — prisma client + next build (standalone)
########################################
FROM oven/bun:1.3-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 \
    NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# lib/generated/prisma is gitignored — it must be generated inside the build
RUN bunx prisma generate

# Not used at build time (every page is force-dynamic), but keeps module-level
# client construction from choking on an undefined URL.
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build?schema=public"
RUN bun run build

########################################
# 3. prisma-cli — self-contained CLI for `migrate deploy` at boot
#    Installed in isolation so it carries ALL of its own deps (effect, etc.);
#    cherry-picking folders out of the app's node_modules does not work.
########################################
FROM oven/bun:1.3-alpine AS prisma-cli
ARG PRISMA_VERSION
WORKDIR /opt/prisma
RUN echo '{"name":"prisma-cli","private":true}' > package.json \
 && bun add "prisma@${PRISMA_VERSION}"

########################################
# 4. runner — node runs the standalone server
########################################
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

RUN apk add --no-cache curl \
 && addgroup -g 1001 -S nodejs \
 && adduser -u 1001 -S nextjs -G nodejs

# Next standalone output (server.js + traced node_modules)
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

# Read from disk at request time by lib/pygbag/generate.ts (process.cwd()-relative)
COPY --from=builder --chown=nextjs:nodejs /app/lib/pygbag/template.html ./lib/pygbag/template.html

# Migrations + isolated Prisma CLI (runs with cwd=/opt/prisma, schema at /app)
COPY --from=builder   --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=prisma-cli --chown=nextjs:nodejs /opt/prisma /opt/prisma
COPY --chown=nextjs:nodejs deploy/prisma.config.prod.ts /opt/prisma/prisma.config.ts

COPY --chown=nextjs:nodejs docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

RUN chmod +x /usr/local/bin/docker-entrypoint.sh

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=45s --retries=3 \
  CMD curl -fsS http://127.0.0.1:3000/api/health || exit 1

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["node", "server.js"]
