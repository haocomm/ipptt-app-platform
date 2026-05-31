# ===========================================
# IPPTT App Platform - Production Dockerfile
# Multi-stage build: Build → Runtime
# ===========================================

# --- Stage 1: Install dependencies ---
FROM node:20-alpine AS deps
RUN corepack enable && corepack prepare pnpm@latest --activate
WORKDIR /app

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* ./
COPY src/backend/package.json src/backend/
COPY src/frontend/package.json src/frontend/
COPY src/shared/package.json src/shared/

RUN pnpm install --frozen-lockfile || pnpm install

# --- Stage 2: Build frontend ---
FROM node:20-alpine AS frontend-build
RUN corepack enable && corepack prepare pnpm@latest --activate
WORKDIR /app

ARG NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN
ARG NEXT_PUBLIC_MUMBLE_WEB_URL=/mumble-web/
ENV NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN=$NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN
ENV NEXT_PUBLIC_MUMBLE_WEB_URL=$NEXT_PUBLIC_MUMBLE_WEB_URL

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/src/frontend/node_modules ./src/frontend/node_modules
COPY src/frontend/ src/frontend/
COPY src/shared/ src/shared/
COPY tsconfig.base.json ./
COPY package.json pnpm-workspace.yaml ./

RUN cd src/frontend && npx next build

# --- Stage 3: Build backend ---
FROM node:20-alpine AS backend-build
RUN corepack enable && corepack prepare pnpm@latest --activate
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/src/backend/node_modules ./src/backend/node_modules
COPY src/backend/ src/backend/
COPY src/shared/ src/shared/
COPY tsconfig.base.json ./
COPY package.json pnpm-workspace.yaml ./

RUN cd src/backend && npx tsc

# --- Stage 4: Production runtime ---
# PWA assets: sw.js (from Serwist), manifest.json, icons — all in public/
# SW precache manifest lives in .next/ alongside Next.js build output
# nginx must serve sw.js with Content-Type: application/javascript (no .js cache override)
FROM node:20-alpine AS runtime
RUN corepack enable && corepack prepare pnpm@latest --activate
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

# Copy backend build
COPY --from=backend-build /app/src/backend/dist ./src/backend/dist
COPY --from=backend-build /app/src/backend/package.json ./src/backend/

# Copy frontend build
# .next/ includes Serwist-generated SW precache manifest
COPY --from=frontend-build /app/src/frontend/.next ./src/frontend/.next
COPY --from=frontend-build /app/src/frontend/package.json ./src/frontend/
# public/ carries: manifest.json, icons/, favicon.svg, sw.js (Serwist output)
COPY --from=frontend-build /app/src/frontend/public ./src/frontend/public

# Copy shared
COPY src/shared/ src/shared/

# Copy root files
COPY package.json pnpm-workspace.yaml ./

# Install production dependencies only
RUN pnpm install --prod --frozen-lockfile || pnpm install --prod

EXPOSE 3000

CMD ["node", "src/backend/dist/index.js"]
