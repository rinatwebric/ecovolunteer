import { getCurrentMonthKey, getCurrentWeekKey } from "../date-keys";

/**
 * Internal row shapes mirror the Postgres tables in supabase/schema.sql,
 * so the demo api mappers produce exactly the same shapes as the
 * Supabase api implementation. All dates are relative to "today" at app
 * start: fixed calendar dates would silently empty the today/soon/past
 * event filters within weeks.
 *
 * The dataset is US-based (Austin, TX). Canonical text fields are
 * English; the optional `*_ru` fields carry the Russian version of the
 * same content so demo data follows the UI language switch.
 */

export interface ProfileRow {
  id: string;
  username: string;
  name: string;
  name_ru?: string;
  city: string | null;
  city_ru?: string | null;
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
  title_ru?: string;
  description: string;
  description_ru?: string;
  category: string;
  start_at: string;
  end_at: string;
  lat: number;
  lng: number;
  address: string | null;
  address_ru?: string | null;
  image_url: string | null;
  created_by: string;
  created_at: string;
}

export interface TaskRow {
  id: string;
  event_id: string;
  title: string;
  title_ru?: string;
  description: string;
  description_ru?: string;
  points: number;
  is_participation_report?: boolean;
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
  comment_ru?: string;
  photo_urls: string[];
  geo_lat: number | null;
  geo_lng: number | null;
  moderation_status: string;
  moderation_reason: string | null;
  moderation_reason_ru?: string | null;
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
  city: "Austin",
  city_ru: "Остин",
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

interface SeedTask {
  title: string;
  titleRu: string;
  description: string;
  descriptionRu: string;
  points: number;
  isParticipationReport?: boolean;
}

const makeTasks = (eventId: string, list: SeedTask[]): TaskRow[] =>
  list.map((task, i) => ({
    id: `${eventId}-task-${i + 1}`,
    event_id: eventId,
    title: task.title,
    title_ru: task.titleRu,
    description: task.description,
    description_ru: task.descriptionRu,
    points: task.points,
    is_participation_report: task.isParticipationReport ?? false,
  }));

const participationReportTask = (points = 10): SeedTask => ({
  title: "Participation report",
  titleRu: "Отчет об участии",
  description: "Take a photo and briefly describe what was done.",
  descriptionRu: "Сделайте фото и коротко опишите, что было сделано.",
  points,
  isParticipationReport: true,
});

export function createSeedData(): DemoDb {
  const profiles: ProfileRow[] = [
    profile({
      id: DEMO_VOLUNTEER_ID,
      username: "demo@ecovolunteer.app",
      name: "Demo Volunteer",
      name_ru: "Демо-волонтёр",
      points_total: 120,
      points_week: 30,
      points_month: 80,
    }),
    profile({
      id: DEMO_ADMIN_ID,
      username: "admin@ecovolunteer.app",
      name: "EcoVolunteer Admin",
      name_ru: "Администратор EcoVolunteer",
      points_total: 10,
      points_week: 10,
      points_month: 10,
      is_admin: true,
    }),
    profile({ id: "vol-1", username: "emma@ecovolunteer.app", name: "Emma Johnson", points_total: 320, points_week: 45, points_month: 120 }),
    profile({ id: "vol-2", username: "liam@ecovolunteer.app", name: "Liam Carter", points_total: 285, points_week: 60, points_month: 110 }),
    profile({ id: "vol-3", username: "sofia@ecovolunteer.app", name: "Sofia Martinez", points_total: 240, points_week: 20, points_month: 95 }),
    profile({ id: "vol-4", username: "noah@ecovolunteer.app", name: "Noah Williams", points_total: 210, points_week: 35, points_month: 90 }),
    profile({ id: "vol-5", username: "ava@ecovolunteer.app", name: "Ava Brown", points_total: 175, points_week: 15, points_month: 70 }),
    profile({ id: "vol-6", username: "ethan@ecovolunteer.app", name: "Ethan Davis", points_total: 140, points_week: 25, points_month: 60 }),
    profile({ id: "vol-7", username: "mia@ecovolunteer.app", name: "Mia Wilson", points_total: 95, points_week: 40, points_month: 55 }),
    profile({ id: "vol-8", username: "lucas@ecovolunteer.app", name: "Lucas Anderson", points_total: 60, points_week: 5, points_month: 30 }),
  ];

  const events: EventRow[] = [
    {
      id: "event-1",
      title: "Zilker Park Cleanup",
      title_ru: "Уборка парка Зилкер",
      description: "We're cleaning up Austin's central park today: collecting litter along the trails and around the stage, sorting plastic on site. Gloves and bags are provided at the entrance.",
      description_ru: "Сегодня убираем центральный парк Остина: собираем мусор вдоль троп и у сцены, сортируем пластик на месте. Перчатки и мешки выдаём на входе.",
      category: "cleanup",
      start_at: iso(0, 10),
      end_at: iso(0, 13),
      lat: 30.2672,
      lng: -97.7734,
      address: "Zilker Park, main entrance",
      address_ru: "Парк Зилкер, главный вход",
      image_url: null,
      created_by: DEMO_ADMIN_ID,
      created_at: iso(-9, 12),
    },
    {
      id: "event-2",
      title: "Tree Planting on the Lady Bird Lake Trail",
      title_ru: "Посадка деревьев у озера Леди-Берд",
      description: "We're planting young oaks and redbuds along the trail. Not everyone needs a shovel: there's spare equipment, and newcomers get a quick how-to from the crew lead.",
      description_ru: "Высаживаем молодые дубы и багрянник вдоль тропы у озера. Есть запасной инструмент, а новичкам бригадир покажет технику посадки.",
      category: "planting",
      start_at: iso(1, 11),
      end_at: iso(1, 14),
      lat: 30.255,
      lng: -97.7499,
      address: "Lady Bird Lake Boardwalk, near the pedestrian bridge",
      address_ru: "Набережная озера Леди-Берд, у пешеходного моста",
      image_url: null,
      created_by: DEMO_ADMIN_ID,
      created_at: iso(-8, 12),
    },
    {
      id: "event-3",
      title: "Barton Creek Waterway Cleanup",
      title_ru: "Уборка берега ручья Бартон-Крик",
      description: "We're clearing the Barton Creek banks: glass, plastic, and bulky litter. Afterwards there's tea and snacks at the trailhead.",
      description_ru: "Чистим берега Бартон-Крик: стекло, пластик и крупногабаритный мусор. После уборки — чай и закуски у начала тропы.",
      category: "water",
      start_at: iso(3, 9),
      end_at: iso(3, 13),
      lat: 30.2247,
      lng: -97.801,
      address: "Barton Creek Greenbelt, Spyglass entrance",
      address_ru: "Зелёный пояс Бартон-Крик, вход Спайгласс",
      image_url: null,
      created_by: DEMO_ADMIN_ID,
      created_at: iso(-7, 12),
    },
    {
      id: "event-4",
      title: "Neighborhood Recycling Day in Hyde Park",
      title_ru: "День раздельного сбора в районе Хайд-Парк",
      description: "We're helping neighbors sort their recycling: plastic, glass, paper, and metal. We'll show everyone where each material goes in our area.",
      description_ru: "Помогаем жителям сортировать отходы: пластик, стекло, бумагу и металл. Рассказываем, куда что сдавать в нашем районе.",
      category: "recycling",
      start_at: iso(6, 12),
      end_at: iso(6, 15),
      lat: 30.3078,
      lng: -97.7345,
      address: "Hyde Park, Quarry Park pavilion",
      address_ru: "Парк Хайд-Парк, павильон",
      image_url: null,
      created_by: DEMO_ADMIN_ID,
      created_at: iso(-6, 12),
    },
    {
      id: "event-5",
      title: "Plogging Around Mueller Lake",
      title_ru: "Плоггинг у озера Мюллер",
      description: "We jog-walk the loop around the lake and pick up litter along the way. Easy pace, about 3 km, and you can join at any point on the loop.",
      description_ru: "Бежим с остановками и собираем мусор по маршруту вокруг озера. Темп спокойный, дистанция около 3 км, можно присоединиться на любой точке маршрута.",
      category: "cleanup",
      start_at: iso(9, 8, 30),
      end_at: iso(9, 10, 30),
      lat: 30.3049,
      lng: -97.7059,
      address: "Mueller Lake Park, main lawn",
      address_ru: "Озеро Мюллер, центральный газон",
      image_url: null,
      created_by: DEMO_ADMIN_ID,
      created_at: iso(-5, 12),
    },
    {
      id: "event-6",
      title: "Pease Park Cleanup",
      title_ru: "Уборка парка Пис",
      description: "Last weekend's cleanup: we cleared the paths, repainted the benches, and hauled out three bags of plastic. Thanks to everyone who came out!",
      description_ru: "Прошедший субботник: убрали аллеи, покрасили скамейки и вывезли три мешка пластика. Спасибо всем участникам!",
      category: "cleanup",
      start_at: iso(-2, 10),
      end_at: iso(-2, 14),
      lat: 30.2849,
      lng: -97.7529,
      address: "Pease Park, central path",
      address_ru: "Парк Пис, центральная аллея",
      image_url: null,
      created_by: DEMO_ADMIN_ID,
      created_at: iso(-12, 12),
    },
    {
      id: "event-7",
      title: "Downtown Recycling Drive",
      title_ru: "Сбор вторсырья в центре города",
      description: "Our last recycling drive: we collected paper, plastic, and used batteries. Neighbors from three downtown blocks took part.",
      description_ru: "Прошлая акция по раздельному сбору: принимали макулатуру, пластик и батарейки. К акции подключились жители трёх кварталов.",
      category: "recycling",
      start_at: iso(-5, 11),
      end_at: iso(-5, 16),
      lat: 30.2729,
      lng: -97.7481,
      address: "Republic Square, farmers market area",
      address_ru: "Площадь Республики, у фермерского рынка",
      image_url: null,
      created_by: DEMO_ADMIN_ID,
      created_at: iso(-15, 12),
    },
  ];

  const tasks: TaskRow[] = [
    ...makeTasks("event-1", [
      { title: "Collect litter on the main trail", titleRu: "Собрать мусор у главной аллеи", description: "Fill a bag of litter from the central trail and snap a photo of the result.", descriptionRu: "Полный мешок мусора с центральной аллеи и фото результата.", points: 20 },
      { title: "Sort the plastic", titleRu: "Отсортировать пластик", description: "A separate bag of plastic bottles only, with a photo at the sorting station.", descriptionRu: "Отдельный мешок только с пластиковыми бутылками, фото на точке сортировки.", points: 15 },
      participationReportTask(),
    ]),
    ...makeTasks("event-2", [
      { title: "Plant a young oak", titleRu: "Посадить саженец дуба", description: "Plant a tree following the crew lead's instructions and water the sapling.", descriptionRu: "Посадить дерево по инструкции бригадира и полить саженец.", points: 30 },
      { title: "Dig the planting holes", titleRu: "Подготовить лунки", description: "Dig holes for the saplings along the trail.", descriptionRu: "Выкопать лунки под саженцы вдоль аллеи.", points: 20 },
    ]),
    ...makeTasks("event-3", [
      { title: "Clear the creek bank", titleRu: "Очистить берег ручья", description: "Collect litter along about 50 meters of creek bank.", descriptionRu: "Собрать мусор на берегу ручья длиной около 50 метров.", points: 25 },
      { title: "Collect the glass", titleRu: "Собрать стекло", description: "Carefully collect glass into a separate heavy-duty bag.", descriptionRu: "Осторожно собрать стекло в отдельный плотный пакет.", points: 20 },
      participationReportTask(),
    ]),
    ...makeTasks("event-4", [
      { title: "Accept paper recycling", titleRu: "Принять макулатуру", description: "Help neighbors drop off paper and sort it.", descriptionRu: "Помочь жителям сдать бумагу и помочь с сортировкой.", points: 15 },
      { title: "Sort plastic by resin code", titleRu: "Сортировка пластика по маркировке", description: "Sort plastic by resin code at the collection point.", descriptionRu: "Разложить пластик по типам маркировки на точке сбора.", points: 15 },
    ]),
    ...makeTasks("event-5", [
      { title: "Run the loop and pick up litter", titleRu: "Пробежать маршрут с уборкой", description: "A full loop around the lake with stops to collect litter.", descriptionRu: "Полный круг вокруг озера с остановками для сбора мусора.", points: 25 },
    ]),
    ...makeTasks("event-6", [
      { title: "Clean the central path", titleRu: "Убрать центральную аллею", description: "Collect litter and leaves along the central path.", descriptionRu: "Собрать мусор и листья вдоль аллеи.", points: 20 },
      participationReportTask(),
    ]),
    ...makeTasks("event-7", [
      { title: "Accept used batteries", titleRu: "Принять батарейки", description: "Collect and pack batteries into a special container.", descriptionRu: "Собрать и упаковать батарейки в специальный контейнер.", points: 15 },
      participationReportTask(),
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
      comment: "We cleared the path from the entrance to the fountain: three bags of plastic and one bag of glass.",
      comment_ru: "Убрали аллею от входа до фонтана, три мешка пластика и один пакет стекла.",
      geo_lat: 30.2849,
      geo_lng: -97.7529,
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
      comment: "The path is clean, leaves gathered by the benches.",
      comment_ru: "Аллея чистая, листья собраны у скамеек.",
      geo_lat: 30.2852,
      geo_lng: -97.7531,
      created_at: iso(-2, 17),
    }),
    report({
      id: "report-3",
      user_id: "vol-5",
      event_id: "event-7",
      task_id: "event-7-task-1",
      comment: "We collected about 4 kg of used batteries from Hyde Park neighbors.",
      comment_ru: "Приняли около 4 кг батареек от жителей района Хайд-Парк.",
      geo_lat: 30.2729,
      geo_lng: -97.7481,
      created_at: iso(-5, 15),
    }),
    report({
      id: "report-4",
      user_id: "vol-3",
      event_id: "event-6",
      task_id: "event-6-task-1",
      comment: "Done, we cleaned everything by the entrance.",
      comment_ru: "Готово, убрали всё у входа.",
      moderation_status: "rejected",
      moderation_reason: "The photo doesn't match the task: we need the path after cleanup, not the entrance after rain.",
      moderation_reason_ru: "Фото не соответствует заданию: нужна аллея после уборки, а не вход после дождя.",
      moderated_by: DEMO_ADMIN_ID,
      moderated_at: iso(-1, 21),
      created_at: iso(-2, 18),
    }),
    report({
      id: "report-5",
      user_id: "vol-1",
      event_id: "event-7",
      task_id: "event-7-task-2",
      comment: "Participation report: helped collect recycling at Republic Square.",
      comment_ru: "Отчёт об участии: помогли с приёмом вторсырья на площади Республики.",
      moderation_status: "approved",
      points_awarded: 10,
      moderated_by: DEMO_ADMIN_ID,
      moderated_at: iso(-4, 20),
      created_at: iso(-5, 17),
    }),
  ];

  return { profiles, events, tasks, participants, reports };
}
