# IPPTT-APP-PLATFORM — System Overview

> **IP Push-To-Talk Application Platform**
> Web Management Dashboard for Mumble, Traccar, Talkkonnect and more.
>
> Version: 4.0 | Last Updated: 2026-05-28

---

## Table of Contents

1. [What is IPPTT](#1-what-is-ipptt)
2. [Architecture](#2-architecture)
3. [Technology Stack](#3-technology-stack)
4. [Infrastructure & Services](#4-infrastructure--services)
5. [Backend](#5-backend)
6. [Frontend](#6-frontend)
7. [Real-Time Communication](#7-real-time-communication)
8. [Authentication & Authorization](#8-authentication--authorization)
9. [API Design](#9-api-design)
10. [Data Models](#10-data-models)
11. [Key Design Decisions](#11-key-design-decisions)
12. [Milestones & History](#12-milestones--history)

---

## 1. What is IPPTT

IPPTT-APP-PLATFORM is a **single-pane-of-glass web dashboard** for managing radio communication and tracking infrastructure. It provides a unified interface to control:

- **Mumble Voice Servers** — Create/manage virtual servers, channels, users. Web-based PTT client for browser access.
- **GPS Tracking & Geofencing** — Real-time device tracking on Mapbox GL, draw geofence zones (circle/polygon), receive alerts when devices enter/exit zones.
- **IoT Device Management** — Register and monitor Talkkonnect devices via MQTT. Auto-provision XML configs with variable substitution and version history.
- **SIP Gateways** — Bridge telephone calls into Mumble channels via MUMSI Docker containers.
- **AI Voice Bots** — Voice-activated AI assistants in Mumble channels (Google Gemini).
- **CCTV Cameras** — Manage camera feeds with map overlay and HLS live streaming.

**Core value:** ทุกหน้าต้องใช้งานได้สะดวกสบายบนมือถือเหมือน native app — ติดตั้งได้, รับ notification, ทำงาน offline ได้สมบูรณ์

### Milestones Delivered

| Version | Name | Shipped | Phases |
|---------|------|---------|--------|
| v1.0 | Mobile Responsive | 2026-05-17 | 6 phases — bottom nav, card views, touch targets, full-screen map |
| v2.0 | PWA | 2026-05-22 | 3 phases — Service Worker, push notifications, install prompt |
| v3.0 | Background Sync + Notification Prefs | 2026-05-23 | 5 phases — OfflineQueue, notification toggles, debug fixes |
| v4.0 | Geofence Alerts + Telegram | 2026-05-26 | 6 phases — geofence drawing, real-time alerts, Telegram settings |

---

## 2. Architecture

### Component Diagram

```
                         Internet
                            |
                   [nginx-proxy :80/443]
                   (Let's Encrypt SSL)
                            |
                +-----------+-----------+
                |                       |
         [Next.js Frontend]     [Express Backend]
          (port 3000)            (port 3000)
                |                       |
                +---+---+---+---+---+---+
                    |   |   |   |   |
               [MongoDB] | [MQTT] | [Docker API]
                :27017    | :1883  |
                          | :9001  |
                     [Mumble]  [Traccar]
                      :64738    :8082
                      :64748    :5055

   [Murmur REST]   [mumble-web]   [AI Bots]   [MUMSI Gateways]
     :8080           :8080         (dynamic)    (dynamic)
```

### Data Flow

1. **Auth**: Browser → OAuth redirect (Google/Azure/LINE) → callback → JWT issued → httpOnly cookie
2. **REST**: Browser → nginx-proxy → Express → Service layer → External API / MongoDB → JSON response
3. **Real-time**: Backend events → Socket.IO emit → Browser updates (device status, geofence alerts, location)
4. **MQTT**: IoT devices publish telemetry → Mosquitto broker → MqttService subscribes → process → store
5. **AI Bots**: Admin creates bot config → AiBotDockerService → Docker API → spawn container on ipptt-network
6. **Geofence Alerts**: Traccar WebSocket → GeofenceAlertService → MongoDB + Socket.IO + Telegram + Push

### Architecture Pattern

**Monolith with service-oriented integration.** Single Express server hosts all REST endpoints and Socket.IO. External systems run as Docker containers on the same bridge network (`ipptt-network`), accessed via HTTP REST or MQTT.

---

## 3. Technology Stack

### Backend (Express + TypeScript)

| Package | Purpose |
|---------|---------|
| express ^4.21 | HTTP server / REST API |
| mongoose ^8.8 | MongoDB ODM |
| socket.io ^4.8 | WebSocket real-time events |
| passport ^0.7 | OAuth2 authentication framework |
| jsonwebtoken ^9.0 | JWT token management |
| zod ^3.23 | Request validation schemas |
| winston ^3.15 | Structured logging |
| helmet ^8.0 | Security headers |
| express-rate-limit ^7.4 | Rate limiting |
| mqtt ^5.10 | MQTT broker client |
| dockerode ^4.0 | Docker API client |
| ws ^8.18 | Raw WebSocket (Traccar) |

### Frontend (Next.js 14 + React 18)

| Package | Purpose |
|---------|---------|
| next ^14.2 | React framework (App Router) |
| react ^18.3 | UI library |
| @mui/material ^6.1 | Material UI component library |
| mapbox-gl ^3.7 | Map rendering |
| recharts ^2.13 | Charts and graphs |
| hls.js ^1.6 | HLS video streaming |
| socket.io-client ^4.8 | WebSocket client |
| @serwist/next ^9.5 | Service Worker / PWA |

### Infrastructure

| Component | Technology |
|-----------|-----------|
| Runtime | Node.js >= 20, pnpm >= 9 |
| Database | MongoDB 7 |
| Reverse Proxy | nginx-proxy + Let's Encrypt (production), nginx:alpine (dev) |
| Container | Docker + Docker Compose |
| CI/CD | GitHub Actions (lint, typecheck, test) |
| Base Image | node:20-alpine |

---

## 4. Infrastructure & Services

### Production (docker-compose.prod.yml)

| Service | Container | Port | Description |
|---------|-----------|------|-------------|
| nginx-proxy | ipptt-nginx-proxy | 80, 443 | Reverse proxy with auto SSL via Let's Encrypt |
| acme-companion | ipptt-acme | — | Auto-renew TLS certificates |
| app | ipptt-app | 3000 (exposed) | Next.js frontend + Express backend in single container |
| mongodb | ipptt-mongodb | 27017 (internal) | MongoDB 7 with healthcheck |
| mumble | ipptt-mumble | 64738-64748 | Mumble voice server (murmurd) |
| murmur-rest | ipptt-murmur-rest | 8080 (internal) | ICE-to-REST bridge for Mumble API |
| mumble-web | ipptt-mumble-web | 8080 (internal) | Browser-based Mumble client |
| traccar | ipptt-traccar | 5055, 8082 | GPS tracking server |
| mosquitto | ipptt-mosquitto | 1883, 9001 | MQTT broker for IoT devices |
| ai-bot | (build-only) | dynamic | AI voice bot Docker image |

### Network

All services share a single Docker bridge network: `ipptt-network`

---

## 5. Backend

### API Routes (16 route groups)

| Route File | Base Path | Description |
|------------|-----------|-------------|
| `auth.ts` | `/api/auth/*` | OAuth2 login (Google, Azure, LINE), JWT refresh, logout, me |
| `servers.ts` | `/api/mumble/servers` | Mumble virtual server CRUD |
| `channels.ts` | `/api/mumble/channels` | Channel management per server |
| `users.ts` | `/api/mumble/users` | Mumble user registration |
| `devices.ts` | `/api/devices` | IoT device registration, MQTT status |
| `locations.ts` | `/api/locations` | Device position data from Traccar |
| `geofences.ts` | `/api/geofences` | Geofence CRUD + alerts + device assignment |
| `cctvs.ts` | `/api/cctvs` | CCTV camera management |
| `sipGateways.ts` | `/api/sip` | SIP gateway Docker lifecycle |
| `aiBots.ts` | `/api/ai-bots` | AI bot container management |
| `provision.ts` | `/api/provision` | XML config template provisioning |
| `managers.ts` | `/api/managers` | Manager approval, role management |
| `settings.ts` | `/api/settings` | Global app settings |
| `telegramSettings.ts` | `/api/telegram` | Telegram bot token + chat ID config |
| `notificationPreferences.ts` | `/api/notification-preferences` | Per-event notification toggles |
| `push.ts` | `/api/push` | Web push subscription management |
| `logs.ts` | `/api/logs` | Event log with CSV export |

### Core Services (src/backend/src/services/)

| Service | Role |
|---------|------|
| `MumbleService` | ICE (ZeroC) communication with Mumble servers |
| `TraccarService` | Traccar REST API client (devices, positions, geofences) |
| `GeofenceAlertService` | Traccar WebSocket listener → MongoDB + Socket.IO + Telegram + Push |
| `MqttService` | Subscribe to MQTT topics, process device telemetry |
| `AiBotDockerService` | Docker API client — create/start/stop/remove AI bot containers |
| `TelegramService` | Send geofence alert messages via Telegram Bot API |
| `PushService` | Send web push notifications via Web Push API |
| `ProvisionService` | XML template rendering with variable substitution |
| `WebSocketService` | Manage Socket.IO rooms and event broadcasting |
| `ConfigService` | Application configuration management |

---

## 6. Frontend

### Pages (17 routes)

| Route | Page | Description |
|-------|------|-------------|
| `/` | Dashboard | Overview stats, quick actions |
| `/login` | Login | OAuth2 login (Google, Azure, LINE) |
| `/servers` | Servers | Mumble virtual server management |
| `/channels` | Channels | Channel list per server |
| `/users-online` | Users Online | Connected users on Mumble servers |
| `/talk-online` | Talk Online | Browser-based PTT web client |
| `/devices` | Devices | IoT device registration and monitoring |
| `/locations` | Locations | GPS map + geofence drawing + real-time alerts |
| `/cctv` | CCTV | Camera management + HLS streaming |
| `/sip-gateways` | SIP Gateways | Telephone-to-Mumble bridge management |
| `/ai-bots` | AI Bots | AI voice assistant container management |
| `/provision` | Provision | XML config template editor + deploy |
| `/managers` | Managers | Admin user approval and role management |
| `/users` | Users | All registered users |
| `/settings` | Settings | Telegram config + notification preferences |
| `/logs` | Logs | Event log viewer + CSV export |
| `/server-config` | Server Config | System configuration |
| `/~offline` | Offline | Offline fallback page |

### PWA Features

- **Installable** — Add to home screen on Android/iOS
- **Push Notifications** — Web Push API with engagement-gated permission flow
- **Offline Support** — Service Worker with app shell precaching + runtime caching strategies
- **Background Sync** — OfflineQueue (IndexedDB) with automatic flush on reconnect
- **Notification Preferences** — Per-event toggles (geofence alert, device offline, security alert)

### Responsive Design

- **Desktop**: Sidebar navigation + data tables
- **Mobile**: Bottom navigation bar + card views, full-screen dialogs, touch-optimized (44x44px targets)
- **All 19 pages** verified on phone, tablet, and desktop

---

## 7. Real-Time Communication

### Socket.IO (WebSocket)

| Event | Direction | Purpose |
|-------|-----------|---------|
| `device:status` | Server → Client | Device online/offline status changes |
| `device:location` | Server → Client | Real-time GPS position updates |
| `geofence:alert` | Server → Client | Geofence enter/exit alerts |
| `mumble:userUpdate` | Server → Client | Mumble user join/leave/channel change |
| `event:log` | Server → Client | System event log entries |
| `join` / `leave` | Client → Server | Subscribe/unsubscribe to rooms |

### MQTT (IoT Telemetry)

- Devices publish status/telemetry to topic: `talkkonnect/{deviceId}/#`
- MqttService subscribes and processes inbound messages
- Heartbeat monitoring for device online/offline detection

### Traccar WebSocket

- Backend connects to Traccar's internal WebSocket for geofence events
- GeofenceAlertService listens for `geofenceEnter` / `geofenceExit` events
- Alerts are stored in MongoDB and broadcast via Socket.IO + Telegram + Push

---

## 8. Authentication & Authorization

### OAuth2 Providers

| Provider | Strategy | Scope |
|----------|----------|-------|
| Google | passport-google-oauth20 | profile, email |
| Azure AD | passport-azure-ad | openid, profile, email |
| LINE | custom passport strategy | profile |

### Token Flow

1. User clicks OAuth provider → redirect to provider
2. Provider callback → backend validates → issues JWT access + refresh tokens
3. JWT stored in httpOnly cookie (`token` / `refreshToken`)
4. Every API request includes cookie → `authenticate.ts` middleware verifies JWT
5. Device API key → separate JWT via `deviceApiKey.ts` middleware

### RBAC (Role-Based Access Control)

| Role | Access |
|------|--------|
| `admin` | Full access — all pages, all API routes |
| `user` | Read-only access to most pages, limited API routes |
| Unapproved | Blocked by `requireApproved.ts` middleware |

First user to login via OAuth automatically gets `admin` role.

---

## 9. API Design

### Response Envelope

All API responses follow a consistent format:

```json
{
  "success": true,
  "data": { ... },
  "pagination": { "page": 1, "limit": 20, "total": 150 }
}
```

Error:
```json
{
  "success": false,
  "error": {
    "message": "Validation failed",
    "code": "VALIDATION_ERROR"
  }
}
```

### Validation

- **Zod schemas** per route in `validators/` directory
- `validate.ts` middleware applies schema before route handler
- Consistent error format for validation failures

### Key Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/auth/me` | Current user info |
| GET | `/api/mumble/servers` | List Mumble servers |
| POST | `/api/mumble/servers` | Create virtual server |
| GET | `/api/devices` | List registered devices |
| POST | `/api/devices` | Register new device |
| GET | `/api/locations` | Device positions (from Traccar) |
| GET | `/api/geofences` | List geofences |
| POST | `/api/geofences` | Create geofence |
| GET | `/api/geofences/alerts` | Geofence alert history |
| GET | `/api/cctvs` | List CCTV cameras |
| POST | `/api/sip` | Create SIP gateway |
| POST | `/api/ai-bots/:id/start` | Start AI bot container |
| POST | `/api/provision/render` | Render config template |
| PUT | `/api/notification-preferences` | Update notification toggles |
| POST | `/api/push/subscribe` | Register push subscription |
| GET | `/api/logs` | Event logs (paginated, filterable) |

---

## 10. Data Models

### MongoDB Collections (15 models)

| Model | Collection | Key Fields |
|-------|-----------|------------|
| `User` | `users` | displayName, email, role, authProvider |
| `Manager` | `managers` | name, email, role, approved, notificationPreferences |
| `Device` | `devices` | name, traccarDeviceId, mqttTopic, status, apiKey |
| `DeviceConfig` | `deviceconfigs` | deviceId, configXml, version, templateId |
| `ConfigTemplate` | `configtemplates` | name, template, variables, version |
| `Cctv` | `cctvs` | name, url, latitude, longitude, type |
| `Channel` | `channels` | name, serverId, parentId, position |
| `SipGateway` | `sipgateways` | name, containerId, channel, serverId, phoneNumber |
| `AiBot` | `aibots` | name, containerId, channel, model, language |
| `EventLog` | `eventlogs` | level, message, category, metadata |
| `GeofenceAlert` | `geofencealerts` | traccarEventId, type, deviceName, geofenceName, eventTime |
| `GeofenceDeviceLink` | `geofencedevicelinks` | geofenceId, deviceId (per-device assignment) |
| `PushSubscription` | `pushsubscriptions` | endpoint, keys, userId |
| `TelegramConfig` | `telegramconfigs` | botToken (AES-256-GCM encrypted), chatId |
| `IdempotencyRecord` | `idempotencyrecords` | key, createdAt (offline sync dedup) |

---

## 11. Key Design Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Monolith over microservices | Small team, single deployment, simpler ops | ✓ Good |
| Docker Compose for all services | Consistent dev/prod, no cloud lock-in | ✓ Good |
| Mongoose ODM (no migrations) | Schema flexibility, embedded docs | ✓ Good |
| Socket.IO for real-time | Built-in reconnection, rooms, auth | ✓ Good |
| deviceApiKey auth | Devices authenticate without user accounts | ✓ Good |
| Zod validators per route | Input validation at API boundary | ✓ Good |
| MUI responsive primitives | Already in stack, well-tested mobile patterns | ✓ Good |
| Serwist v9 for Service Worker | Next.js 14 integration, active maintenance | ✓ Phase 7 |
| Web Push API for notifications | Standard protocol, no vendor lock-in | ✓ Phase 8 |
| Engagement-gated permission UX | Browser raw prompt has ~90% denial rate | ✓ Phase 8 |
| 6-state IndexedDB OfflineQueue | Full lifecycle tracking: PENDING → SYNCED | ✓ Phase 12 |
| AES-256-GCM token encryption | Node.js crypto — no extra dependencies | ✓ Phase 15 |
| Per-device geofence assignment | Explicit control over which devices trigger alerts | ✓ Phase 17 |
| Cache-check-env config for Telegram | Dynamic reload without server restart | ✓ Phase 15 |

---

## 12. Milestones & History

### v1.0 — Mobile Responsive (2026-05-17)

Bottom navigation bar, safe area CSS, touch targets (44x44px), all 6 data tables → card views on mobile, full-screen GPS map with bottom sheet, offline resilience (CacheStore, staleness indicator, Socket.IO reconnect). 19 pages verified on phone/tablet/desktop.

### v2.0 — PWA (2026-05-22)

Serwist Service Worker integration, app shell precaching, runtime caching strategies, offline fallback page, PWA manifest with icons, push notifications (VAPID + MongoDB subscriptions + web-push delivery), custom install prompt (beforeinstallprompt), nginx PWA cache headers, theme integration.

### v3.0 — Background Sync + Notification Preferences (2026-05-23)

Notification preferences backend (embedded subdocument on Manager), per-event toggle UI with master kill switch, 6-state IndexedDB OfflineQueue, axios interceptors for automatic queuing, SW Background Sync, SyncStatusBadge, last-write-wins conflict resolution. Debug fixes: ai-bot-wrong-channel, mobile-missing-action-buttons, new-user-not-in-list.

### v4.0 — Geofence Alerts + Telegram Settings (2026-05-26)

AES-256-GCM encrypted Telegram credentials, Telegram settings page (bot token + chat ID, test connection), per-device geofence assignment (auto-link removed), device multi-select dialog at geofence creation, "N devices assigned" chips, zero-device warning dialog, real-time geofence alert hook with 60s cooldown dedup, alert toast Snackbar with "View on Map" fly-to, gesture lock during geofence draw, circle preview with @turf/circle, polygon vertex count tracking with Done button.

---

*Last updated: 2026-05-28 — covering v4.0 milestone*
