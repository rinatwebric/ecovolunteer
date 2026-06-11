# Architecture

## Overview

EcoVolunteer is a client-heavy Expo app. The production data path goes through **Supabase**; the `server/` folder is a legacy Express + Drizzle stack kept for reference.

```
┌─────────────────────────────────────────────────────────┐
│                    Expo App (app/)                      │
│  Tabs · Auth · Event · Report · Admin                   │
└─────────────────────────┬───────────────────────────────┘
                          │
              ┌───────────▼───────────┐
              │   lib/api.ts          │
              │   lib/auth-context    │
              │   React Query cache   │
              └───────────┬───────────┘
                          │
              ┌───────────▼───────────┐
              │      Supabase         │
              │  Auth · Postgres ·    │
              │  Storage · RLS        │
              └───────────────────────┘
```

## Client layers

| Layer | Path | Role |
|-------|------|------|
| Screens | `app/*` | Expo Router file-based navigation |
| API | `lib/api.ts` | CRUD, uploads, moderation, points |
| Auth | `lib/auth-context.tsx` | Session + profile state |
| Config | `lib/supabase.ts` | Supabase client init |
| Theme | `constants/colors.ts` | Shared design tokens |

## User flow

1. Register / login → profile created in `profiles`.
2. Browse events (list + map) → open event details.
3. Join event → complete tasks → submit report (photo + geo + comment).
4. Admin reviews report → approve adds points → leaderboard updates.

## Admin flow

- Create/edit events with date validation and map-based location picker.
- Manage tasks per event.
- Moderate pending reports (approve / reject with reason).

## Database

Schema and RLS policies live in `supabase/schema.sql`.

Key business rules enforced in app + DB:

- Cannot join past events.
- One report per user per task.
- Points awarded only on first approval.
- Admin flag on `profiles.is_admin`.

## Maps

- **Web:** `react-leaflet` in `app/(tabs)/map.web.tsx`
- **Mobile:** Leaflet inside `WebView` in `app/(tabs)/map.tsx`
- **Admin location picker:** separate native/web screens under `app/admin/`

## Legacy backend

`server/index.ts` + Drizzle (`shared/schema.ts`) — not wired into the mobile app. Safe to ignore for local development unless you explicitly run `npm run server:dev`.
