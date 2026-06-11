# Краткое описание приложения для курсовой

## 1. На каком языке написано приложение

Приложение написано в основном на `TypeScript`.

Это видно по файлам:
- `app/_layout.tsx`
- `app/(tabs)/index.tsx`
- `lib/api.ts`
- `server/index.ts`
- `server/routes.ts`
- `shared/schema.ts`

Также в проекте используется:
- `SQL` для схемы базы данных: `supabase/schema.sql`
- `JSON` для конфигурации: `package.json`, `app.json`, `eas.json`

## 2. Какие технологии использованы

Основной стек проекта:
- фронтенд: `React Native + Expo + Expo Router`
- клиентская логика данных: `React Query`
- база данных и авторизация: `Supabase`
- серверная часть: `Node.js + Express`
- работа с PostgreSQL: `Drizzle ORM`

## 3. Где находится фронтенд

Фронтенд расположен в папке `app/`.

Основные файлы фронтенда:
- `app/_layout.tsx` - корневой layout и навигация
- `app/(tabs)/index.tsx` - экран списка событий
- `app/(tabs)/map.tsx` - экран карты
- `app/(tabs)/profile.tsx` - экран профиля
- `app/event/[id].tsx` - страница события
- `app/report/[eventId]/[taskId].tsx` - форма отправки отчета
- `app/admin/*.tsx` - экраны администратора

Пример кода фронтенда:

```tsx
import { QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import React from "react";

function RootLayoutNav() {
  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="auth" options={{ headerShown: false }} />
      <Stack.Screen name="admin" options={{ headerShown: false }} />
    </Stack>
  );
}
```

Этот код показывает, что пользовательский интерфейс построен на React Native, а переходы между экранами реализованы через Expo Router.

Еще один пример фронтенда:

```tsx
const { data: events, isLoading } = useQuery({
  queryKey: ["events", search, activeFilter],
  queryFn: () =>
    api.getEvents({
      search: search || undefined,
      filter: activeFilter === "all" ? undefined : activeFilter,
    }),
});
```

Здесь экран получает список событий и отображает их в интерфейсе.

## 4. Где находится бэкенд

В этом проекте есть два уровня серверной части:

### Вариант 1. Основной рабочий бэкенд

Основная логика хранения данных сейчас построена через `Supabase`.

Файлы:
- `lib/supabase.ts` - подключение к Supabase
- `lib/api.ts` - запросы к таблицам, загрузка файлов, работа с отчетами и событиями
- `supabase/schema.sql` - SQL-схема базы данных

Пример подключения к базе:

```ts
import { createClient } from "@supabase/supabase-js";

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});
```

Пример клиентского запроса к данным:

```ts
getEvents: async (params?: { search?: string; filter?: string }) => {
  let query = supabase.from("events").select("*");

  if (params?.search) {
    query = query.or(`title.ilike.%${params.search}%,description.ilike.%${params.search}%`);
  }

  const { data, error } = await query.order("start_at", { ascending: true });
  if (error) throw error;
  return data ?? [];
}
```

### Вариант 2. Дополнительный сервер в репозитории

В проекте также есть папка `server/`, где реализован сервер на `Express`.

Файлы:
- `server/index.ts` - запуск сервера
- `server/routes.ts` - API-маршруты
- `server/storage.ts` - работа с базой данных
- `server/db.ts` - подключение PostgreSQL
- `shared/schema.ts` - схема таблиц Drizzle ORM

Пример серверного API:

```ts
app.get("/api/events", async (req: Request, res: Response) => {
  const { search, filter } = req.query;
  const eventList = await getEvents({
    search: search as string,
    filter: filter as string,
  });
  res.json(eventList);
});
```

Это уже полноценный бэкенд на Node.js и Express.

## 5. Где находится база данных

Описание структуры базы данных находится в файле `supabase/schema.sql`.

Пример SQL-кода:

```sql
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  category text not null,
  start_at timestamptz not null,
  end_at timestamptz not null
);
```

Также в проекте есть схема таблиц на TypeScript через Drizzle ORM:

```ts
export const events = pgTable("events", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(),
  startAt: timestamp("start_at", { withTimezone: true }).notNull(),
  endAt: timestamp("end_at", { withTimezone: true }).notNull(),
});
```

## 6. Как правильно описать архитектуру на защите

Можно сказать так:

> Приложение EcoHelp написано на языке TypeScript. Пользовательская часть реализована на React Native с использованием Expo и Expo Router. Для хранения данных, авторизации и загрузки файлов используется Supabase. В репозитории также присутствует серверная часть на Node.js и Express с использованием Drizzle ORM и PostgreSQL. Основные экраны приложения находятся в папке `app/`, серверная логика - в папке `server/`, а структура базы данных описана в `supabase/schema.sql`.

## 7. Короткий ответ для защиты

Если преподаватель спросит очень коротко, можно ответить так:

1. Язык разработки: `TypeScript`.
2. Фронтенд: `React Native + Expo`, папка `app/`.
3. Бэкенд: `Supabase`, а также есть отдельный `Express`-сервер в папке `server/`.
4. База данных: `PostgreSQL / Supabase`, схема в `supabase/schema.sql`.
