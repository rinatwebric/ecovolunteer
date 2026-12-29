import {
  endOfCurrentWeek,
  endOfToday,
  getCurrentMonthKey,
  getCurrentWeekKey,
  startOfToday,
} from "../date-keys";
import { getDb, genId } from "./store";
import { getDemoUserId } from "./session";
import type { EventRow, ParticipationRow, ProfileRow, ReportRow, TaskRow } from "./seed";
import { getCurrentLanguage, tCurrent } from "../i18n";

/**
 * Demo implementation of the same `api` surface as lib/api.supabase.ts.
 * Semantics mirror the Supabase queries (filters, one-report-per-task,
 * moderation points with week/month keys). Read methods scoped to "my"
 * data return null/[] when nobody is logged in, so an anonymous reviewer
 * can browse event details instead of hitting an error.
 */

const requireUserId = (): string => {
  const userId = getDemoUserId();
  if (!userId) throw new Error(tCurrent("error.notAuthorized"));
  return userId;
};

/** Demo rows carry English canonical text plus an optional Russian twin. */
const pickRu = (en: string, ru?: string): string =>
  getCurrentLanguage() === "ru" && ru ? ru : en;

const pickRuNullable = (en: string | null, ru?: string | null): string | null =>
  getCurrentLanguage() === "ru" && ru ? ru : en;

const mapProfileName = (row: ProfileRow): string => pickRu(row.name, row.name_ru);

const mapEventTitle = (row: EventRow): string => pickRu(row.title, row.title_ru);

const PARTICIPATION_REPORT_TITLE_EN = "Participation report";
const PARTICIPATION_REPORT_TITLE_RU = "Отчет об участии";

const isParticipationReport = (row: TaskRow): boolean =>
  row.is_participation_report === true ||
  row.title === PARTICIPATION_REPORT_TITLE_EN ||
  row.title_ru === PARTICIPATION_REPORT_TITLE_RU;

const makeParticipationReportTask = (eventId: string): TaskRow => ({
  id: genId("task"),
  event_id: eventId,
  title: PARTICIPATION_REPORT_TITLE_EN,
  title_ru: PARTICIPATION_REPORT_TITLE_RU,
  description: "Take a photo and briefly describe what was done.",
  description_ru: "Сделайте фото и коротко опишите, что было сделано.",
  points: 10,
  is_participation_report: true,
});

const mapEvent = (row: EventRow) => ({
  id: row.id,
  title: pickRu(row.title, row.title_ru),
  description: pickRu(row.description, row.description_ru),
  category: row.category,
  startAt: row.start_at,
  endAt: row.end_at,
  lat: row.lat,
  lng: row.lng,
  address: pickRuNullable(row.address, row.address_ru),
  imageUrl: row.image_url,
  createdBy: row.created_by,
  createdAt: row.created_at,
});

const mapTask = (row: TaskRow) => ({
  id: row.id,
  eventId: row.event_id,
  title: pickRu(row.title, row.title_ru),
  description: pickRu(row.description, row.description_ru),
  points: row.points,
  isParticipationReport: isParticipationReport(row),
});

const mapParticipation = (row: ParticipationRow) => ({
  id: row.id,
  eventId: row.event_id,
  userId: row.user_id,
  status: row.status,
  createdAt: row.created_at,
});

const findProfile = (id: string): ProfileRow | undefined =>
  getDb().profiles.find((p) => p.id === id);

export const demoApi = {
  getEvents: async (params?: { search?: string; filter?: string }) => {
    const db = getDb();
    const now = new Date();
    let rows = [...db.events];

    if (params?.search) {
      const term = params.search.toLowerCase();
      rows = rows.filter((e) =>
        [e.title, e.title_ru, e.description, e.description_ru]
          .filter(Boolean)
          .some((text) => text!.toLowerCase().includes(term))
      );
    }

    // Interval-overlap filters, mirroring lib/api.supabase.ts.
    if (params?.filter === "today") {
      const from = startOfToday().getTime();
      const to = endOfToday().getTime();
      rows = rows.filter(
        (e) => new Date(e.start_at).getTime() <= to && new Date(e.end_at).getTime() >= from
      );
    } else if (params?.filter === "soon") {
      const to = endOfCurrentWeek().getTime();
      const nowMs = now.getTime();
      rows = rows.filter(
        (e) => new Date(e.start_at).getTime() <= to && new Date(e.end_at).getTime() >= nowMs
      );
    } else if (params?.filter === "past") {
      rows = rows.filter((e) => new Date(e.end_at) < now);
    }

    const nowMs = now.getTime();
    rows.sort((a, b) => {
      if (params?.filter === "past") return b.start_at.localeCompare(a.start_at);
      const aLive = new Date(a.end_at).getTime() >= nowMs ? 0 : 1;
      const bLive = new Date(b.end_at).getTime() >= nowMs ? 0 : 1;
      if (aLive !== bLive) return aLive - bLive;
      return aLive === 0
        ? a.start_at.localeCompare(b.start_at)
        : b.start_at.localeCompare(a.start_at);
    });
    return rows.map(mapEvent);
  },

  getEvent: async (id: string) => {
    const row = getDb().events.find((e) => e.id === id);
    if (!row) throw new Error(tCurrent("event.notFound"));
    return mapEvent(row);
  },

  getEventTasks: async (eventId: string) =>
    getDb()
      .tasks.filter((t) => t.event_id === eventId)
      .map(mapTask),

  getParticipants: async (eventId: string) =>
    getDb()
      .participants.filter((p) => p.event_id === eventId && p.status === "joined")
      .map((row) => {
        const profile = findProfile(row.user_id);
        return { ...mapParticipation(row), name: profile ? mapProfileName(profile) : undefined, avatarUrl: profile?.avatar_url };
      }),

  getMyParticipation: async (eventId: string) => {
    const userId = getDemoUserId();
    if (!userId) return null;
    const row = getDb().participants.find((p) => p.event_id === eventId && p.user_id === userId);
    return row ? mapParticipation(row) : null;
  },

  joinEvent: async (eventId: string) => {
    const userId = requireUserId();
    const db = getDb();
    const existing = db.participants.find((p) => p.event_id === eventId && p.user_id === userId);
    if (existing) {
      existing.status = "joined";
      return mapParticipation(existing);
    }
    const row: ParticipationRow = {
      id: genId("part"),
      event_id: eventId,
      user_id: userId,
      status: "joined",
      created_at: new Date().toISOString(),
    };
    db.participants.push(row);
    return mapParticipation(row);
  },

  leaveEvent: async (eventId: string) => {
    const userId = requireUserId();
    const row = getDb().participants.find((p) => p.event_id === eventId && p.user_id === userId);
    if (!row) throw new Error(tCurrent("error.participationNotFound"));
    row.status = "left";
    return mapParticipation(row);
  },

  submitReport: async (form: {
    eventId: string;
    taskId: string;
    comment?: string;
    geoLat?: number;
    geoLng?: number;
    photoUrls: string[];
  }) => {
    const userId = requireUserId();
    const db = getDb();

    const participation = db.participants.find(
      (p) => p.event_id === form.eventId && p.user_id === userId && p.status === "joined"
    );
    if (!participation) {
      throw new Error(tCurrent("error.joinFirst"));
    }

    const task = db.tasks.find((t) => t.id === form.taskId);
    if (!task) throw new Error(tCurrent("error.taskNotFound"));
    if (task.event_id !== form.eventId) {
      throw new Error(tCurrent("error.taskNotBelong"));
    }

    const existing = db.reports.find((r) => r.user_id === userId && r.task_id === form.taskId);
    if (existing && existing.moderation_status !== "rejected") {
      throw new Error(tCurrent("error.reportAlreadySent"));
    }
    if (existing) {
      // Resubmit after rejection: reset the same row to pending.
      existing.comment = form.comment || "";
      existing.comment_ru = form.comment || "";
      existing.photo_urls = form.photoUrls;
      existing.geo_lat = form.geoLat ?? null;
      existing.geo_lng = form.geoLng ?? null;
      existing.moderation_status = "pending";
      existing.moderation_reason = null;
      existing.points_awarded = null;
      existing.moderated_by = null;
      existing.moderated_at = null;
      existing.created_at = new Date().toISOString();
      return existing;
    }
    const row: ReportRow = {
      id: genId("report"),
      user_id: userId,
      event_id: form.eventId,
      task_id: form.taskId,
      comment: form.comment || "",
      comment_ru: form.comment || "",
      photo_urls: form.photoUrls,
      geo_lat: form.geoLat ?? null,
      geo_lng: form.geoLng ?? null,
      moderation_status: "pending",
      moderation_reason: null,
      points_awarded: null,
      moderated_by: null,
      moderated_at: null,
      created_at: new Date().toISOString(),
    };
    db.reports.push(row);
    return row;
  },

  getMyReportsForEvent: async (eventId: string) => {
    const userId = getDemoUserId();
    if (!userId) return [];
    return getDb()
      .reports.filter((r) => r.user_id === userId && r.event_id === eventId)
      .map((row) => ({
        id: row.id,
        taskId: row.task_id,
        moderationStatus: row.moderation_status,
        moderationReason: pickRuNullable(row.moderation_reason, row.moderation_reason_ru),
        createdAt: row.created_at,
      }));
  },

  getMyReportForTask: async (taskId: string) => {
    const userId = getDemoUserId();
    if (!userId) return null;
    const row = getDb().reports.find((r) => r.user_id === userId && r.task_id === taskId);
    if (!row) return null;
    return {
      id: row.id,
      taskId: row.task_id,
      moderationStatus: row.moderation_status,
      moderationReason: pickRuNullable(row.moderation_reason, row.moderation_reason_ru),
      createdAt: row.created_at,
    };
  },

  getMyReports: async () => {
    const userId = getDemoUserId();
    if (!userId) return [];
    const db = getDb();
    return db.reports
      .filter((r) => r.user_id === userId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((row) => ({
        id: row.id,
        comment: pickRu(row.comment, row.comment_ru),
        photoUrls: row.photo_urls,
        moderationStatus: row.moderation_status,
        moderationReason: pickRuNullable(row.moderation_reason, row.moderation_reason_ru),
        pointsAwarded: row.points_awarded,
        createdAt: row.created_at,
        eventTitle: db.events.find((e) => e.id === row.event_id)
          ? mapEventTitle(db.events.find((e) => e.id === row.event_id)!)
          : undefined,
        taskTitle: db.tasks.find((tk) => tk.id === row.task_id)
          ? pickRu(
              db.tasks.find((tk) => tk.id === row.task_id)!.title,
              db.tasks.find((tk) => tk.id === row.task_id)!.title_ru
            )
          : undefined,
        taskPoints: db.tasks.find((t) => t.id === row.task_id)?.points,
      }));
  },

  getLeaderboard: async (period: string) => {
    const weekKey = getCurrentWeekKey();
    const monthKey = getCurrentMonthKey();
    let profiles = [...getDb().profiles];

    if (period === "week") {
      profiles = profiles.filter((p) => p.week_key === weekKey);
      profiles.sort((a, b) => b.points_week - a.points_week);
    } else if (period === "month") {
      profiles = profiles.filter((p) => p.month_key === monthKey);
      profiles.sort((a, b) => b.points_month - a.points_month);
    } else {
      profiles.sort((a, b) => b.points_total - a.points_total);
    }

    return profiles.map((row) => ({
      id: row.id,
      name: mapProfileName(row),
      avatarUrl: row.avatar_url,
      points:
        period === "week" ? row.points_week : period === "month" ? row.points_month : row.points_total,
    }));
  },

  updateProfile: async (data: { name?: string; city?: string }) => {
    const userId = requireUserId();
    const profile = findProfile(userId);
    if (!profile) throw new Error(tCurrent("error.profileNotFound"));
    if (data.name !== undefined) {
      profile.name = data.name;
      profile.name_ru = data.name;
    }
    if (data.city !== undefined) {
      profile.city = data.city;
      profile.city_ru = data.city;
    }
    return profile;
  },

  uploadAvatar: async (uri: string) => {
    const userId = requireUserId();
    const profile = findProfile(userId);
    if (!profile) throw new Error(tCurrent("error.profileNotFound"));
    profile.avatar_url = uri;
    return profile;
  },

  uploadReportPhotos: async (uris: string[]) => {
    requireUserId();
    // Demo mode has no storage bucket: keep the picked URI as-is.
    return [...uris];
  },

  adminCreateEvent: async (data: any) => {
    const userId = requireUserId();
    const db = getDb();
    const row: EventRow = {
      id: genId("event"),
      title: data.title,
      title_ru: data.title,
      description: data.description,
      description_ru: data.description,
      category: data.category,
      start_at: data.startAt,
      end_at: data.endAt,
      lat: data.lat,
      lng: data.lng,
      address: data.address,
      address_ru: data.address,
      image_url: data.imageUrl ?? null,
      created_by: userId,
      created_at: new Date().toISOString(),
    };
    db.events.push(row);
    db.tasks.push(makeParticipationReportTask(row.id));
    return mapEvent(row);
  },

  adminUpdateEvent: async (id: string, data: any) => {
    const row = getDb().events.find((e) => e.id === id);
    if (!row) throw new Error(tCurrent("event.notFound"));
    row.title = data.title;
    row.title_ru = data.title;
    row.description = data.description;
    row.description_ru = data.description;
    row.category = data.category;
    row.start_at = data.startAt;
    row.end_at = data.endAt;
    row.lat = data.lat;
    row.lng = data.lng;
    row.address = data.address;
    row.address_ru = data.address;
    return mapEvent(row);
  },

  adminDeleteEvent: async (id: string) => {
    const db = getDb();
    db.events = db.events.filter((e) => e.id !== id);
    db.tasks = db.tasks.filter((t) => t.event_id !== id);
    db.participants = db.participants.filter((p) => p.event_id !== id);
    db.reports = db.reports.filter((r) => r.event_id !== id);
    return true;
  },

  adminCreateTask: async (data: any) => {
    const db = getDb();
    const row: TaskRow = {
      id: genId("task"),
      event_id: data.eventId,
      title: data.title,
      title_ru: data.title,
      description: data.description,
      description_ru: data.description,
      points: data.points,
    };
    db.tasks.push(row);

    const hasDefault = db.tasks.some(
      (tk) => tk.event_id === data.eventId && isParticipationReport(tk)
    );
    if (!hasDefault) {
      db.tasks.push(makeParticipationReportTask(data.eventId));
    }
    return mapTask(row);
  },

  adminUpdateTask: async (id: string, data: any) => {
    const row = getDb().tasks.find((t) => t.id === id);
    if (!row) throw new Error(tCurrent("error.taskNotFound"));
    row.title = data.title;
    row.title_ru = data.title;
    row.description = data.description;
    row.description_ru = data.description;
    row.points = data.points;
    return mapTask(row);
  },

  adminDeleteTask: async (id: string) => {
    const db = getDb();
    if (db.reports.some((r) => r.task_id === id)) {
      throw new Error(tCurrent("error.deleteTaskHasReports"));
    }
    db.tasks = db.tasks.filter((t) => t.id !== id);
    return true;
  },

  adminGetReports: async (status?: string) => {
    const db = getDb();
    return db.reports
      .filter((r) => !status || r.moderation_status === status)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((row) => ({
        id: row.id,
        userId: row.user_id,
        eventId: row.event_id,
        taskId: row.task_id,
        comment: pickRu(row.comment, row.comment_ru),
        photoUrls: row.photo_urls,
        geoLat: row.geo_lat,
        geoLng: row.geo_lng,
        moderationStatus: row.moderation_status,
        moderationReason: pickRuNullable(row.moderation_reason, row.moderation_reason_ru),
        pointsAwarded: row.points_awarded,
        createdAt: row.created_at,
        userName: findProfile(row.user_id) ? mapProfileName(findProfile(row.user_id)!) : undefined,
        eventTitle: db.events.find((e) => e.id === row.event_id)
          ? mapEventTitle(db.events.find((e) => e.id === row.event_id)!)
          : undefined,
        eventLat: db.events.find((e) => e.id === row.event_id)?.lat,
        eventLng: db.events.find((e) => e.id === row.event_id)?.lng,
        taskTitle: db.tasks.find((tk) => tk.id === row.task_id)
          ? pickRu(
              db.tasks.find((tk) => tk.id === row.task_id)!.title,
              db.tasks.find((tk) => tk.id === row.task_id)!.title_ru
            )
          : undefined,
        taskPoints: db.tasks.find((t) => t.id === row.task_id)?.points,
      }));
  },

  adminModerateReport: async (id: string, approve: boolean, reason?: string) => {
    const moderatorId = requireUserId();
    const db = getDb();
    const report = db.reports.find((r) => r.id === id);
    if (!report) throw new Error(tCurrent("error.reportNotFound"));
    if (report.user_id === moderatorId) {
      throw new Error(tCurrent("error.cannotModerateOwn"));
    }
    if (
      !approve &&
      report.moderation_status === "approved" &&
      (report.points_awarded ?? 0) > 0
    ) {
      throw new Error(tCurrent("error.cannotRejectApproved"));
    }

    if (!approve) {
      report.moderation_status = "rejected";
      report.moderation_reason = reason || null;
      report.moderation_reason_ru = reason || null;
      report.moderated_by = moderatorId;
      report.moderated_at = new Date().toISOString();
      return report;
    }

    if (report.moderation_status === "approved" && (report.points_awarded ?? 0) > 0) {
      return report;
    }

    const task = db.tasks.find((t) => t.id === report.task_id);
    const pointsToAward = task?.points ?? 0;

    report.moderation_status = "approved";
    report.moderation_reason = null;
    report.points_awarded = pointsToAward;
    report.moderated_by = moderatorId;
    report.moderated_at = new Date().toISOString();

    const profile = findProfile(report.user_id);
    if (profile) {
      const weekKey = getCurrentWeekKey();
      const monthKey = getCurrentMonthKey();
      profile.points_week =
        profile.week_key === weekKey ? profile.points_week + pointsToAward : pointsToAward;
      profile.points_month =
        profile.month_key === monthKey ? profile.points_month + pointsToAward : pointsToAward;
      profile.points_total += pointsToAward;
      profile.week_key = weekKey;
      profile.month_key = monthKey;
    }

    return report;
  },
};
