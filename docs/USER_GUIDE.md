# IPPTT-APP-PLATFORM — User Guide

> คู่มือการใช้งานสำหรับผู้ใช้ — วิธีใช้งานทุกหน้าของระบบ
> Last Updated: 2026-05-28

---

## Table of Contents

1. [Getting Started](#1-getting-started)
2. [Navigation](#2-navigation)
3. [Dashboard](#3-dashboard)
4. [Servers — Mumble Voice Servers](#4-servers)
5. [Channels — Channel Management](#5-channels)
6. [Users Online — Live User Monitor](#6-users-online)
7. [Talk Online — Web PTT Client](#7-talk-online)
8. [Devices — IoT Device Management](#8-devices)
9. [Locations — GPS Map & Geofences](#9-locations)
10. [CCTV — Camera Monitoring](#10-cctv)
11. [SIP Gateways — Telephone Bridge](#11-sip-gateways)
12. [AI Bots — Voice AI Assistants](#12-ai-bots)
13. [Provision — Config Templates](#13-provision)
14. [Managers — Admin Management](#14-managers)
15. [Users — Registered Users](#15-users)
16. [Settings — App Configuration](#16-settings)
17. [Logs — Event Logs](#17-logs)
18. [Server Config — System Settings](#18-server-config)
19. [PWA Features](#19-pwa)

---

## 1. Getting Started

### Logging In

1. Open `https://app.ipptt.com` in your browser
2. Click **Login**
3. Choose your login method:
   - **Google** — Login with your Google account
   - **Azure AD** — Login with your Microsoft work account
   - **LINE** — Login with your LINE account
4. First login? Your account will be automatically created. An admin needs to approve your account before you can access all features.

### Supported Browsers

| Browser | Support |
|---------|---------|
| Chrome / Edge (Android) | Full support — PWA install, push notifications |
| Safari (iOS) | Full support — PWA install, limited push |
| Firefox | Full support |

---

## 2. Navigation

### Desktop (wide screens)

- **Left sidebar** — All pages listed with icons
- Click any menu item to navigate
- Current page highlighted in the sidebar

### Mobile (phone/tablet)

- **Bottom navigation bar** — Quick access to main pages
- **Hamburger menu** (☰ top-left) — Open full sidebar drawer
- **Swipe** drawer or tap outside to close

### Common UI Patterns

- **Dark theme** throughout — designed for low-light environments
- **Tables** on desktop → **Cards** on mobile
- **Full-screen dialogs** on mobile for forms and detail views
- **Pull-to-refresh** on list pages (mobile)

---

## 3. Dashboard

**Path**: `/`

The Dashboard gives you an overview of the entire system:

- **Server Status** — How many Mumble servers are online
- **Device Status** — Online/offline device count
- **Recent Events** — Latest system events and alerts
- **Quick Actions** — Shortcuts to common tasks

---

## 4. Servers — Mumble Voice Servers

**Path**: `/servers`

Manage Mumble virtual servers (Murmur instances). Each server is an independent voice chat room.

### Viewing Servers

The main page shows all virtual servers with:
- Server name, port, status (online/offline)
- Connected user count

### Creating a Server

1. Click **Create Server** (floating action button on mobile)
2. Fill in:
   - **Server Name** — Display name
   - **Port** — Unique port for this server
   - **Welcome Text** — Message users see when connecting
   - **Max Users** — User limit
   - **Bandwidth** — Audio quality setting (higher = better quality)
3. Click **Create**

### Managing a Server

Click on any server to:
- **Start/Stop** — Turn server on or off
- **Edit** — Change configuration
- **Delete** — Remove server and all its channels/users
- **View Channels** — Jump to channel management

### Connecting to a Server

Users connect using any Mumble client:
- **Address**: `app.ipptt.com`
- **Port**: The port assigned to the server
- Or use the built-in **Talk Online** web client

---

## 5. Channels — Channel Management

**Path**: `/channels`

Channels are rooms within a Mumble server. Users join channels to talk.

### Viewing Channels

1. Select a server from the dropdown at the top
2. Channel tree shows the hierarchy — parent channels with sub-channels indented
3. Each channel shows user count and status

### Creating a Channel

1. Click **Create Channel**
2. Fill in:
   - **Name** — Channel name
   - **Parent** — Optional parent channel for hierarchy
   - **Description** — Channel purpose/description
   - **Position** — Sort order in the list
3. Click **Create**

### Managing Channels

Click on a channel to:
- **Edit** — Change name, description, parent
- **Delete** — Remove channel (must be empty)
- **Move** — Reposition in hierarchy

---

## 6. Users Online — Live User Monitor

**Path**: `/users-online`

Real-time view of who is connected to Mumble servers.

### What You See

- **Username** — Mumble username
- **Server** — Which server they are on
- **Channel** — Current channel
- **Status** — Online, muted, deafened
- **Duration** — How long they've been connected

### Actions

- Click on a user to see details
- Information updates in real-time via WebSocket

---

## 7. Talk Online — Web PTT Client

**Path**: `/talk-online`

Push-To-Talk (PTT) web client — talk on Mumble channels directly from your browser, no app needed.

### How to Use

1. Select a **server** from the dropdown
2. Select a **channel** to join
3. Enter your **username**
4. Click **Connect**
5. **Press and hold** the PTT button to talk, release to listen
   - On desktop: Click and hold the button, or press Spacebar
   - On mobile: Touch and hold the button

### Controls

| Control | Action |
|---------|--------|
| PTT Button | Push to talk |
| Mute | Mute your microphone |
| Speaker | Adjust volume |

### Permissions

First time using the web client, your browser will ask for microphone permission. Click **Allow**.

---

## 8. Devices — IoT Device Management

**Path**: `/devices`

Register and monitor IoT devices (Talkkonnect PTT hardware).

### Device List

Each device card/row shows:
- **Device Name** — Friendly name
- **Unique ID** — Hardware identifier
- **Status** — Online (green) / Offline (red)
- **Last Seen** — When the device last reported
- **MQTT Topic** — Communication channel

### Registering a Device

1. Click **Add Device**
2. Fill in:
   - **Name** — Friendly name for the device
   - **Unique ID** — Device hardware ID
3. Click **Create**

### Device Details

Click on a device to:
- View connection history
- See current MQTT topic
- Edit device name
- Delete device

---

## 9. Locations — GPS Map & Geofences

**Path**: `/locations`

The most feature-rich page. View GPS positions on a map, create geofence zones, and monitor alerts.

### Map Tab

Shows real-time device positions on a Mapbox map:
- **Device markers** — Each device shown as a dot on the map
- **Click a marker** — See device info, last position, speed
- **Zoom/Pan** — Mouse scroll or pinch-to-zoom on mobile
- **Live updates** — Positions update via Socket.IO

### Geofences Tab

Create and manage virtual boundary zones.

#### Creating a Geofence

1. Switch to **Geofences** tab
2. Click **Create Geofence**
3. **Circle**: Click center point on map → adjust radius with slider
4. **Polygon**: Click points on map to draw shape → click **Done** when complete
5. Fill in:
   - **Name** — Zone name (e.g., "Warehouse Zone")
   - **Description** — Optional notes
6. Click **Save**

#### Assigning Devices to a Geofence

After creating a geofence:
1. A device selection dialog appears
2. Search or scroll to find devices
3. Select devices that should trigger alerts when entering/exiting this zone
4. Click **Confirm**

On mobile: During geofence drawing, use one finger to draw — map pan is locked. Pinch with two fingers to zoom.

#### Managing Geofences

Each geofence in the list shows:
- Name and description
- **"N devices assigned"** chip — how many devices are linked
- Tap/click to edit, delete, or reassign devices

### Alerts Tab

Shows real-time geofence alert history:

- **Enter** alerts — Device entered a zone (green)
- **Exit** alerts — Device left a zone (red)
- Each alert shows device name, zone name, and timestamp
- **Toast notification** appears at the bottom when a new alert fires (60-second cooldown per device+zone)
- **View on Map** button in toast — flies the map to the alert location

---

## 10. CCTV — Camera Monitoring

**Path**: `/cctv`

Manage security cameras with live streaming.

### Viewing Cameras

- **Grid view**: Multiple camera feeds tiled
- **Map view**: Camera locations overlaid on a map

### Adding a Camera

1. Click **Add Camera**
2. Fill in:
   - **Name** — Camera name
   - **Stream URL** — HLS or RTSP stream URL
   - **Latitude / Longitude** — Camera location for map overlay
   - **Type** — HLS or RTSP
3. Click **Save**

### Watching Live Feed

Click on any camera to open the live stream. Uses HLS.js for browser playback.

---

## 11. SIP Gateways — Telephone Bridge

**Path**: `/sip-gateways`

Bridge telephone calls into Mumble channels. Each gateway is a Docker container running MUMSI (Mumble-to-SIP bridge).

### Creating a SIP Gateway

1. Click **Create Gateway**
2. Fill in:
   - **Name** — Gateway name
   - **Phone Number** — Phone number for the bridge
   - **Server** — Target Mumble server
   - **Channel** — Target channel for incoming calls
3. Click **Create** — Docker container starts automatically

### Managing Gateways

- **Start/Stop** — Control the gateway container
- **Restart** — Restart the container
- **Logs** — View container logs
- **Delete** — Remove gateway and container

---

## 12. AI Bots — Voice AI Assistants

**Path**: `/ai-bots`

Manage AI voice bots that can join Mumble channels and respond to voice commands (powered by Google Gemini).

### Creating an AI Bot

1. Click **Create Bot**
2. Fill in:
   - **Name** — Bot display name
   - **Channel** — Which Mumble channel to join
   - **Language** — `th` (Thai) or `en` (English)
   - **Model** — AI model (default: gemini)
3. Click **Create** — Docker container starts automatically

### Controlling Bots

| Action | Description |
|--------|-------------|
| **Start** | Start the bot container |
| **Stop** | Stop the bot container |
| **Restart** | Restart the container |
| **Logs** | View bot output |
| **Delete** | Remove bot and container |

### Mobile Note

On phones, the action buttons (Start/Stop/Restart) appear in the card view. Tap a bot card to expand and see all buttons.

---

## 13. Provision — Config Templates

**Path**: `/provision`

Create and deploy XML configuration templates for IoT devices with variable substitution.

### Creating a Template

1. Click **New Template**
2. Fill in:
   - **Name** — Template name
   - **Template** — XML content with `{{variable}}` placeholders
3. Click **Save**

### Rendering a Template

1. Select a template
2. Fill in values for each variable
3. Click **Render** — Preview the generated config
4. Click **Deploy** to send the config to devices

### Version History

Templates support versioning — each save creates a new version. Use the history view to see past versions and rollback if needed.

---

## 14. Managers — Admin Management

**Path**: `/managers`

Admin-only page for approving users and managing roles.

### Approving Users

New users appear in the list with "Pending" status:
1. Find the user
2. Click **Approve** to grant system access
3. Or **Reject** to deny

### Managing Roles

- **Admin** — Full system access
- **User** — Limited access (read-only for most pages)

Change roles by clicking on a manager and editing their role.

---

## 15. Users — Registered Users

**Path**: `/users`

List of all registered users in the system. Shows:
- Display name
- Email
- Auth provider (Google/Azure/LINE)
- Role

---

## 16. Settings — App Configuration

**Path**: `/settings`

Personal and system settings.

### Notification Preferences

Toggle which events send you push notifications:
- **Geofence Alert** — Device enters/exits a zone
- **Device Offline** — Device goes offline
- **Security Alert** — Security-related events
- **Master Kill Switch** — Turn off all notifications

Changes take effect immediately.

### Telegram Settings (Admin only)

Configure Telegram bot for geofence alert delivery:
1. Enter **Bot Token** (from @BotFather)
2. Enter **Chat ID** (target group or channel)
3. Click **Test Connection** to verify
4. Click **Save**

Bot token is stored encrypted (AES-256-GCM). The field shows a masked value when already configured. Clear the field and save to disable Telegram alerts.

---

## 17. Logs — Event Logs

**Path**: `/logs`

System event log with full audit trail.

### Viewing Logs

- **Filter by category** — Server, Device, Security, System
- **Filter by level** — Info, Warn, Error
- **Date range** — Select start and end dates

### CSV Export

Click **Export CSV** to download logs as a spreadsheet. Useful for reports and audits.

---

## 18. Server Config — System Settings

**Path**: `/server-config`

Global system configuration. Settings here affect the entire platform. Admin access required.

---

## 19. PWA Features

IPPTT is a Progressive Web App — it works like a native mobile app.

### Installing on Your Phone

**Android (Chrome)**:
1. Open `https://app.ipptt.com` in Chrome
2. Tap the install banner at the bottom, or tap ⋮ → **Add to Home screen**
3. IPPTT appears as an app icon on your home screen

**iOS (Safari)**:
1. Open in Safari
2. Tap the Share button (↑)
3. Scroll down and tap **Add to Home Screen**
4. Tap **Add**

### Push Notifications

1. After installing or on first visit, you'll see a notification banner
2. Tap **Enable Notifications** to allow
3. You'll receive alerts for geofence events, device status changes, etc.
4. Manage which notifications you receive in **Settings**

### Offline Mode

When you lose internet connection:
- Previously loaded pages continue to work
- A **"You are offline"** banner appears at the top
- Forms you submit while offline are **queued** and automatically sent when you reconnect
- Check the **Sync Status** badge (bottom-right) for pending items

### Updating the App

The PWA auto-updates in the background. When a new version is available, you'll see an **Update** prompt — tap to refresh.

---

*Last updated: 2026-05-28*
