# EcoVolunteer: demo mode for portfolio (Variant A — dual mode)

**Goal:** The deployed portfolio site works with zero backend config and never breaks when the free Supabase project pauses, while the real Supabase implementation stays in the repo behind an env flag.

## Intent

EcoVolunteer is a portfolio piece. Reviewers must be able to open the web build and immediately use every flow (events, map, join, report, admin moderation, leaderboard) without a live Supabase project. The existing Supabase project is not deleted or modified by this change.

## Approach chosen

**Variant A — two data modes behind one interface.** Alternatives considered and rejected:

- **B — remove Supabase completely:** simpler, but loses the Auth/Postgres/Storage/RLS story that is valuable in a portfolio and is costly to restore.
- **C — keep Supabase + keep-alive ping:** retains exactly the fragility being removed (secrets on the host, pause risk if a ping fails).

## Design

### Mode resolution (`lib/data-mode.ts`, new)

- `EXPO_PUBLIC_DATA_MODE=supabase` **and** both `EXPO_PUBLIC_SUPABASE_URL` + `EXPO_PUBLIC_SUPABASE_ANON_KEY` present → Supabase mode.
- Anything else (unset, `demo`, missing keys) → demo mode. Demo is the safe default, so a Vercel deploy with no env vars just works.

### Data layer

- `lib/api.supabase.ts` — the current `lib/api.ts` moved verbatim; only the week/month key helpers move out to `lib/date-keys.ts` (shared by both implementations so they cannot drift).
- `lib/demo/seed.ts` — builds a fresh in-memory dataset every app start. **All dates are relative to today** (today / +1d / +3d / +6d / +9d / −2d / −5d), because `api.getEvents` filters `today`/`soon`/`past` against the current date; fixed past dates would silently empty those filters. Internal row types mirror the Postgres rows (`snake_case pulled from schema.sql`), so demo mappers produce exactly the shapes the screens already consume.
- `lib/demo/store.ts` — the mutable singleton dataset + reset. State is memory-only: a page reload restores the seed, which is the predictable behavior for a reviewer.
- `lib/demo/session.ts` — current demo user id singleton shared by demo auth and demo api (`requireUserId` equivalent).
- `lib/demo/api.ts` — implements the same method set and semantics as the Supabase api: search/filter/sort events, tasks, participants, join/leave upserts, one-report-per-task guard, my reports, leaderboard by total/week/month (week/month filtered by current key, same as Supabase), profile update, avatar/report-photo "uploads" (the picked URI is kept as-is; no storage), admin CRUD for events/tasks (including the auto-created default "Отчет об участии" task), admin report moderation with points awarding to week/month/total.
- `lib/api.ts` — barrel: `export const api = isDemoMode ? demoApi : supabaseApi`.
- `lib/supabase.ts` — client is only constructed when URL+key are present (exported as a possibly-null client asserted non-null for the Supabase path); in demo mode nothing Supabase is initialized.

### Auth (`lib/auth-context.tsx`, `app/auth.tsx`)

- `AuthContextValue` gains `loginAsDemo(role: "user" | "admin")`. In Supabase mode it is a no-op that throws a clear error; UI only shows it in demo mode.
- Demo provider logic lives in the same context file: seeded demo volunteer (`demo@ecovolunteer.app`) and admin (`admin@ecovolunteer.app`), form login against demo credentials (`demo1234` / `admin1234`), registration creates a profile in the demo store with 0 points. Any other email/password is rejected in demo mode.
- Auth screen in demo mode shows: hint box with demo credentials + two buttons "Войти как демо-волонтёр" / "Войти как админ". Screens other than `auth.tsx` are untouched by the demo change.

### Seed content (fictional, Kazan)

- 2 accounts (volunteer, admin) + 8 volunteers with points spread for the leaderboard (current week/month keys so week/month leaderboards are non-empty).
- 7 events covering all filters, coordinates clustered around Kazan for the map; 2–3 tasks each.
- Participants on upcoming events; reports in all moderation states (approved with points, pending for the admin queue, rejected with reason).

## Constraints / non-goals

- No persistence in demo (no AsyncStorage/localStorage): reload = fresh seed, by design.
- No UI redesign; no changes to navigation or screens besides the auth screen demo entry.
- Legacy `server/` (Express) stays untouched in this iteration.
- Supabase schema/RLS unchanged except modernizing deprecated `auth.role()` storage policies to `TO authenticated` (with matching `WITH CHECK` on update).
- README updated: demo is the default quick start; Supabase setup becomes the optional "real backend mode" section; screenshots re-captured from the demo build when feasible.

## Verification

1. `npm run typecheck` (`tsc --noEmit`, new script) — must pass.
2. `npm run lint` — must pass (or no new errors vs baseline).
3. `npx expo export --platform web` — succeeds with no env vars; the exported bundle contains demo seed strings and runs standalone.
4. Manual click-through on the web build: browse/search/filter events → event details → join/leave → submit report → admin login → moderate (approve) → points/leaderboard change.
5. Audit findings (separate agent) are fixed where confirmed, in both implementations when the bug is in shared semantics.
