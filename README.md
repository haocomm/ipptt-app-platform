# IPPTT App Platform

Web Management Dashboard for **Mumble Voice Servers**, **Traccar GPS Tracking**, **Talkkonnect Devices**, **SIP Gateways**, and **CCTV Cameras**.

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Nginx (Port 80/443)                      │
│                     Reverse Proxy + SSL                         │
└──────────┬──────────────────────────────────┬───────────────────┘
           │                                  │
    ┌──────▼──────┐                   ┌───────▼──────┐
    │  App (3000) │                   │ Mumble-Web   │
    │ Express API │                   │   (64737)    │
    │  + Next.js  │                   └──────────────┘
    └──┬───┬───┬──┘
       │   │   │
  ┌────▼┐ ┌▼────┐ ┌▼──────────┐  ┌───────────┐  ┌──────────┐
  │Mongo│ │MQTT │ │Murmur-REST│  │  Traccar   │  │  Mumble  │
  │ DB  │ │Mosq.│ │ ICE Bridge│  │   GPS      │  │  Server  │
  └─────┘ └─────┘ └───────────┘  └───────────┘  └──────────┘
```

## Features

### Mumble Server Management
- Multi-server CRUD (create, start, stop, delete virtual servers)
- Channel management with tree view
- User management with kick/mute/unmute
- Server configuration editor
- Online users monitoring

### Device Management
- Device registration with API key generation
- Real-time status via MQTT (online/offline/linkQuality/signalLevel)
- Device commands: mute, unmute, channel up/down, start/stop transmitting
- Auto-provisioning with XML config generation
- Talkkonnect MAC address support (`?key={apiKey}/{mac}.xml`)

### GPS Location Tracking
- Mapbox GL map with real-time device markers
- Traccar integration with auto-sync
- Dark-themed popups with speed, coordinates, timestamp
- 10-second auto-refresh polling + Socket.IO real-time updates

### SIP Gateway (mumsi)
- Multi-instance SIP-to-Mumble gateway management
- Dynamic Docker container lifecycle (start/stop/restart)
- Auto-generated `config.ini` per gateway
- Container logs viewer
- Host network mode for SIP NAT traversal

### CCTV Cameras
- Map view with 500+ camera markers
- HLS live stream player (hls.js)
- CSV import from URL (multi-source support)
- Search and filter by name/source
- Supports multiple sources (Pattaya, Udon Thani, etc.)

### AI Bots
- Docker-managed AI bot containers (start/stop/restart)
- Per-bot Gemini API key configuration
- Live container status monitoring
- Auto-generated Docker run commands

### Geofence Alerts
- Traccar geofence integration with real-time zone monitoring
- Device-to-geofence linking and cross-zone tracking
- Telegram bot notifications on zone enter/exit events
- Per-user notification preferences (geofence, device offline, security)

### Push Notifications
- Web Push (VAPID) for browser notifications
- Per-user subscribe/unsubscribe management
- Configurable notification preferences per alert type

### System
- OAuth login (Google, Microsoft Azure, LINE)
- Manager/admin role management with approval gate
- Event logging with search and pagination
- Collapsible sidebar navigation
- Dark-themed responsive UI (MUI)

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14, React, Material UI (MUI), Mapbox GL, hls.js |
| Backend | Express.js, TypeScript, Socket.IO |
| Database | MongoDB 7 (Mongoose) |
| Voice | Mumble Server, murmur-rest (ICE bridge) |
| GPS | Traccar |
| Messaging | Mosquitto MQTT |
| SIP | mumsi (Docker-managed containers) |
| Notifications | Telegram Bot, Web Push (VAPID) |
| Auth | Passport.js (Google, Azure AD, LINE OAuth) |
| Infra | Docker Compose, Nginx, pnpm workspaces |

## Quick Start

### Prerequisites
- Docker & Docker Compose
- Node.js 20+ and pnpm (for development)

### 1. Clone and Configure

```bash
git clone https://github.com/watcharap0ng/IPPTT-APP-PLATFORM.git
cd IPPTT-APP-PLATFORM
cp .env.example .env
```

Edit `.env` with your values:

```env
# Required
JWT_SECRET=your-random-secret-here
JWT_REFRESH_SECRET=another-random-secret

# OAuth (at least one provider)
LINE_CHANNEL_ID=your-line-channel-id
LINE_CHANNEL_SECRET=your-line-channel-secret

# Mapbox (for maps)
NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN=your-mapbox-token

# MQTT
MQTT_USERNAME=ipptt
MQTT_PASSWORD=your-mqtt-password

# Traccar
TRACCAR_API_TOKEN=your-traccar-token
```

### 2. Start All Services

```bash
docker compose up -d --build
```

This starts:
| Service | Port | Description |
|---------|------|-------------|
| App | 3000 | Dashboard (Express + Next.js) |
| MongoDB | 27017 | Database (localhost only) |
| Mumble | 64738 | Voice server |
| Murmur-REST | 8081 | ICE-to-REST bridge |
| Traccar | 8082 | GPS tracking server |
| Mosquitto | 1883 / 9001 | MQTT broker |
| Mumble-Web | 64737 | Web voice client |
| Nginx | 80 / 443 | Reverse proxy |

### 3. Access Dashboard

Open http://localhost:3000 and login with your configured OAuth provider.

The first user to login is automatically assigned the **admin** role.

## Project Structure

```
IPPTT-APP-PLATFORM/
├── Dockerfile                    # Multi-stage production build
├── docker-compose.yml            # All services
├── .env.example                  # Environment template
├── src/
│   ├── backend/
│   │   └── src/
│   │       ├── index.ts          # Express app entry
│   │       ├── config/           # App config, passport, database
│   │       ├── middleware/       # Auth, roles, validation, rate limit
│   │       ├── models/           # Mongoose models
│   │       │   ├── Manager.ts    # Admin users
│   │       │   ├── Device.ts     # Talkkonnect devices
│   │       │   ├── SipGateway.ts # SIP gateway configs
│   │       │   ├── Cctv.ts       # CCTV cameras
│   │       │   ├── EventLog.ts   # Audit log
│   │       │   ├── AiBot.ts      # AI bot containers
│   │       │   ├── GeofenceAlert.ts  # Geofence alert records
│   │       │   ├── GeofenceDeviceLink.ts # Device-geofence links
│   │       │   ├── TelegramConfig.ts # Telegram bot config
│   │       │   ├── PushSubscription.ts # Web push subscriptions
│   │       │   └── Settings.ts   # App settings
│   │       ├── routes/           # API route handlers
│   │       │   ├── auth.ts       # OAuth + JWT
│   │       │   ├── devices.ts    # Device CRUD + commands
│   │       │   ├── cctvs.ts      # CCTV CRUD + CSV import
│   │       │   ├── sipGateways.ts# SIP gateway management
│   │       │   ├── aiBots.ts     # AI bot CRUD + container lifecycle
│   │       │   ├── geofences.ts  # Geofence CRUD + alerts
│   │       │   ├── locations.ts  # GPS positions
│   │       │   ├── provision.ts  # Device auto-provision
│   │       │   ├── managers.ts   # Admin user management
│   │       │   ├── logs.ts       # Event log queries
│   │       │   ├── settings.ts   # App settings
│   │       │   ├── telegramSettings.ts # Telegram bot config
│   │       │   ├── push.ts       # Web push subscriptions
│   │       │   ├── notificationPreferences.ts # Notification prefs
│   │       │   └── mumble/       # Mumble server/channel/user APIs
│   │       ├── services/         # Business logic
│   │       │   ├── MqttService.ts      # MQTT client
│   │       │   ├── MqttCredentialService.ts # MQTT per-device credentials
│   │       │   ├── TraccarService.ts   # Traccar API
│   │       │   ├── DockerService.ts    # Docker container management
│   │       │   ├── AiBotDockerService.ts # AI bot container lifecycle
│   │       │   ├── MumsiConfigService.ts # mumsi config generator
│   │       │   ├── GeofenceAlertService.ts # Geofence alert pipeline
│   │       │   ├── TelegramService.ts  # Telegram bot notifications
│   │       │   ├── PushNotificationService.ts # Web push notifications
│   │       │   ├── ProvisionService.ts # Device auto-provisioning
│   │       │   └── EventLogService.ts  # Audit logging
│   │       ├── validators/       # Zod schemas
│   │       └── utils/            # JWT, logger
│   ├── frontend/
│   │   └── src/
│   │       ├── app/              # Next.js pages
│   │       │   ├── page.tsx      # Dashboard home
│   │       │   ├── login/        # OAuth login
│   │       │   ├── servers/      # Mumble servers
│   │       │   ├── channels/     # Channel management
│   │       │   ├── users/        # User management
│   │       │   ├── users-online/ # Online users
│   │       │   ├── server-config/# Server configuration
│   │       │   ├── devices/      # Device management
│   │       │   ├── locations/    # GPS map
│   │       │   ├── cctv/         # CCTV cameras map
│   │       │   ├── sip-gateways/ # SIP gateway management
│   │       │   ├── ai-bots/      # AI bot management
│   │       │   ├── provision/    # Auto-provisioning
│   │       │   ├── managers/     # Admin management
│   │       │   ├── logs/         # Event logs
│   │       │   ├── settings/     # App settings
│   │       │   └── talk-online/  # Mumble web client
│   │       ├── components/       # Reusable components
│   │       │   ├── layout/       # Sidebar, Header, DashboardLayout
│   │       │   ├── maps/         # DeviceMap
│   │       │   └── devices/      # DeviceTable
│   │       └── lib/              # API client, auth, hooks
│   ├── shared/                   # Shared types
│   └── infrastructure/           # Service configs
│       ├── nginx/                # Nginx config + SSL
│       ├── mosquitto/            # MQTT broker config
│       ├── murmur-rest/          # ICE bridge Dockerfile
│       └── traccar/              # Traccar config
└── data/                         # Runtime data (gitignored)
    └── mumsi/                    # Generated mumsi configs
```

## API Reference

### Authentication
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/auth/google` | Google OAuth login |
| GET | `/api/auth/azure` | Azure AD login |
| GET | `/api/auth/line` | LINE login |
| POST | `/api/auth/refresh` | Refresh JWT tokens |
| POST | `/api/auth/logout` | Logout |
| GET | `/api/auth/me` | Get current user |

### Mumble Servers
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/mumble/servers` | List all virtual servers |
| POST | `/api/mumble/servers` | Create virtual server |
| POST | `/api/mumble/servers/:id/start` | Start server |
| POST | `/api/mumble/servers/:id/stop` | Stop server |
| DELETE | `/api/mumble/servers/:id` | Delete server |
| GET | `/api/mumble/channels/:serverId` | List channels |
| GET | `/api/mumble/users/:serverId` | List users |

### Devices
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/devices` | List devices (paginated) |
| POST | `/api/devices` | Register device (admin) |
| PUT | `/api/devices/:id` | Update device (admin) |
| DELETE | `/api/devices/:id` | Delete device (admin) |
| POST | `/api/devices/:id/command` | Send MQTT command |

### CCTV Cameras
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/cctvs` | List cameras (filter: source, search) |
| GET | `/api/cctvs/sources` | List distinct sources |
| POST | `/api/cctvs` | Create camera (admin) |
| POST | `/api/cctvs/import` | Import from CSV URL (admin) |
| PUT | `/api/cctvs/:id` | Update camera (admin) |
| DELETE | `/api/cctvs/:id` | Delete camera (admin) |

### SIP Gateways
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/sip-gateways` | List gateways with Docker status |
| POST | `/api/sip-gateways` | Create gateway (admin) |
| PUT | `/api/sip-gateways/:id` | Update gateway (admin) |
| DELETE | `/api/sip-gateways/:id` | Delete gateway + container |
| POST | `/api/sip-gateways/:id/start` | Start container |
| POST | `/api/sip-gateways/:id/stop` | Stop container |
| POST | `/api/sip-gateways/:id/restart` | Restart container |
| GET | `/api/sip-gateways/:id/logs` | Container logs |

### AI Bots
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/ai-bots` | List bots with container status |
| POST | `/api/ai-bots` | Create bot (admin) |
| PUT | `/api/ai-bots/:id` | Update bot (admin) |
| DELETE | `/api/ai-bots/:id` | Delete bot + container (admin) |
| POST | `/api/ai-bots/:id/start` | Start bot container |
| POST | `/api/ai-bots/:id/stop` | Stop bot container |

### Geofences
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/geofences` | List Traccar geofences |
| GET | `/api/geofences/:id` | Get geofence details |
| GET | `/api/geofences/alerts` | List geofence alerts |
| GET | `/api/geofences/devices` | List device-geofence links |

### Notifications
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/push/vapid-key` | Get VAPID public key |
| POST | `/api/push/subscribe` | Subscribe to push notifications |
| POST | `/api/push/unsubscribe` | Unsubscribe from push notifications |
| GET | `/api/notifications/preferences` | Get notification preferences |
| PUT | `/api/notifications/preferences` | Update notification preferences |
| GET | `/api/settings/telegram` | Get Telegram bot config (admin) |
| PUT | `/api/settings/telegram` | Update Telegram bot config (admin) |

### Other
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/locations` | GPS positions from Traccar |
| GET | `/api/provision/:deviceId/config.xml` | Device XML config |
| GET | `/api/managers` | List managers |
| GET | `/api/logs` | Event logs (paginated) |
| GET | `/api/settings` | App settings |

## Development

### Local Development (without Docker)

```bash
# Install dependencies
pnpm install

# Start backend (Express) + frontend (Next.js) concurrently
pnpm dev
```

### Rebuild After Changes

```bash
docker compose up -d --build app
```

### View Logs

```bash
# All services
docker compose logs -f

# Specific service
docker compose logs -f app
docker compose logs -f mumble
```

### Import CCTV Data

Via the UI (`/cctv` → Import CSV) or API:

```bash
# Import Pattaya cameras (511 cameras)
curl -X POST http://localhost:3000/api/cctvs/import \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "source": "pattaya",
    "url": "https://raw.githubusercontent.com/doyze/cctv-map/refs/heads/master/pattaya_cctv.csv"
  }'

# Import Udon Thani cameras (38 cameras)
curl -X POST http://localhost:3000/api/cctvs/import \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "source": "udonthani",
    "url": "https://raw.githubusercontent.com/doyze/cctv-map/refs/heads/master/data/cctv.csv"
  }'
```

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `JWT_SECRET` | Yes | Secret for access token signing |
| `JWT_REFRESH_SECRET` | Yes | Secret for refresh token signing |
| `MONGODB_URI` | Yes | MongoDB connection string |
| `LINE_CHANNEL_ID` | OAuth | LINE Login channel ID |
| `LINE_CHANNEL_SECRET` | OAuth | LINE Login channel secret |
| `GOOGLE_CLIENT_ID` | OAuth | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | OAuth | Google OAuth client secret |
| `AZURE_CLIENT_ID` | OAuth | Azure AD client ID |
| `AZURE_CLIENT_SECRET` | OAuth | Azure AD client secret |
| `AZURE_TENANT_ID` | OAuth | Azure AD tenant ID |
| `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` | Maps | Mapbox GL access token |
| `MQTT_BROKER_URL` | Devices | MQTT broker URL |
| `MQTT_USERNAME` | Devices | MQTT username |
| `MQTT_PASSWORD` | Devices | MQTT password |
| `TRACCAR_API_URL` | GPS | Traccar API endpoint |
| `TRACCAR_API_TOKEN` | GPS | Traccar API auth token |
| `MUMBLE_API_URL` | Voice | Murmur-REST API endpoint |
| `SESSION_SECRET` | Yes | Session encryption secret |
| `TELEGRAM_BOT_TOKEN` | Alerts | Telegram bot token for geofence notifications |
| `TELEGRAM_CHAT_ID` | Alerts | Telegram chat ID for notifications |
| `TELEGRAM_ENCRYPTION_KEY` | Alerts | Encryption key for Telegram bot token storage |
| `VAPID_PUBLIC_KEY` | Push | Web Push VAPID public key |
| `VAPID_PRIVATE_KEY` | Push | Web Push VAPID private key |
| `VAPID_SUBJECT` | Push | Web Push contact (mailto: or https:) |
| `DOCKER_NETWORK` | AI Bots | Docker network for AI bot containers |

## License

MIT
