# Layout Verification Checklist — Manual Only

> Automated checks cover overflow, element visibility, and screenshot regression.
> This checklist covers what Playwright **cannot** verify: real-device browser chrome,
> touch gesture feel, and human visual inspection.

---

## Prerequisites

| Device | Browser | OS |
|--------|---------|-----|
| iPhone (any model) | Safari | iOS 16+ |
| Android phone (any model) | Chrome | Android 13+ |
| iPad or Android tablet | Safari / Chrome | iOS 16+ / Android 13+ |
| Desktop monitor | Chrome / Firefox | 1280px+ width |

---

## Section 1: 100dvh Behavior on Real Mobile Devices (RLY-01)

**How to test:** Open each page on a physical iPhone or Android phone. Scroll to top and bottom. Rotate device to landscape and back.

**What to verify:** Content fills screen correctly — no clipping behind browser chrome, no blank gaps at the bottom, no content hidden behind the notch or home indicator.

**Pass criteria:** Full page content visible. No horizontal scroll. Address bar collapse does not break layout.

- [ ] `/` (Dashboard)
- [ ] `/devices`
- [ ] `/locations`
- [ ] `/cctv`
- [ ] `/channels`
- [ ] `/managers`
- [ ] `/users`
- [ ] `/users-online`
- [ ] `/servers`
- [ ] `/server-config`
- [ ] `/ai-bots`
- [ ] `/logs`
- [ ] `/provision`
- [ ] `/sip-gateways`
- [ ] `/settings`
- [ ] `/talk-online`

---

## Section 2: Bottom Sheet Swipe Gesture (RLY-02)

**How to test:** Open `/locations` on tablet. Swipe the device bottom sheet up and down at different speeds.

**What to verify:** Smooth transitions between collapsed, half-expanded, and full-screen states. Sheet stays where finger releases. No stutter, no layout jump, no content flicker during transition.

**Pass criteria:** Gesture feels native. Sheet does not snap unexpectedly.

- [ ] Bottom sheet swipe gesture on tablet — smooth and native-feeling

---

## Section 3: Desktop Visual Inspection (RLY-03)

**How to test:** Open each page on a desktop monitor at 1280px+ width. Compare against memory of pre-milestone state.

**What to verify:** No elements shifted, missing, or broken. Sidebar renders correctly. Header visible. Data tables in table mode (not cards). Dialogs render as centered modals (not full-screen).

**Pass criteria:** Layout identical to before the mobile-responsive milestone began.

- [ ] `/` (Dashboard) — Sidebar + Header + stats cards
- [ ] `/devices` — 9-column table visible, no card view
- [ ] `/locations` — Map + sidebar device list, no bottom sheet
- [ ] `/cctv` — Video grid + sidebar
- [ ] `/channels` — Table + sidebar
- [ ] `/managers` — Table + sidebar
- [ ] `/users` — Table + sidebar
- [ ] `/users-online` — Table + sidebar
- [ ] `/servers` — Table + sidebar
- [ ] `/server-config` — Config form + sidebar
- [ ] `/ai-bots` — Table + sidebar
- [ ] `/logs` — Log viewer + sidebar
- [ ] `/login` — Centered login form
- [ ] `/login/callback` — Callback handling
- [ ] `/provision` — Provision form + sidebar
- [ ] `/sip-gateways` — Table + sidebar
- [ ] `/settings` — Settings form + sidebar
- [ ] `/talk-online` — Table + sidebar

---

## Section 4: CCTV Cellular Streaming (RLY-01)

**How to test:** Open `/cctv` on phone using cellular data (disable WiFi). Play a video stream for 30+ seconds.

**What to verify:** Video plays without freezing. Quality adapts based on network conditions (may drop resolution but maintains playback).

**Pass criteria:** Continuous playback for 30 seconds. No buffering spinner that never resolves.

- [ ] CCTV stream plays on cellular without freezing

---

## Sign-off

| Field | Value |
|-------|-------|
| Tester name | |
| Date | |
| Device models tested | |
| Issues found | |
| Approved | [ ] |

---

*Checklist created: 2026-05-17 — Phase 6 Layout Verification*
*To be completed before milestone close*
