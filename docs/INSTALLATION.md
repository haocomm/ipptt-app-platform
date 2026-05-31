# IPPTT-APP-PLATFORM — Installation Guide

> Step-by-step guide to set up IPPTT on your own server.
> Last Updated: 2026-05-28

---

## Table of Contents

1. [Prerequisites](#1-prerequisites)
2. [Development Setup](#2-development-setup)
3. [Environment Variables](#3-environment-variables)
4. [Production Deployment](#4-production-deployment)
5. [First-Time Setup](#5-first-time-setup)
6. [Backup & Restore](#6-backup--restore)
7. [Health Checks](#7-health-checks)
8. [Troubleshooting](#8-troubleshooting)

---

## 1. Prerequisites

### Required Software

| Software | Minimum Version | Notes |
|----------|----------------|-------|
| Docker | 24+ | With Docker Compose v2 plugin |
| Node.js | 20+ | For local development only |
| pnpm | 9+ | Package manager |
| git | 2+ | For cloning the repo |

### Required Accounts & Services

| Service | Purpose | Setup |
|---------|---------|-------|
| Domain name | HTTPS access | Point A record to your server IP |
| Google Cloud Console | Google OAuth login | Create OAuth 2.0 credentials |
| Azure Portal | Azure AD OAuth login | Register application |
| LINE Developers | LINE OAuth login | Create LINE Login channel |
| Mapbox | Map tiles | Create access token |
| Telegram Bot | Geofence alert notifications | Create bot via @BotFather |

### Hardware Recommendations

| Environment | CPU | RAM | Disk |
|-------------|-----|-----|------|
| Development | 2 cores | 4 GB | 20 GB |
| Production (light) | 2 cores | 4 GB | 40 GB |
| Production (recommended) | 4 cores | 8 GB | 80 GB |

---

## 2. Development Setup

### Step 1: Clone the Repository

```bash
git clone https://github.com/watcharap0ng/IPPTT-APP-PLATFORM.git
cd IPPTT-APP-PLATFORM
```

### Step 2: Install Dependencies

```bash
pnpm install
```

### Step 3: Create Environment File

```bash
cp .env.example .env
```

Edit `.env` — at minimum set `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` for maps to work.

### Step 4: Start Infrastructure Services

```bash
docker compose up -d mongodb mumble mosquitto traccar mumble-web
```

Wait for MongoDB healthcheck to pass:

```bash
docker compose ps mongodb  # Should show "healthy"
```

### Step 5: Start Backend + Frontend

```bash
# In separate terminals, or use the combined command:
pnpm dev
```

This starts both:
- Backend: `http://localhost:3000` (Express API + Socket.IO)
- Frontend: `http://localhost:3000` (Next.js with hot reload)

### Step 6: Access the App

Open `http://localhost:3000` and login with an OAuth provider.

### Development Notes

- **Hot reload**: Backend restarts on file changes (ts-node-dev). Frontend uses Next.js Fast Refresh.
- **Infrastructure only**: `docker compose up -d mongodb mumble mosquitto traccar mumble-web` starts only dependencies.
- **Logs**: `docker compose logs -f [service]` for infrastructure logs. Backend/frontend logs in terminal.
- **Tests**: `pnpm test` runs both backend and frontend. `pnpm test:backend` / `pnpm test:frontend` for individual.

---

## 3. Environment Variables

### Application

| Variable | Required | Description |
|----------|----------|-------------|
| `NODE_ENV` | Yes | `development` or `production` |
| `PORT` | Yes | App port (default: 3000) |
| `CLIENT_URL` | Yes | Public URL (e.g. `https://app.ipptt.com`) |

### Database

| Variable | Required | Description |
|----------|----------|-------------|
| `MONGODB_URI` | Yes | MongoDB connection string |

### JWT Secrets

| Variable | Required | Description |
|----------|----------|-------------|
| `JWT_SECRET` | Yes | Access token signing key (64+ random chars) |
| `JWT_REFRESH_SECRET` | Yes | Refresh token signing key (64+ random chars) |
| `SESSION_SECRET` | Yes | Session cookie signing key |

Generate strong secrets:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

### OAuth Providers

| Variable | Provider |
|----------|----------|
| `GOOGLE_CLIENT_ID` | Google |
| `GOOGLE_CLIENT_SECRET` | Google |
| `GOOGLE_CALLBACK_URL` | Google (`/api/auth/google/callback`) |
| `AZURE_CLIENT_ID` | Azure AD |
| `AZURE_CLIENT_SECRET` | Azure AD |
| `AZURE_TENANT_ID` | Azure AD |
| `AZURE_CALLBACK_URL` | Azure AD (`/api/auth/azure/callback`) |
| `LINE_CHANNEL_ID` | LINE |
| `LINE_CHANNEL_SECRET` | LINE |
| `LINE_CALLBACK_URL` | LINE (`/api/auth/line/callback`) |

At least one OAuth provider must be configured.

### External Services

| Variable | Required | Description |
|----------|----------|-------------|
| `MUMBLE_API_URL` | Yes | Murmur REST API URL (`http://murmur-rest:8080`) |
| `TRACCAR_API_URL` | Yes | Traccar API (`http://traccar:8082/api`) |
| `TRACCAR_API_TOKEN` | Optional | Traccar admin token |
| `MQTT_BROKER_URL` | Yes | MQTT broker (`mqtt://mosquitto:1883`) |
| `MQTT_USERNAME` | Optional | MQTT auth username |
| `MQTT_PASSWORD` | Optional | MQTT auth password |
| `TELEGRAM_BOT_TOKEN` | Optional | Bot token from @BotFather |
| `TELEGRAM_CHAT_ID` | Optional | Target chat/group ID |
| `TELEGRAM_ENCRYPTION_KEY` | Required if Telegram used | 32-byte hex key for token encryption |

### Frontend (build-time)

| Variable | Required | Description |
|----------|----------|-------------|
| `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` | Yes | Mapbox GL JS access token |
| `NEXT_PUBLIC_MUMBLE_WEB_URL` | No | Mumble web client path (default: `/mumble-web/`) |

### Docker

| Variable | Description |
|----------|-------------|
| `DOCKER_NETWORK` | Docker network name (default: `ipptt-network`) |
| `APP_IMAGE` | Custom Docker image tag (for CI/CD) |

---

## 4. Production Deployment

### Architecture

Production uses **nginx-proxy + Let's Encrypt** for auto SSL instead of the dev nginx container:

```
Internet → nginx-proxy (:80/:443) → app (:3000)
              ↓
         acme-companion (auto SSL certs)
```

### Step 1: Prepare Server

```bash
# Ubuntu/Debian
apt update && apt install -y docker.io docker-compose-v2 git
systemctl enable docker && systemctl start docker
```

### Step 2: Clone and Configure

```bash
git clone https://github.com/watcharap0ng/IPPTT-APP-PLATFORM.git
cd IPPTT-APP-PLATFORM
cp .env.example .env
nano .env  # Fill in all required variables
```

### Step 3: DNS Setup

Point your domain to the server IP:
- `A` record: `app.yourdomain.com` → server IP

### Step 4: Build and Start

```bash
# IMPORTANT: Always use -f docker-compose.prod.yml for production
docker compose -f docker-compose.prod.yml build app
docker compose -f docker-compose.prod.yml up -d
```

### Step 5: Verify

```bash
# Check all containers
docker compose -f docker-compose.prod.yml ps

# All should show "Up" or "healthy"
# ipptt-nginx-proxy, ipptt-acme, ipptt-app, ipptt-mongodb (healthy),
# ipptt-mumble, ipptt-murmur-rest, ipptt-mumble-web, ipptt-traccar,
# ipptt-mosquitto
```

Wait 1-2 minutes for Let's Encrypt to obtain certificates, then visit `https://app.yourdomain.com`.

### Updating Production

```bash
cd /path/to/IPPTT-APP-PLATFORM

# Pull latest code (use fetch+reset if git pull has permission issues)
git fetch origin main && git reset --hard origin/main

# Rebuild and restart
docker compose -f docker-compose.prod.yml build app
docker compose -f docker-compose.prod.yml up -d app
```

### Production Checklist

- [ ] `.env` has all secrets filled (not defaults)
- [ ] `JWT_SECRET` and `JWT_REFRESH_SECRET` are strong random values
- [ ] `TELEGRAM_ENCRYPTION_KEY` is a 32-byte hex string (if using Telegram)
- [ ] DNS A record points to correct IP
- [ ] Ports 80 and 443 open in firewall
- [ ] MongoDB has authentication enabled
- [ ] `CLIENT_URL` matches actual domain with `https://`
- [ ] OAuth callback URLs match `CLIENT_URL` domain
- [ ] Always use `-f docker-compose.prod.yml` for production commands

---

## 5. First-Time Setup

### Admin Account

The first user to log in via any OAuth provider automatically gets the `admin` role. Subsequent users get the `user` role by default.

### Promoting Additional Admins

1. Login as admin
2. Go to **Managers** page
3. Find the user and click "Approve"
4. Change role to `admin`

### Setting Up Mumble Server

1. Go to **Servers** → **Create Server**
2. Fill in server name, port, and configuration
3. Users can connect via Mumble client to `app.yourdomain.com` on the assigned port

### Setting Up GPS Tracking

1. Devices report positions to Traccar on port 5055
2. Registered devices appear on **Devices** page
3. View live positions on **Locations** map
4. Create geofences on the map (circle or polygon) and assign devices
5. Alerts fire when devices enter/exit geofence zones

### Setting Up Telegram Alerts

1. Create a bot via [@BotFather](https://t.me/BotFather) on Telegram
2. Get the bot token and target chat ID
3. Go to **Settings** → Telegram section
4. Enter bot token and chat ID
5. Click "Test Connection" to verify
6. Geofence alerts will now send to the configured Telegram chat

---

## 6. Backup & Restore

### MongoDB

```bash
# Backup
docker exec ipptt-mongodb mongodump \
  -u ipptt -p ipptt_secure_2026 \
  --authenticationDatabase admin \
  --db ipptt --out /data/backup

docker cp ipptt-mongodb:/data/backup ./backups/mongodb-$(date +%Y%m%d-%H%M)

# Restore
docker cp ./backups/mongodb-<date> ipptt-mongodb:/data/backup
docker exec ipptt-mongodb mongorestore \
  -u ipptt -p ipptt_secure_2026 \
  --authenticationDatabase admin \
  /data/backup/ipptt
```

### Mumble Server Data

```bash
docker cp ipptt-mumble:/data ./backups/mumble-$(date +%Y%m%d-%H%M)
```

### Traccar Data

```bash
docker cp ipptt-traccar:/opt/traccar/data ./backups/traccar-$(date +%Y%m%d-%H%M)
```

### Automated Daily Backup (Recommended)

```bash
# Add to crontab: crontab -e
0 2 * * * cd /path/to/IPPTT-APP-PLATFORM && ./scripts/backup.sh
```

Create `scripts/backup.sh`:
```bash
#!/bin/bash
BACKUP_DIR="./backups/$(date +%Y%m%d)"
mkdir -p "$BACKUP_DIR"
docker exec ipptt-mongodb mongodump -u ipptt -p ipptt_secure_2026 --authenticationDatabase admin --db ipptt --out /data/backup
docker cp ipptt-mongodb:/data/backup "$BACKUP_DIR/mongodb"
# Keep last 7 days
find ./backups -maxdepth 1 -mtime +7 -type d -exec rm -rf {} \;
echo "Backup complete: $BACKUP_DIR"
```

---

## 7. Health Checks

| Service | Check |
|---------|-------|
| App API | `curl http://localhost:3000/api/health` |
| MongoDB | Docker healthcheck: `mongosh --eval "db.adminCommand('ping')"` |
| Mumble | Port 64738 connectivity |
| Traccar | `curl http://localhost:8082/api/server` |
| Mosquitto | Port 1883 connectivity |
| nginx-proxy | `curl -k https://localhost` |

### Docker Health Status

```bash
docker compose -f docker-compose.prod.yml ps
# Look for "healthy" or "Up" in Status column
```

---

## 8. Troubleshooting

| Issue | Cause | Solution |
|-------|-------|----------|
| OAuth redirect mismatch | `CLIENT_URL` or callback URLs wrong | Verify `.env` CLIENT_URL matches OAuth provider config exactly (including https://) |
| 401 on all API calls | JWT_SECRET mismatch or empty | Check `.env` JWT_SECRET is set and same as when tokens were issued |
| Map not loading | Mapbox token missing or invalid | Set `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` in `.env` and rebuild frontend |
| mumble-web not loading | Nginx proxy path config | Check `/mumble-web/` proxy path and WebSocket upgrade headers |
| Socket.IO disconnecting | Nginx timeout too short | Ensure `proxy_read_timeout 86400s` for `/socket.io/` path |
| App container healthy but 404 on public URL | Wrong compose file or missing VIRTUAL_HOST | Always use `-f docker-compose.prod.yml`. Check `VIRTUAL_HOST` env var |
| MQTT connection refused | Auth mismatch | Check username/password match Mosquitto password file |
| Telegram alerts not sending | Token or chat ID not configured | Go to Settings → Telegram, enter credentials, test connection |
| Geofence alerts not showing | Backend WebSocket disconnected | Check Traccar is running: `docker logs ipptt-traccar` |
| git pull "insufficient permission" | File ownership in .git/objects | Use `git fetch origin main && git reset --hard origin/main` instead |
| Device status shows offline | MQTT heartbeat timeout | Check device is connected to Mosquitto brokera and publishing |

---

*Last updated: 2026-05-28*
