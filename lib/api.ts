import { supabase } from "./supabase";
import * as FileSystem from "expo-file-system";
import { Platform } from "react-native";
import { decode } from "base64-arraybuffer";

const getCurrentWeekKey = (): string => {
  const now = new Date();
  const jan1 = new Date(now.getFullYear(), 0, 1);
  const days = Math.floor((now.getTime() - jan1.getTime()) / 86400000);
  const week = Math.ceil((days + jan1.getDay() + 1) / 7);
  return `${now.getFullYear()}-W${String(week).padStart(2, "0")}`;
};

const getCurrentMonthKey = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};

const requireUserId = async (): Promise<string> => {
  const { data } = await supabase.auth.getUser();
  const userId = data.user?.id;
  if (!userId) throw new Error("Пользователь не авторизован");
  return userId;
};

const mapEvent = (row: any) => ({
  id: row.id,
  title: row.title,
  description: row.description,
  category: row.category,
  startAt: row.start_at,
  endAt: row.end_at,
  lat: row.lat,
  lng: row.lng,
  address: row.address,
  imageUrl: row.image_url,
  createdBy: row.created_by,
  createdAt: row.created_at,
});

const mapTask = (row: any) => ({
  id: row.id,
  eventId: row.event_id,
  title: row.title,
  description: row.description,
  points: row.points,
});

const mapParticipation = (row: any) => ({
  id: row.id,
  eventId: row.event_id,
  userId: row.user_id,
  status: row.status,
  createdAt: row.created_at,
});

const getContentType = (uri: string) => {
  const lower = uri.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".heic") || lower.endsWith(".heif")) return "image/heic";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  return "image/jpeg";
};

const normalizeUploadUri = async (uri: string) => {
  if (!uri.startsWith("content://")) return uri;
  const ext = uri.toLowerCase().includes(".png") ? ".png" : ".jpg";
  const target = `${FileSystem.cacheDirectory}upload-${Date.now()}${ext}`;
  await FileSystem.copyAsync({ from: uri, to: target });
  return target;
};

const uploadFile = async (bucket: string, path: string, uri: string) => {
  const fileUri = await normalizeUploadUri(uri);
  const contentType = getContentType(fileUri);

  if (Platform.OS === "web") {
    const res = await fetch(fileUri);
    const blob = await res.blob();
    const { error } = await supabase.storage.from(bucket).upload(path, blob, {
      upsert: true,
      contentType: blob.type || contentType,
    });
    if (error) throw error;
    const publicData = supabase.storage.from(bucket).getPublicUrl(path);
    return publicData.data.publicUrl;
  }

  const base64 = await FileSystem.readAsStringAsync(fileUri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const buffer = decode(base64);
  const { error } = await supabase.storage.from(bucket).upload(path, buffer, {
    upsert: true,
    contentType,
  });
  if (error) throw error;

  const publicData = supabase.storage.from(bucket).getPublicUrl(path);
  return publicData.data.publicUrl;
};

export const api = {
  getEvents: async (params?: { search?: string; filter?: string }) => {
    const now = new Date();
    let query = supabase.from("events").select("*");

    if (params?.search) {
      query = query.or(`title.ilike.%${params.search}%,description.ilike.%${params.search}%`);
    }

    if (params?.filter === "today") {
      const todayStart = new Date(now);
      todayStart.setHours(0, 0, 0, 0);
      const todayEnd = new Date(now);
      todayEnd.setHours(23, 59, 59, 999);
      query = query.gte("start_at", todayStart.toISOString()).lte("start_at", todayEnd.toISOString());
    } else if (params?.filter === "soon") {
      const weekLater = new Date(now.getTime() + 7 * 86400000);
      query = query.gte("start_at", now.toISOString()).lte("start_at", weekLater.toISOString());
    } else if (params?.filter === "past") {
      query = query.lte("end_at", now.toISOString());
    }

    const { data, error } = await query.order("start_at", { ascending: params?.filter === "past" ? false : true });
    if (error) throw error;
    return (data ?? []).map(mapEvent);
  },

  getEvent: async (id: string) => {
    const { data, error } = await supabase.from("events").select("*").eq("id", id).single();
    if (error) throw error;
    return mapEvent(data);
  },

  getEventTasks: async (eventId: string) => {
    const { data, error } = await supabase.from("tasks").select("*").eq("event_id", eventId);
    if (error) throw error;
    return (data ?? []).map(mapTask);
  },

  getParticipants: async (eventId: string) => {
    const { data, error } = await supabase
      .from("event_participants")
      .select("id,event_id,user_id,status,created_at,profiles(name,avatar_url)")
      .eq("event_id", eventId)
      .eq("status", "joined");
    if (error) throw error;
    return (data ?? []).map((row: any) => ({
      ...mapParticipation(row),
      name: row.profiles?.name,
      avatarUrl: row.profiles?.avatar_url,
    }));
  },

  getMyParticipation: async (eventId: string) => {
    const userId = await requireUserId();
    const { data, error } = await supabase
      .from("event_participants")
      .select("*")
      .eq("event_id", eventId)
      .eq("user_id", userId)
      .single();
    if (error && error.code !== "PGRST116") throw error;
    return data ? mapParticipation(data) : null;
  },

  joinEvent: async (eventId: string) => {
    const userId = await requireUserId();
    const { data, error } = await supabase
      .from("event_participants")
      .upsert({ event_id: eventId, user_id: userId, status: "joined" }, { onConflict: "event_id,user_id" })
      .select("*")
      .single();
    if (error) throw error;
    return mapParticipation(data);
  },

  leaveEvent: async (eventId: string) => {
    const userId = await requireUserId();
    const { data, error } = await supabase
      .from("event_participants")
      .update({ status: "left" })
      .eq("event_id", eventId)
      .eq("user_id", userId)
      .select("*")
      .single();
    if (error) throw error;
    return mapParticipation(data);
  },

  submitReport: async (form: {
    eventId: string;
    taskId: string;
    comment?: string;
    geoLat?: number;
    geoLng?: number;
    photoUrls: string[];
  }) => {
    const userId = await requireUserId();
    const { data: existing } = await supabase
      .from("reports")
      .select("id")
      .eq("user_id", userId)
      .eq("task_id", form.taskId)
      .limit(1);
    if (existing && existing.length > 0) {
      throw new Error("Отчет по этому заданию уже отправлен");
    }
    const { data, error } = await supabase
      .from("reports")
      .insert({
        user_id: userId,
        event_id: form.eventId,
        task_id: form.taskId,
        comment: form.comment || "",
        photo_urls: form.photoUrls,
        geo_lat: form.geoLat ?? null,
        geo_lng: form.geoLng ?? null,
        moderation_status: "pending",
      })
      .select("*")
      .single();
    if (error) {
      if ((error as any)?.code === "23505") {
        throw new Error("Отчет по этому заданию уже отправлен");
      }
      throw error;
    }
    return data;
  },

  getMyReportsForEvent: async (eventId: string) => {
    const userId = await requireUserId();
    const { data, error } = await supabase
      .from("reports")
      .select("id,task_id,moderation_status,created_at")
      .eq("user_id", userId)
      .eq("event_id", eventId);
    if (error) throw error;
    return (data ?? []).map((row: any) => ({
      id: row.id,
      taskId: row.task_id,
      moderationStatus: row.moderation_status,
      createdAt: row.created_at,
    }));
  },

  getMyReportForTask: async (taskId: string) => {
    const userId = await requireUserId();
    const { data, error } = await supabase
      .from("reports")
      .select("id,task_id,moderation_status,created_at")
      .eq("user_id", userId)
      .eq("task_id", taskId)
      .limit(1);
    if (error) throw error;
    const row = data?.[0];
    if (!row) return null;
    return {
      id: row.id,
      taskId: row.task_id,
      moderationStatus: row.moderation_status,
      createdAt: row.created_at,
    };
  },

  getMyReports: async () => {
    const userId = await requireUserId();
    const { data, error } = await supabase
      .from("reports")
      .select(
        "id,comment,photo_urls,moderation_status,moderation_reason,points_awarded,created_at,events(title),tasks(title,points)"
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((row: any) => ({
      id: row.id,
      comment: row.comment,
      photoUrls: row.photo_urls,
      moderationStatus: row.moderation_status,
      moderationReason: row.moderation_reason,
      pointsAwarded: row.points_awarded,
      createdAt: row.created_at,
      eventTitle: row.events?.title,
      taskTitle: row.tasks?.title,
      taskPoints: row.tasks?.points,
    }));
  },

  getLeaderboard: async (period: string) => {
    const weekKey = getCurrentWeekKey();
    const monthKey = getCurrentMonthKey();

    let query = supabase
      .from("profiles")
      .select("id,name,points_total")
      .order("points_total", { ascending: false });

    if (period === "week") {
      query = supabase
        .from("profiles")
        .select("id,name,points_week,week_key")
        .eq("week_key", weekKey)
        .order("points_week", { ascending: false });
    } else if (period === "month") {
      query = supabase
        .from("profiles")
        .select("id,name,points_month,month_key")
        .eq("month_key", monthKey)
        .order("points_month", { ascending: false });
    }

    const { data, error } = await query;
    if (error) throw error;

    return (data ?? []).map((row: any) => ({
      id: row.id,
      name: row.name,
      points:
        period === "week"
          ? row.points_week
          : period === "month"
          ? row.points_month
          : row.points_total,
    }));
  },

  updateProfile: async (data: { name?: string; city?: string }) => {
    const userId = await requireUserId();
    const { data: updated, error } = await supabase
      .from("profiles")
      .update({ name: data.name, city: data.city })
      .eq("id", userId)
      .select("*")
      .single();
    if (error) throw error;
    return updated;
  },

  uploadAvatar: async (uri: string) => {
    const userId = await requireUserId();
    const path = `${userId}/avatar-${Date.now()}.jpg`;
    const url = await uploadFile("avatars", path, uri);
    const { data, error } = await supabase
      .from("profiles")
      .update({ avatar_url: url })
      .eq("id", userId)
      .select("*")
      .single();
    if (error) throw error;
    return data;
  },

  uploadReportPhotos: async (uris: string[]) => {
    const userId = await requireUserId();
    const urls: string[] = [];
    for (const uri of uris) {
      const path = `${userId}/report-${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`;
      const url = await uploadFile("reports", path, uri);
      urls.push(url);
    }
    return urls;
  },

  adminCreateEvent: async (data: any) => {
    const { data: row, error } = await supabase
      .from("events")
      .insert({
        title: data.title,
        description: data.description,
        category: data.category,
        start_at: data.startAt,
        end_at: data.endAt,
        lat: data.lat,
        lng: data.lng,
        address: data.address,
        image_url: data.imageUrl ?? null,
        created_by: await requireUserId(),
      })
      .select("*")
      .single();
    if (error) throw error;

    try {
      await supabase.from("tasks").insert({
        event_id: row.id,
        title: "Отчет об участии",
        description: "Сделайте фото и коротко опишите, что было сделано.",
        points: 10,
      });
    } catch {
      // ignore task creation errors
    }

    return mapEvent(row);
  },

  adminUpdateEvent: async (id: string, data: any) => {
    const { data: row, error } = await supabase
      .from("events")
      .update({
        title: data.title,
        description: data.description,
        category: data.category,
        start_at: data.startAt,
        end_at: data.endAt,
        lat: data.lat,
        lng: data.lng,
        address: data.address,
      })
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw error;
    return mapEvent(row);
  },

  adminDeleteEvent: async (id: string) => {
    const { error } = await supabase.from("events").delete().eq("id", id);
    if (error) throw error;
    return true;
  },

  adminCreateTask: async (data: any) => {
    const { data: row, error } = await supabase
      .from("tasks")
      .insert({ event_id: data.eventId, title: data.title, description: data.description, points: data.points })
      .select("*")
      .single();
    if (error) throw error;

    // Ensure a default participation report task exists for the event
    try {
      const { data: existingDefault } = await supabase
        .from("tasks")
        .select("id")
        .eq("event_id", data.eventId)
        .eq("title", "Отчет об участии")
        .limit(1);
      if (!existingDefault || existingDefault.length === 0) {
        await supabase.from("tasks").insert({
          event_id: data.eventId,
          title: "Отчет об участии",
          description: "Сделайте фото и коротко опишите, что было сделано.",
          points: 10,
        });
      }
    } catch {
      // ignore default task creation errors
    }

    return mapTask(row);
  },

  adminUpdateTask: async (id: string, data: any) => {
    const { data: row, error } = await supabase
      .from("tasks")
      .update({ title: data.title, description: data.description, points: data.points })
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw error;
    return mapTask(row);
  },

  adminDeleteTask: async (id: string) => {
    const { error } = await supabase.from("tasks").delete().eq("id", id);
    if (error) throw error;
    return true;
  },

  adminGetReports: async (status?: string) => {
    let query = supabase
      .from("reports")
      .select(
        "id,user_id,event_id,task_id,comment,photo_urls,geo_lat,geo_lng,moderation_status,moderation_reason,points_awarded,created_at,profiles!reports_user_id_fkey(name),events(title),tasks(title,points)"
      )
      .order("created_at", { ascending: true });
    if (status) query = query.eq("moderation_status", status);
    const { data, error } = await query;
    if (error) {
      throw new Error(error.message || "Не удалось загрузить отчеты");
    }
    return (data ?? []).map((row: any) => ({
      id: row.id,
      userId: row.user_id,
      eventId: row.event_id,
      taskId: row.task_id,
      comment: row.comment,
      photoUrls: row.photo_urls,
      geoLat: row.geo_lat,
      geoLng: row.geo_lng,
      moderationStatus: row.moderation_status,
      moderationReason: row.moderation_reason,
      pointsAwarded: row.points_awarded,
      createdAt: row.created_at,
      userName: row.profiles?.name,
      eventTitle: row.events?.title,
      taskTitle: row.tasks?.title,
      taskPoints: row.tasks?.points,
    }));
  },

  adminModerateReport: async (id: string, approve: boolean, reason?: string) => {
    const moderatorId = await requireUserId();
    const { data: report, error: reportError } = await supabase
      .from("reports")
      .select("id,user_id,task_id,moderation_status,points_awarded")
      .eq("id", id)
      .single();
    if (reportError) throw reportError;
    if (!report) throw new Error("Отчет не найден");

    if (!approve) {
      const { data, error } = await supabase
        .from("reports")
        .update({
          moderation_status: "rejected",
          moderation_reason: reason || null,
          moderated_by: moderatorId,
          moderated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .select("*")
        .single();
      if (error) throw error;
      return data;
    }

    if (report.moderation_status === "approved" && (report.points_awarded ?? 0) > 0) {
      const { data, error } = await supabase.from("reports").select("*").eq("id", id).single();
      if (error) throw error;
      return data;
    }

    const { data: task, error: taskError } = await supabase
      .from("tasks")
      .select("points")
      .eq("id", report.task_id)
      .single();
    if (taskError) throw taskError;

    const pointsToAward = task?.points ?? 0;
    const { data: updatedReport, error: updateError } = await supabase
      .from("reports")
      .update({
        moderation_status: "approved",
        moderation_reason: null,
        points_awarded: pointsToAward,
        moderated_by: moderatorId,
        moderated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("*")
      .single();
    if (updateError) throw updateError;

    const weekKey = getCurrentWeekKey();
    const monthKey = getCurrentMonthKey();

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("points_total,points_week,points_month,week_key,month_key")
      .eq("id", report.user_id)
      .single();
    if (profileError) throw profileError;

    const newWeekPoints = profile.week_key === weekKey ? (profile.points_week ?? 0) + pointsToAward : pointsToAward;
    const newMonthPoints = profile.month_key === monthKey ? (profile.points_month ?? 0) + pointsToAward : pointsToAward;

    const { error: profileUpdateError } = await supabase
      .from("profiles")
      .update({
        points_total: (profile.points_total ?? 0) + pointsToAward,
        points_week: newWeekPoints,
        points_month: newMonthPoints,
        week_key: weekKey,
        month_key: monthKey,
      })
      .eq("id", report.user_id);
    if (profileUpdateError) {
      throw new Error(
        `Не удалось начислить баллы: ${profileUpdateError.message || profileUpdateError}`
      );
    }

    return updatedReport;
  },
};
