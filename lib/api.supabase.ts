import { supabase } from "./supabase";
import {
  endOfCurrentWeek,
  endOfToday,
  getCurrentMonthKey,
  getCurrentWeekKey,
  startOfToday,
} from "./date-keys";
import * as FileSystem from "expo-file-system";
import { Platform } from "react-native";
import { decode } from "base64-arraybuffer";
import { tCurrent } from "./i18n";

const requireUserId = async (): Promise<string> => {
  const { data } = await supabase.auth.getUser();
  const userId = data.user?.id;
  if (!userId) throw new Error(tCurrent("error.notAuthorized"));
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

export const supabaseApi = {
  getEvents: async (params?: { search?: string; filter?: string }) => {
    const now = new Date();
    let query = supabase.from("events").select("*");

    // Date filters use interval overlap, so multi-day events that started
    // before the window still show up. Search is applied in JS below:
    // interpolating raw user input into a PostgREST .or() filter broke on
    // %, commas and parentheses.
    if (params?.filter === "today") {
      query = query
        .lte("start_at", endOfToday().toISOString())
        .gte("end_at", startOfToday().toISOString());
    } else if (params?.filter === "soon") {
      query = query
        .lte("start_at", endOfCurrentWeek().toISOString())
        .gte("end_at", now.toISOString());
    } else if (params?.filter === "past") {
      query = query.lt("end_at", now.toISOString());
    }

    const { data, error } = await query.order("start_at", { ascending: true });
    if (error) throw error;

    let rows = data ?? [];
    if (params?.search) {
      const term = params.search.trim().toLowerCase();
      rows = rows.filter(
        (e: any) =>
          e.title.toLowerCase().includes(term) || e.description.toLowerCase().includes(term)
      );
    }

    const nowMs = now.getTime();
    rows = [...rows].sort((a: any, b: any) => {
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

    const { data: participation, error: participationError } = await supabase
      .from("event_participants")
      .select("id")
      .eq("event_id", form.eventId)
      .eq("user_id", userId)
      .eq("status", "joined")
      .maybeSingle();
    if (participationError) throw participationError;
    if (!participation) {
      throw new Error(tCurrent("error.joinFirst"));
    }

    const { data: task, error: taskError } = await supabase
      .from("tasks")
      .select("event_id")
      .eq("id", form.taskId)
      .single();
    if (taskError) throw taskError;
    if (task.event_id !== form.eventId) {
      throw new Error(tCurrent("error.taskNotBelong"));
    }

    const { data: existingRows } = await supabase
      .from("reports")
      .select("id,moderation_status")
      .eq("user_id", userId)
      .eq("task_id", form.taskId)
      .limit(1);
    const existing = existingRows?.[0];
    if (existing && existing.moderation_status !== "rejected") {
      throw new Error(tCurrent("error.reportAlreadySent"));
    }
    if (existing) {
      // Resubmit after rejection: reset the same row to pending.
      const { data, error } = await supabase
        .from("reports")
        .update({
          comment: form.comment || "",
          photo_urls: form.photoUrls,
          geo_lat: form.geoLat ?? null,
          geo_lng: form.geoLng ?? null,
          moderation_status: "pending",
          moderation_reason: null,
          points_awarded: null,
          moderated_by: null,
          moderated_at: null,
        })
        .eq("id", existing.id)
        .select("*")
        .single();
      if (error) throw error;
      return data;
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
        throw new Error(tCurrent("error.reportAlreadySent"));
      }
      throw error;
    }
    return data;
  },

  getMyReportsForEvent: async (eventId: string) => {
    const userId = await requireUserId();
    const { data, error } = await supabase
      .from("reports")
      .select("id,task_id,moderation_status,moderation_reason,created_at")
      .eq("user_id", userId)
      .eq("event_id", eventId);
    if (error) throw error;
    return (data ?? []).map((row: any) => ({
      id: row.id,
      taskId: row.task_id,
      moderationStatus: row.moderation_status,
      moderationReason: row.moderation_reason,
      createdAt: row.created_at,
    }));
  },

  getMyReportForTask: async (taskId: string) => {
    const userId = await requireUserId();
    const { data, error } = await supabase
      .from("reports")
      .select("id,task_id,moderation_status,moderation_reason,created_at")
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
      moderationReason: row.moderation_reason,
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

    // Different periods select different columns, so the builder type
    // changes per branch; the row is mapped to a common shape below.
    let query: any = supabase
      .from("profiles")
      .select("id,name,points_total,avatar_url")
      .order("points_total", { ascending: false });

    if (period === "week") {
      query = supabase
        .from("profiles")
        .select("id,name,points_week,week_key,avatar_url")
        .eq("week_key", weekKey)
        .order("points_week", { ascending: false });
    } else if (period === "month") {
      query = supabase
        .from("profiles")
        .select("id,name,points_month,month_key,avatar_url")
        .eq("month_key", monthKey)
        .order("points_month", { ascending: false });
    }

    const { data, error } = await query;
    if (error) throw error;

    return (data ?? []).map((row: any) => ({
      id: row.id,
      name: row.name,
      avatarUrl: row.avatar_url ?? null,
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

    const { error: taskError } = await supabase.from("tasks").insert({
      event_id: row.id,
      title: tCurrent("task.participationReport.title"),
      description: tCurrent("task.participationReport.description"),
      points: 10,
    });
    if (taskError) {
      throw new Error(
        tCurrent("error.eventCreatedTaskFailed", { detail: taskError.message })
      );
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
    const { data: existingDefault, error: existingDefaultError } = await supabase
      .from("tasks")
      .select("id")
      .eq("event_id", data.eventId)
      .in("title", [tCurrent("task.participationReport.title"), "Participation report"])
      .limit(1);
    if (existingDefaultError) throw existingDefaultError;
    if (!existingDefault || existingDefault.length === 0) {
      const { error: defaultTaskError } = await supabase.from("tasks").insert({
        event_id: data.eventId,
        title: tCurrent("task.participationReport.title"),
        description: tCurrent("task.participationReport.description"),
        points: 10,
      });
      if (defaultTaskError) {
        throw new Error(
          tCurrent("error.taskCreatedTaskFailed", { detail: defaultTaskError.message })
        );
      }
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
    const { data: reports, error: reportsError } = await supabase
      .from("reports")
      .select("id")
      .eq("task_id", id)
      .limit(1);
    if (reportsError) throw reportsError;
    if (reports && reports.length > 0) {
      throw new Error(tCurrent("error.deleteTaskHasReports"));
    }
    const { error } = await supabase.from("tasks").delete().eq("id", id);
    if (error) throw error;
    return true;
  },

  adminGetReports: async (status?: string) => {
    let query = supabase
      .from("reports")
      .select(
        "id,user_id,event_id,task_id,comment,photo_urls,geo_lat,geo_lng,moderation_status,moderation_reason,points_awarded,created_at,profiles!reports_user_id_fkey(name),events(title,lat,lng),tasks(title,points)"
      )
      .order("created_at", { ascending: true });
    if (status) query = query.eq("moderation_status", status);
    const { data, error } = await query;
    if (error) {
      throw new Error(error.message || tCurrent("error.loadReportsFailed"));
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
      eventLat: row.events?.lat,
      eventLng: row.events?.lng,
      taskTitle: row.tasks?.title,
      taskPoints: row.tasks?.points,
    }));
  },

  adminModerateReport: async (id: string, approve: boolean, reason?: string) => {
    await requireUserId();
    // Atomic moderation lives in the moderate_report() RPC
    // (supabase/schema.sql): it locks the report row, blocks
    // self-moderation, awards points exactly once and increments
    // profile counters atomically. The previous client-side sequence
    // (read report -> update report -> read-modify-write profile) could
    // double-award on concurrent approvals and lose points on failure.
    const { data, error } = await supabase.rpc("moderate_report", {
      p_report_id: id,
      p_approve: approve,
      p_reason: reason ?? null,
    });
    if (error) throw error;
    return data;
  },
};
