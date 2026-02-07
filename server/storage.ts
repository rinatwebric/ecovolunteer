import { db } from "./db";
import {
  users,
  events,
  tasks,
  eventParticipants,
  reports,
  type User,
  type Event,
  type Task,
  type EventParticipant,
  type Report,
} from "@shared/schema";
import { eq, desc, and, gte, lte, ilike, or, sql, asc } from "drizzle-orm";
import bcrypt from "bcryptjs";

function getCurrentWeekKey(): string {
  const now = new Date();
  const jan1 = new Date(now.getFullYear(), 0, 1);
  const days = Math.floor((now.getTime() - jan1.getTime()) / 86400000);
  const week = Math.ceil((days + jan1.getDay() + 1) / 7);
  return `${now.getFullYear()}-W${String(week).padStart(2, "0")}`;
}

function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export async function createUser(data: {
  username: string;
  password: string;
  name: string;
  city?: string;
}): Promise<User> {
  const hashed = await bcrypt.hash(data.password, 10);
  const [user] = await db
    .insert(users)
    .values({
      username: data.username,
      password: hashed,
      name: data.name,
      city: data.city || null,
      weekKey: getCurrentWeekKey(),
      monthKey: getCurrentMonthKey(),
    })
    .returning();
  return user;
}

export async function validateUser(
  username: string,
  password: string
): Promise<User | null> {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.username, username))
    .limit(1);
  if (!user) return null;
  const valid = await bcrypt.compare(password, user.password);
  return valid ? user : null;
}

export async function getUserById(id: string): Promise<User | null> {
  const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return user || null;
}

export async function updateUserProfile(
  id: string,
  data: { name?: string; city?: string; avatarUrl?: string }
): Promise<User | null> {
  const [user] = await db
    .update(users)
    .set(data)
    .where(eq(users.id, id))
    .returning();
  return user || null;
}

export async function getEvents(filters?: {
  search?: string;
  filter?: string;
  userLat?: number;
  userLng?: number;
}): Promise<Event[]> {
  const now = new Date();
  let query = db.select().from(events);

  const conditions: any[] = [];

  if (filters?.search) {
    conditions.push(
      or(
        ilike(events.title, `%${filters.search}%`),
        ilike(events.description, `%${filters.search}%`)
      )
    );
  }

  if (filters?.filter === "today") {
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(now);
    todayEnd.setHours(23, 59, 59, 999);
    conditions.push(gte(events.startAt, todayStart));
    conditions.push(lte(events.startAt, todayEnd));
  } else if (filters?.filter === "soon") {
    const weekLater = new Date(now.getTime() + 7 * 86400000);
    conditions.push(gte(events.startAt, now));
    conditions.push(lte(events.startAt, weekLater));
  }

  if (conditions.length > 0) {
    return db
      .select()
      .from(events)
      .where(and(...conditions))
      .orderBy(asc(events.startAt));
  }

  return db.select().from(events).orderBy(asc(events.startAt));
}

export async function getEventById(id: string): Promise<Event | null> {
  const [event] = await db.select().from(events).where(eq(events.id, id)).limit(1);
  return event || null;
}

export async function createEvent(
  data: Omit<Event, "id" | "createdAt">
): Promise<Event> {
  const [event] = await db.insert(events).values(data).returning();
  return event;
}

export async function updateEvent(
  id: string,
  data: Partial<Omit<Event, "id" | "createdAt" | "createdBy">>
): Promise<Event | null> {
  const [event] = await db
    .update(events)
    .set(data)
    .where(eq(events.id, id))
    .returning();
  return event || null;
}

export async function deleteEvent(id: string): Promise<boolean> {
  const result = await db.delete(events).where(eq(events.id, id));
  return true;
}

export async function getTasksByEvent(eventId: string): Promise<Task[]> {
  return db.select().from(tasks).where(eq(tasks.eventId, eventId));
}

export async function createTask(
  data: Omit<Task, "id">
): Promise<Task> {
  const [task] = await db.insert(tasks).values(data).returning();
  return task;
}

export async function updateTask(
  id: string,
  data: Partial<Omit<Task, "id">>
): Promise<Task | null> {
  const [task] = await db
    .update(tasks)
    .set(data)
    .where(eq(tasks.id, id))
    .returning();
  return task || null;
}

export async function deleteTask(id: string): Promise<boolean> {
  await db.delete(tasks).where(eq(tasks.id, id));
  return true;
}

export async function joinEvent(
  eventId: string,
  userId: string
): Promise<EventParticipant> {
  const existing = await db
    .select()
    .from(eventParticipants)
    .where(
      and(
        eq(eventParticipants.eventId, eventId),
        eq(eventParticipants.userId, userId)
      )
    )
    .limit(1);

  if (existing.length > 0) {
    if (existing[0].status === "cancelled") {
      const [updated] = await db
        .update(eventParticipants)
        .set({ status: "joined" })
        .where(eq(eventParticipants.id, existing[0].id))
        .returning();
      return updated;
    }
    return existing[0];
  }

  const [participant] = await db
    .insert(eventParticipants)
    .values({ eventId, userId, status: "joined" })
    .returning();
  return participant;
}

export async function leaveEvent(
  eventId: string,
  userId: string
): Promise<boolean> {
  await db
    .update(eventParticipants)
    .set({ status: "cancelled" })
    .where(
      and(
        eq(eventParticipants.eventId, eventId),
        eq(eventParticipants.userId, userId)
      )
    );
  return true;
}

export async function getParticipants(eventId: string) {
  return db
    .select({
      id: eventParticipants.id,
      userId: eventParticipants.userId,
      status: eventParticipants.status,
      userName: users.name,
    })
    .from(eventParticipants)
    .innerJoin(users, eq(eventParticipants.userId, users.id))
    .where(
      and(
        eq(eventParticipants.eventId, eventId),
        eq(eventParticipants.status, "joined")
      )
    );
}

export async function getUserParticipation(
  eventId: string,
  userId: string
): Promise<EventParticipant | null> {
  const [p] = await db
    .select()
    .from(eventParticipants)
    .where(
      and(
        eq(eventParticipants.eventId, eventId),
        eq(eventParticipants.userId, userId)
      )
    )
    .limit(1);
  return p || null;
}

export async function createReport(data: {
  userId: string;
  eventId: string;
  taskId: string;
  comment: string;
  photoUrls: string[];
  geoLat?: number;
  geoLng?: number;
}): Promise<Report> {
  const [report] = await db
    .insert(reports)
    .values({
      ...data,
      moderationStatus: "pending",
    })
    .returning();
  return report;
}

export async function getReportsByUser(userId: string): Promise<any[]> {
  return db
    .select({
      id: reports.id,
      comment: reports.comment,
      photoUrls: reports.photoUrls,
      moderationStatus: reports.moderationStatus,
      moderationReason: reports.moderationReason,
      pointsAwarded: reports.pointsAwarded,
      createdAt: reports.createdAt,
      eventTitle: events.title,
      taskTitle: tasks.title,
    })
    .from(reports)
    .innerJoin(events, eq(reports.eventId, events.id))
    .innerJoin(tasks, eq(reports.taskId, tasks.id))
    .where(eq(reports.userId, userId))
    .orderBy(desc(reports.createdAt));
}

export async function getReportsByEvent(eventId: string): Promise<Report[]> {
  return db
    .select()
    .from(reports)
    .where(eq(reports.eventId, eventId))
    .orderBy(desc(reports.createdAt));
}

export async function getPendingReports(): Promise<any[]> {
  return db
    .select({
      id: reports.id,
      userId: reports.userId,
      eventId: reports.eventId,
      taskId: reports.taskId,
      comment: reports.comment,
      photoUrls: reports.photoUrls,
      geoLat: reports.geoLat,
      geoLng: reports.geoLng,
      moderationStatus: reports.moderationStatus,
      createdAt: reports.createdAt,
      userName: users.name,
      eventTitle: events.title,
      taskTitle: tasks.title,
      taskPoints: tasks.points,
    })
    .from(reports)
    .innerJoin(users, eq(reports.userId, users.id))
    .innerJoin(events, eq(reports.eventId, events.id))
    .innerJoin(tasks, eq(reports.taskId, tasks.id))
    .where(eq(reports.moderationStatus, "pending"))
    .orderBy(asc(reports.createdAt));
}

export async function getAllReportsAdmin(): Promise<any[]> {
  return db
    .select({
      id: reports.id,
      userId: reports.userId,
      eventId: reports.eventId,
      taskId: reports.taskId,
      comment: reports.comment,
      photoUrls: reports.photoUrls,
      geoLat: reports.geoLat,
      geoLng: reports.geoLng,
      moderationStatus: reports.moderationStatus,
      moderationReason: reports.moderationReason,
      pointsAwarded: reports.pointsAwarded,
      createdAt: reports.createdAt,
      userName: users.name,
      eventTitle: events.title,
      taskTitle: tasks.title,
      taskPoints: tasks.points,
    })
    .from(reports)
    .innerJoin(users, eq(reports.userId, users.id))
    .innerJoin(events, eq(reports.eventId, events.id))
    .innerJoin(tasks, eq(reports.taskId, tasks.id))
    .orderBy(desc(reports.createdAt));
}

export async function moderateReport(
  reportId: string,
  moderatorId: string,
  approve: boolean,
  reason?: string
): Promise<Report | null> {
  const [report] = await db
    .select()
    .from(reports)
    .where(eq(reports.id, reportId))
    .limit(1);

  if (!report) return null;

  if (approve && report.moderationStatus === "approved") return report;

  const [task] = await db
    .select()
    .from(tasks)
    .where(eq(tasks.id, report.taskId))
    .limit(1);

  if (!task) return null;

  const status = approve ? "approved" : "rejected";
  const pointsToAward = approve ? task.points : 0;

  const [updated] = await db
    .update(reports)
    .set({
      moderationStatus: status,
      moderationReason: reason || null,
      pointsAwarded: pointsToAward,
      moderatedBy: moderatorId,
      moderatedAt: new Date(),
    })
    .where(eq(reports.id, reportId))
    .returning();

  if (approve) {
    const weekKey = getCurrentWeekKey();
    const monthKey = getCurrentMonthKey();

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, report.userId))
      .limit(1);

    if (user) {
      const newWeekPoints =
        user.weekKey === weekKey ? user.pointsWeek + pointsToAward : pointsToAward;
      const newMonthPoints =
        user.monthKey === monthKey
          ? user.pointsMonth + pointsToAward
          : pointsToAward;

      await db
        .update(users)
        .set({
          pointsTotal: user.pointsTotal + pointsToAward,
          pointsWeek: newWeekPoints,
          weekKey: weekKey,
          pointsMonth: newMonthPoints,
          monthKey: monthKey,
        })
        .where(eq(users.id, report.userId));
    }
  }

  return updated;
}

export async function getLeaderboard(
  period: "week" | "month" | "all"
): Promise<any[]> {
  const weekKey = getCurrentWeekKey();
  const monthKey = getCurrentMonthKey();

  if (period === "week") {
    return db
      .select({
        id: users.id,
        name: users.name,
        avatarUrl: users.avatarUrl,
        points: users.pointsWeek,
      })
      .from(users)
      .where(eq(users.weekKey, weekKey))
      .orderBy(desc(users.pointsWeek))
      .limit(50);
  } else if (period === "month") {
    return db
      .select({
        id: users.id,
        name: users.name,
        avatarUrl: users.avatarUrl,
        points: users.pointsMonth,
      })
      .from(users)
      .where(eq(users.monthKey, monthKey))
      .orderBy(desc(users.pointsMonth))
      .limit(50);
  } else {
    return db
      .select({
        id: users.id,
        name: users.name,
        avatarUrl: users.avatarUrl,
        points: users.pointsTotal,
      })
      .from(users)
      .orderBy(desc(users.pointsTotal))
      .limit(50);
  }
}
