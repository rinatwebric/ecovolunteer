# Architecture

## Overview

EcoVolunteer is a client-heavy Expo app with two interchangeable data backends behind `lib/api.ts` (selected by `lib/data-mode.ts`):

- **Demo mode (default)** — `lib/demo/*` serves seeded in-memory data (dates generated relative to today, reset on reload). This is what the deployed portfolio build uses; it needs no env vars and never depends on a live backend.
- **Supabase mode** — `lib/api.supabase.ts` talks to Supabase Auth/Postgres/Storage with RLS. Enabled only when `EXPO_PUBLIC_DATA_MODE=supabase` and both Supabase env vars are set.

Both implementations expose the same `api` surface and semantics (participation-gated reports, one report per user/task, idempotent moderation points, rejected-report resubmit). The `server/` folder is a legacy Express + Drizzle stack kept for reference.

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
| API | `lib/api.ts` → `lib/demo/api.ts` / `lib/api.supabase.ts` | CRUD, uploads, moderation, points |
| Auth | `lib/auth-context.tsx` | Session + profile state (demo or Supabase branch) |
| Config | `lib/supabase.ts`, `lib/data-mode.ts` | Supabase client init (typed via `lib/supabase.types.ts`), mode selection |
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
- One report per user per task (unique index in the DB; rejected reports can be resubmitted).
- Reports require joined participation and a task belonging to the event (enforced in API and RLS).
- Points awarded only on first approval; moderation is atomic via the `moderate_report` RPC, self-moderation is blocked.
- Profile owners cannot change their own points or admin flag (DB trigger); profile rows are created by an auth trigger at sign-up.
- Admin flag on `profiles.is_admin`.

## Maps

- **Web:** `react-leaflet` in `app/(tabs)/map.web.tsx`
- **Mobile:** Leaflet inside `WebView` in `app/(tabs)/map.tsx`
- **Admin location picker:** separate native/web screens under `app/admin/`

## Legacy backend

`server/index.ts` + Drizzle (`shared/schema.ts`) — not wired into the mobile app. Safe to ignore for local development unless you explicitly run `npm run server:dev`.
