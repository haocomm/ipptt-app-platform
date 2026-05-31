# IPPTT App Platform

## Project Configuration

| Field | Value |
|-------|-------|
| **Name** | IPPTT App Platform |
| **Type** | Full-Stack Platform |
| **Structure** | Monorepo |
| **Stack** | Next.js + Material UI + Node.js/Express + MongoDB |
| **Database** | MongoDB + Mongoose ODM |
| **Tracking** | GitHub Issues |
| **Created** | 2026-03-20 |

## Architecture

```
src/
├── frontend/          # Next.js application
│   ├── app/           # App router pages
│   ├── components/    # React components
│   ├── lib/           # Frontend utilities
│   └── styles/        # CSS/styling
├── backend/           # Node.js API server
│   ├── routes/        # API routes
│   ├── models/        # MongoDB models (Mongoose)
│   ├── middleware/     # Express middleware
│   ├── services/      # Business logic
│   └── utils/         # Backend utilities
├── shared/            # Shared types, constants, utils
└── infrastructure/    # Docker, CI/CD, deployment configs
```

## Tech Stack Details

### Frontend
- **Framework**: Next.js 14+ (App Router)
- **Language**: TypeScript
- **UI Library**: Material UI (dark theme / DashDarkX-inspired)
- **State**: React Context / Zustand
- **Maps**: Mapbox GL JS
- **Real-time**: Socket.IO (WebSocket)

### Backend
- **Runtime**: Node.js
- **Framework**: Express.js
- **Language**: TypeScript
- **Database**: MongoDB with Mongoose ODM

### Infrastructure
- **Containerization**: Docker Compose (all services)
- **Services**: Mumble, Traccar, Mosquitto MQTT, mumble-web, MongoDB, Nginx
- **CI/CD**: GitHub Actions
- **Package Manager**: pnpm (monorepo workspaces)
- **TLS**: Nginx reverse proxy

### Integrations
- **Mumble** (v1.5.857) — Voice server, managed via ICE admin interface
- **Traccar** — GPS tracking, REST API + WebSocket
- **Talkkonnect** — RPi devices, managed via MQTT
- **mumble-web** — Browser-based Mumble client

## Agent Squad

### Default Agents
- Product Manager - Requirements, user stories, prioritization
- Architect - System design, tech decisions, patterns
- Frontend Engineer - Next.js, React, UI/UX implementation
- Backend Engineer - Node.js, API design, database integration
- QA Engineer - Testing strategy, test automation, quality gates
- DevOps Engineer - CI/CD, Docker, deployment, monitoring

### Specialized Agents
- Security Agent - Auth patterns, vulnerability scanning, security audits
- Performance Agent - Optimization, caching, load testing
- Data/Analytics Agent - Database design, data pipelines, analytics

## Issue Tracking

All tasks tracked via GitHub Issues with labels:
- `feature` - New features
- `bug` - Bug fixes
- `enhancement` - Improvements
- `security` - Security-related
- `performance` - Performance-related
- `documentation` - Docs updates
