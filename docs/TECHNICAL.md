# Technical handover

Internal developer/AI handover document. For portfolio overview see [README](../README.md).

## Key files (read order)

1. `app/_layout.tsx` — root providers and navigation
2. `lib/auth-context.tsx` — session and profile
3. `lib/supabase.ts` — client init
4. `lib/api.ts` — all Supabase operations
5. `app/(tabs)/index.tsx` — events list
6. `app/event/[id].tsx` — event details + join
7. `app/report/[eventId]/[taskId].tsx` — report submission
8. `app/admin/*.tsx` — admin screens
9. `supabase/schema.sql` — DB + RLS

## Business rules

1. Only authenticated users can join events and submit reports.
2. Cannot join events that have already ended.
3. One report per user per task (`user_id + task_id`).
4. Report statuses: `pending` → `approved` | `rejected`.
5. Points only on first approval (no double-award).

## Supabase setup checklist

1. Run `supabase/schema.sql` in SQL Editor.
2. Enable Email signup in Auth.
3. Ensure storage buckets `avatars` and `reports` exist.
4. Verify storage policies allow insert/select for authenticated users.
5. Optional anti-duplicate index:

```sql
create unique index if not exists reports_user_task_unique
on public.reports (user_id, task_id);
```

## Admin assignment

```sql
update public.profiles
set is_admin = true
where id = 'your-user-uuid';
```

## Known tech debt

1. Legacy `server/*` (Express + Drizzle) — not used by mobile app.
2. Some source files may have encoding artifacts in Russian strings.
3. Race on double report submit — mitigate with DB unique index above.

## Changelog (recent cycle)

- Full Russian UI/UX.
- Supabase Auth + Profiles + Storage integration.
- Map with user geolocation.
- Admin: events, tasks, report moderation.
- Past-event join blocking.
- Date/time validation in event form.
- Map-based location picker for admins.
- Duplicate report prevention in UI.
- Report/points list refresh on focus.
