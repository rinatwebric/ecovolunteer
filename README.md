# EcoVolunteer — Eco Volunteer Platform

Cross-platform mobile & web app for organizing environmental volunteer events, tracking participation, and motivating volunteers with points and leaderboards.

**Stack:** Expo · React Native · TypeScript · Supabase · React Query · Leaflet

> Pet project / portfolio piece. Full product flow: auth, events, map, photo reports with geolocation, admin moderation, and gamification. Supabase is used as BaaS for auth, Postgres, storage, and Row Level Security.

## Quick start (demo mode — default)

No backend configuration needed. The app runs on seeded in-memory demo data
(events relative to today, volunteers, reports, leaderboard) — this is the
mode the deployed portfolio build uses, so it never depends on a live
Supabase project.

```bash
npm install
npm start
```

On the login screen use **"Sign in as demo volunteer"** or **"Sign in as admin"**
to see the volunteer and admin flows immediately. Demo data resets on reload.
The demo dataset is US-based (Austin, TX). The UI ships in **English and
Russian** with **light / dark / system** themes — switch them with the
globe/theme buttons in screen headers (on desktop web they live in the
sidebar); the choice is saved on the device and demo content follows the
language. The web build is responsive: phone layout on small screens, a
wider tablet frame, and a desktop sidebar shell with multi-column grids
from 1024px — one codebase, no separate desktop app.

```bash
npm test        # demo data-layer smoke checks
npm run typecheck
npm run lint
```

To run against a real Supabase backend instead, see
[Real backend mode (Supabase)](#настройка) below.

Architecture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · Technical handover: [docs/TECHNICAL.md](docs/TECHNICAL.md)

## Screenshots

<p align="center">
  <img src="docs/screenshots/01-events.png" width="260" alt="Events list"/>
  <img src="docs/screenshots/02-event-details.png" width="260" alt="Event details"/>
</p>
<p align="center"><sub>Events · Event details</sub></p>

<p align="center">
  <img src="docs/screenshots/03-map.png" width="260" alt="Map"/>
  <img src="docs/screenshots/04-profile.png" width="260" alt="Profile"/>
</p>
<p align="center"><sub>Map with geolocation · Profile & achievements</sub></p>

<p align="center">
  <img src="docs/screenshots/05-admin-reports.png" width="260" alt="Report moderation"/>
  <img src="docs/screenshots/06-admin-panel.png" width="260" alt="Admin panel"/>
</p>
<p align="center"><sub>Report moderation · Admin panel</sub></p>

<p align="center">
  <img src="docs/screenshots/07-desktop-events.png" width="720" alt="Desktop web events grid"/>
</p>
<p align="center"><sub>Desktop web — sidebar shell · events grid</sub></p>

<p align="center">
  <img src="docs/screenshots/08-desktop-map.png" width="720" alt="Desktop web map"/>
</p>
<p align="center"><sub>Desktop web — map with event list panel</sub></p>

---

## EcoVolunteer — RU

Мобильное и web-приложение для эковолонтёров: поиск событий, участие, отчёты с фото и геометкой, модерация админом, баллы и лидерборд.

## Portfolio snapshot

| Area | Implementation |
|------|----------------|
| Frontend | Expo 54, React Native, TypeScript, Expo Router |
| State | React Query (server cache) + React Context (auth) |
| Backend | Supabase Auth, Postgres, Storage, RLS (optional mode) |
| Data modes | Demo in-memory seed (default) ⇄ Supabase via `EXPO_PUBLIC_DATA_MODE` |
| Languages & themes | English / Russian UI · light / dark / system header toggles |
| Responsive web | Phone <768px · tablet frame · desktop sidebar shell ≥1024px (one codebase) |
| Maps | Leaflet (web) + WebView/OSM (mobile) |
| Build | EAS Build (Android APK) |

## Что реализовано

- Два режима данных: демо (по умолчанию, всё локально в приложении) и настоящий Supabase.
- Интерфейс на английском и русском, светлая/тёмная/системная тема (Профиль → Настройки).
- Регистрация и вход (Supabase Auth в бэкенд-режиме; демо-аккаунты волонтёра и админа в демо-режиме).
- Профиль: имя, город, аватар, очки (total / week / month).
- Роли: пользователь и админ (`profiles.is_admin`).
- Каталог событий: поиск, фильтры (`all`, `today`, `soon`, `past`).
- Детали события: дата, место, участники, задания, join/leave.
- Карта событий с геолокацией пользователя.
- Отчёты: фото (до 3), комментарий, координаты; антиспам — один отчёт на задание.
- Модерация отчётов: approve / reject с начислением баллов.
- Лидерборд за неделю, месяц и всё время.
- Админ-панель: CRUD событий и заданий, выбор точки на карте, очередь отчётов.
- MVP достижений в профиле.
- RLS-политики Supabase для защиты данных.

## Архитектура проекта

- `app/` — экраны (Expo Router): tabs, auth, event, report, admin.
- `lib/` — единый API-слой: `api.ts` выбирает реализацию по `data-mode.ts` (`demo/api.ts` — демо на локальных данных, `api.supabase.ts` — настоящий Supabase), auth context, React Query config.
- `components/` — ErrorBoundary, keyboard-aware scroll, fallbacks.
- `constants/` — цветовая тема.
- `supabase/` — SQL-схема, RLS, storage buckets.
- `server/` — legacy Express backend (reference, не используется в основном флоу).

## Основные сущности БД

- `profiles` — пользователи, очки, роль админа
- `events` — эко-события с координатами
- `tasks` — задания внутри события
- `event_participants` — участие в событиях
- `reports` — отчёты с фото и статусом модерации

Storage buckets: `avatars`, `reports`

## Технологии

- Expo / React Native / Expo Router
- TypeScript
- Supabase (Auth, Postgres, Storage)
- TanStack React Query
- Expo Location, Image Picker, File System
- Leaflet + react-leaflet (web)
- EAS Build

## Требования

- Node.js 18+
- npm
- Supabase проект (URL + anon key) — только для настоящего бэкенд-режима; демо-режим работает без него

## Настройка

### Демо-режим (по умолчанию)

Ничего настраивать не нужно: `npm install && npm start`, на экране входа —
кнопки «Войти как демо-волонтёр» / «Войти как админ» (подсказка с паролями
там же). Все данные генерируются в приложении относительно сегодняшнего
дня и сбрасываются при перезагрузке.

### Настоящий бэкенд-режим (Supabase)

1. Создайте `.env` на основе `.env.example` и укажите режим `supabase`:

```env
EXPO_PUBLIC_DATA_MODE=supabase
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

2. В Supabase SQL Editor целиком выполните `supabase/schema.sql` (таблицы, RLS,
   триггеры защиты баллов и создания профиля, RPC атомарной модерации
   `moderate_report`, unique-индекс отчётов). Файл идемпотентен: политики
   пересоздаются через `drop policy if exists`.

3. Включите Email signup в Supabase Auth.

4. Перезапустите Expo после изменения `.env`.

## Запуск

```bash
npm start
```

В терминале Expo:
- `w` — web
- `a` — Android
- `i` — iOS (macOS)

### Web напрямую

```bash
npx expo start --web
```

### Сборка APK (EAS)

```bash
eas build -p android --profile preview
```

### Линт, типы и тесты демо-слоя

```bash
npm run lint
npm run typecheck
npm test
```

## Назначение админа

```sql
update public.profiles
set is_admin = true
where id = 'your-user-uuid';
```

## Полезные примечания

- Запускайте команды из корня репозитория (где `package.json`).
- `Bucket not found` — создайте buckets `avatars` и `reports` в Supabase Storage.
- `row-level security policy` — проверьте RLS в `supabase/schema.sql`.
- Уникальный индекс против дублей отчётов `reports_user_task_unique` уже включён в `supabase/schema.sql` (если в существующей БД есть дубли отчётов, их нужно удалить вручную перед применением).

## License

MIT — см. [LICENSE](LICENSE).
