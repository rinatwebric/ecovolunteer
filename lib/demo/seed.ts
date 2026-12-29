import { getCurrentMonthKey, getCurrentWeekKey } from "../date-keys";

/**
 * Internal row shapes mirror the Postgres tables in supabase/schema.sql,
 * so the demo api mappers produce exactly the same shapes as the
 * Supabase api implementation. All dates are relative to "today" at app
 * start: fixed calendar dates would silently empty the today/soon/past
 * event filters within weeks.
 */

export interface ProfileRow {
  id: string;
  username: string;
  name: string;
  city: string | null;
  avatar_url: string | null;
  points_total: number;
  points_week: number;
  points_month: number;
  week_key: string;
  month_key: string;
  is_admin: boolean;
  created_at: string;
}

export interface EventRow {
  id: string;
  title: string;
  description: string;
  category: string;
  start_at: string;
  end_at: string;
  lat: number;
  lng: number;
  address: string | null;
  image_url: string | null;
  created_by: string;
  created_at: string;
}

export interface TaskRow {
  id: string;
  event_id: string;
  title: string;
  description: string;
  points: number;
}

export interface ParticipationRow {
  id: string;
  event_id: string;
  user_id: string;
  status: string;
  created_at: string;
}

export interface ReportRow {
  id: string;
  user_id: string;
  event_id: string;
  task_id: string;
  comment: string;
  photo_urls: string[];
  geo_lat: number | null;
  geo_lng: number | null;
  moderation_status: string;
  moderation_reason: string | null;
  points_awarded: number | null;
  moderated_by: string | null;
  moderated_at: string | null;
  created_at: string;
}

export interface DemoDb {
  profiles: ProfileRow[];
  events: EventRow[];
  tasks: TaskRow[];
  participants: ParticipationRow[];
  reports: ReportRow[];
}

export const DEMO_VOLUNTEER_ID = "demo-volunteer";
export const DEMO_ADMIN_ID = "demo-admin";

const iso = (daysFromToday: number, hour = 10, minute = 0): string => {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};

const profile = (
  partial: Partial<ProfileRow> & Pick<ProfileRow, "id" | "username" | "name">
): ProfileRow => ({
  city: "Казань",
  avatar_url: null,
  points_total: 0,
  points_week: 0,
  points_month: 0,
  week_key: getCurrentWeekKey(),
  month_key: getCurrentMonthKey(),
  is_admin: false,
  created_at: iso(-60, 12),
  ...partial,
});

const makeTasks = (eventId: string, list: Array<[string, string, number]>): TaskRow[] =>
  list.map(([title, description, points], i) => ({
    id: `${eventId}-task-${i + 1}`,
    event_id: eventId,
    title,
    description,
    points,
  }));

export function createSeedData(): DemoDb {
  const profiles: ProfileRow[] = [
    profile({
      id: DEMO_VOLUNTEER_ID,
      username: "demo@ecovolunteer.app",
      name: "Демо-волонтёр",
      points_total: 120,
      points_week: 30,
      points_month: 80,
    }),
    profile({
      id: DEMO_ADMIN_ID,
      username: "admin@ecovolunteer.app",
      name: "Администратор EcoVolunteer",
      points_total: 10,
      points_week: 10,
      points_month: 10,
      is_admin: true,
    }),
    profile({ id: "vol-1", username: "anna@ecovolunteer.app", name: "Анна Соколова", points_total: 320, points_week: 45, points_month: 120 }),
    profile({ id: "vol-2", username: "dmitry@ecovolunteer.app", name: "Дмитрий Орлов", points_total: 285, points_week: 60, points_month: 110 }),
    profile({ id: "vol-3", username: "maria@ecovolunteer.app", name: "Мария Ковалёва", points_total: 240, points_week: 20, points_month: 95 }),
    profile({ id: "vol-4", username: "ilyas@ecovolunteer.app", name: "Ильяс Галеев", points_total: 210, points_week: 35, points_month: 90 }),
    profile({ id: "vol-5", username: "olga@ecovolunteer.app", name: "Ольга Петрова", points_total: 175, points_week: 15, points_month: 70 }),
    profile({ id: "vol-6", username: "sergey@ecovolunteer.app", name: "Сергей Волков", points_total: 140, points_week: 25, points_month: 60 }),
    profile({ id: "vol-7", username: "timur@ecovolunteer.app", name: "Тимур Сафин", points_total: 95, points_week: 40, points_month: 55 }),
    profile({ id: "vol-8", username: "elena@ecovolunteer.app", name: "Елена Смирнова", points_total: 60, points_week: 5, points_month: 30 }),
  ];

  const events: EventRow[] = [
    {
      id: "event-1",
      title: "Уборка парка Горького",
      description: "Сегодня убираем центральный парк: собираем мусор у аллей и у сцены, сортируем пластик на месте. Перчатки и мешки выдаём на входе.",
      category: "cleanup",
      start_at: iso(0, 10),
      end_at: iso(0, 13),
      lat: 55.7955,
      lng: 49.1185,
      address: "Парк Горького, у главного входа",
      image_url: null,
      created_by: DEMO_ADMIN_ID,
      created_at: iso(-9, 12),
    },
    {
      id: "event-2",
      title: "Посадка деревьев на набережной Казанки",
      description: "Высаживаем молодые липы вдоль набережной. Нужны лопаты пригодятся не всем: есть резерв инструмента, а новичкам покажем технику посадки.",
      category: "planting",
      start_at: iso(1, 11),
      end_at: iso(1, 14),
      lat: 55.8102,
      lng: 49.1087,
      address: "Набережная р. Казанки, у моста Миллениум",
      image_url: null,
      created_by: DEMO_ADMIN_ID,
      created_at: iso(-8, 12),
    },
    {
      id: "event-3",
      title: "Пляжный субботник на Волге",
      description: "Чистим берег Волги у пляжа Локомотив: стекло, пластик и крупногабаритный мусор. После уборки — общий чай у костра (без открытого огня в лесу).",
      category: "water",
      start_at: iso(3, 9),
      end_at: iso(3, 13),
      lat: 55.7648,
      lng: 49.0732,
      address: "Пляж «Локомотив», спуск к воде",
      image_url: null,
      created_by: DEMO_ADMIN_ID,
      created_at: iso(-7, 12),
    },
    {
      id: "event-4",
      title: "Раздельный сбор во дворе на Баумана",
      description: "Помогаем жителям сортировать отходы: пластик, стекло, бумага и металл. Рассказываем, куда что сдавать в нашем районе.",
      category: "recycling",
      start_at: iso(6, 12),
      end_at: iso(6, 15),
      lat: 55.7887,
      lng: 49.1221,
      address: "ул. Баумана, двор у дома 14",
      image_url: null,
      created_by: DEMO_ADMIN_ID,
      created_at: iso(-6, 12),
    },
    {
      id: "event-5",
      title: "Плоггинг вдоль озера Кабан",
      description: "Бежим с остановками и собираем мусор по маршруту вокруг Нижнего Кабана. Темп спокойный, дистанция около 3 км, можно присоединиться на любой точке.",
      category: "cleanup",
      start_at: iso(9, 8, 30),
      end_at: iso(9, 10, 30),
      lat: 55.7757,
      lng: 49.1198,
      address: "Набережная оз. Кабан, у театра Камала",
      image_url: null,
      created_by: DEMO_ADMIN_ID,
      created_at: iso(-5, 12),
    },
    {
      id: "event-6",
      title: "Субботник в парке Победы",
      description: "Прошедший субботник: убрали аллеи, покрасили скамейки и вывезли три мешка пластика. Спасибо всем участникам!",
      category: "cleanup",
      start_at: iso(-2, 10),
      end_at: iso(-2, 14),
      lat: 55.8193,
      lng: 49.0941,
      address: "Парк Победы, центральная аллея",
      image_url: null,
      created_by: DEMO_ADMIN_ID,
      created_at: iso(-12, 12),
    },
    {
      id: "event-7",
      title: "Сбор вторсырья в центре города",
      description: "Прошлая акция по раздельному сбору: принимали макулатуру, пластик и батарейки. К акции подключились жители трёх кварталов.",
      category: "recycling",
      start_at: iso(-5, 11),
      end_at: iso(-5, 16),
      lat: 55.7896,
      lng: 49.1193,
      address: "Площадь Свободы, у фонтана",
      image_url: null,
      created_by: DEMO_ADMIN_ID,
      created_at: iso(-15, 12),
    },
  ];

  const tasks: TaskRow[] = [
    ...makeTasks("event-1", [
      ["Собрать мусор у главной аллеи", "Полный мешок мусора с центральной аллеи и фото результата.", 20],
      ["Отсортировать пластик", "Отдельный мешок только с пластиковыми бутылками, фото на точке сортировки.", 15],
      ["Отчет об участии", "Сделайте фото и коротко опишите, что было сделано.", 10],
    ]),
    ...makeTasks("event-2", [
      ["Посадить саженец липы", "Посадить дерево по инструкции бригадира и полить саженец.", 30],
      ["Подготовить лунки", "Выкопать лунки под саженцы вдоль аллеи.", 20],
    ]),
    ...makeTasks("event-3", [
      ["Очистить песчаную полосу", "Собрать мусор на пляжной полосе длиной около 50 метров.", 25],
      ["Собрать стекло", "Осторожно собрать стекло в отдельный плотный пакет.", 20],
      ["Отчет об участии", "Сделайте фото и коротко опишите, что было сделано.", 10],
    ]),
    ...makeTasks("event-4", [
      ["Принять макулатуру", "Помочь жителям сдать бумагу и помочь с сортировкой.", 15],
      ["Сортировка пластика по маркировке", "Разложить пластик по типам маркировки на точке сбора.", 15],
    ]),
    ...makeTasks("event-5", [
      ["Пробежать маршрут с уборкой", "Полный круг вокруг озера с остановками для сбора мусора.", 25],
    ]),
    ...makeTasks("event-6", [
      ["Убрать центральную аллею", "Собрать мусор и листья вдоль аллеи.", 20],
      ["Отчет об участии", "Сделайте фото и коротко опишите, что было сделано.", 10],
    ]),
    ...makeTasks("event-7", [
      ["Принять батарейки", "Собрать и упаковать батарейки в специальный контейнер.", 15],
      ["Отчет об участии", "Сделайте фото и коротко опишите, что было сделано.", 10],
    ]),
  ];

  const joined = (eventId: string, userId: string, status = "joined"): ParticipationRow => ({
    id: `part-${eventId}-${userId}`,
    event_id: eventId,
    user_id: userId,
    status,
    created_at: iso(-1, 18),
  });

  const participants: ParticipationRow[] = [
    joined("event-1", "vol-1"),
    joined("event-1", "vol-7"),
    joined("event-1", "vol-8", "left"),
    joined("event-2", "vol-2"),
    joined("event-2", "vol-4"),
    joined("event-3", DEMO_VOLUNTEER_ID),
    joined("event-3", "vol-3"),
    joined("event-3", "vol-5"),
    joined("event-4", "vol-6"),
    joined("event-5", "vol-1"),
    joined("event-5", "vol-7"),
    joined("event-6", DEMO_VOLUNTEER_ID),
    joined("event-6", "vol-2"),
    joined("event-6", "vol-3"),
    joined("event-6", "vol-5"),
    joined("event-7", "vol-1"),
    joined("event-7", "vol-5"),
  ];

  const report = (partial: Partial<ReportRow> & Pick<ReportRow, "id" | "user_id" | "event_id" | "task_id">): ReportRow => ({
    comment: "",
    photo_urls: [],
    geo_lat: null,
    geo_lng: null,
    moderation_status: "pending",
    moderation_reason: null,
    points_awarded: null,
    moderated_by: null,
    moderated_at: null,
    created_at: iso(-1, 19),
    ...partial,
  });

  const reports: ReportRow[] = [
    report({
      id: "report-1",
      user_id: DEMO_VOLUNTEER_ID,
      event_id: "event-6",
      task_id: "event-6-task-2",
      comment: "Убрали аллею от входа до фонтана, три мешка пластика и один пакет стекла.",
      geo_lat: 55.819,
      geo_lng: 49.094,
      moderation_status: "approved",
      points_awarded: 10,
      moderated_by: DEMO_ADMIN_ID,
      moderated_at: iso(-1, 20),
      created_at: iso(-2, 16),
    }),
    report({
      id: "report-2",
      user_id: "vol-2",
      event_id: "event-6",
      task_id: "event-6-task-1",
      comment: "Аллея чистая, листья собраны у скамеек.",
      geo_lat: 55.8195,
      geo_lng: 49.0938,
      created_at: iso(-2, 17),
    }),
    report({
      id: "report-3",
      user_id: "vol-5",
      event_id: "event-7",
      task_id: "event-7-task-1",
      comment: "Приняли около 4 кг батареек от жителей дома на Баумана.",
      geo_lat: 55.789,
      geo_lng: 49.12,
      created_at: iso(-5, 15),
    }),
    report({
      id: "report-4",
      user_id: "vol-3",
      event_id: "event-6",
      task_id: "event-6-task-1",
      comment: "Готово, убрали всё у входа.",
      moderation_status: "rejected",
      moderation_reason: "Фото не соответствует заданию: нужна аллея после уборки, а не вход после дождя.",
      moderated_by: DEMO_ADMIN_ID,
      moderated_at: iso(-1, 21),
      created_at: iso(-2, 18),
    }),
    report({
      id: "report-5",
      user_id: "vol-1",
      event_id: "event-7",
      task_id: "event-7-task-2",
      comment: "Отчёт об участии: помогли с приёмом вторсырья на площади Свободы.",
      moderation_status: "approved",
      points_awarded: 10,
      moderated_by: DEMO_ADMIN_ID,
      moderated_at: iso(-4, 20),
      created_at: iso(-5, 17),
    }),
  ];

  return { profiles, events, tasks, participants, reports };
}
