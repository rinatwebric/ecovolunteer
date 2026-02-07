import type { Express, Request, Response } from "express";
import { createServer, type Server } from "node:http";
import session from "express-session";
import ConnectPgSimple from "connect-pg-simple";
import multer from "multer";
import path from "path";
import fs from "fs";
import { pool } from "./db";
import {
  createUser,
  validateUser,
  getUserById,
  updateUserProfile,
  getEvents,
  getEventById,
  createEvent,
  updateEvent,
  deleteEvent,
  getTasksByEvent,
  createTask,
  updateTask,
  deleteTask,
  joinEvent,
  leaveEvent,
  getParticipants,
  getUserParticipation,
  createReport,
  getReportsByUser,
  getPendingReports,
  getAllReportsAdmin,
  moderateReport,
  getLeaderboard,
} from "./storage";

declare module "express-session" {
  interface SessionData {
    userId?: string;
  }
}

const uploadsDir = path.resolve(process.cwd(), "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}-${Math.random().toString(36).substr(2, 9)}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only images allowed"));
    }
  },
});

function requireAuth(req: Request, res: Response, next: any) {
  if (!req.session.userId) {
    return res.status(401).json({ message: "Not authenticated" });
  }
  next();
}

async function requireAdmin(req: Request, res: Response, next: any) {
  if (!req.session.userId) {
    return res.status(401).json({ message: "Not authenticated" });
  }
  const user = await getUserById(req.session.userId);
  if (!user || !user.isAdmin) {
    return res.status(403).json({ message: "Admin access required" });
  }
  next();
}

export async function registerRoutes(app: Express): Promise<Server> {
  const PgSession = ConnectPgSimple(session);

  app.use(
    session({
      store: new PgSession({
        pool: pool as any,
        tableName: "session",
        createTableIfMissing: true,
      }),
      secret: process.env.SESSION_SECRET || "eco-volunteer-secret-key",
      resave: false,
      saveUninitialized: false,
      cookie: {
        maxAge: 30 * 24 * 60 * 60 * 1000,
        httpOnly: true,
        secure: false,
        sameSite: "lax",
      },
    })
  );

  app.use("/uploads", express.static(uploadsDir));

  app.post("/api/auth/register", async (req: Request, res: Response) => {
    try {
      const { username, password, name, city } = req.body;
      if (!username || !password || !name) {
        return res.status(400).json({ message: "Missing required fields" });
      }
      const user = await createUser({ username, password, name, city });
      req.session.userId = user.id;
      const { password: _, ...safeUser } = user;
      res.json(safeUser);
    } catch (err: any) {
      if (err.code === "23505") {
        return res.status(400).json({ message: "Username already taken" });
      }
      res.status(500).json({ message: "Registration failed" });
    }
  });

  app.post("/api/auth/login", async (req: Request, res: Response) => {
    try {
      const { username, password } = req.body;
      const user = await validateUser(username, password);
      if (!user) {
        return res.status(401).json({ message: "Invalid credentials" });
      }
      req.session.userId = user.id;
      const { password: _, ...safeUser } = user;
      res.json(safeUser);
    } catch {
      res.status(500).json({ message: "Login failed" });
    }
  });

  app.post("/api/auth/logout", (req: Request, res: Response) => {
    req.session.destroy(() => {
      res.json({ ok: true });
    });
  });

  app.get("/api/auth/me", async (req: Request, res: Response) => {
    if (!req.session.userId) {
      return res.status(401).json({ message: "Not authenticated" });
    }
    const user = await getUserById(req.session.userId);
    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }
    const { password: _, ...safeUser } = user;
    res.json(safeUser);
  });

  app.put("/api/profile", requireAuth, async (req: Request, res: Response) => {
    const { name, city } = req.body;
    const user = await updateUserProfile(req.session.userId!, { name, city });
    if (!user) return res.status(404).json({ message: "User not found" });
    const { password: _, ...safeUser } = user;
    res.json(safeUser);
  });

  app.post(
    "/api/profile/avatar",
    requireAuth,
    upload.single("avatar"),
    async (req: Request, res: Response) => {
      if (!req.file) return res.status(400).json({ message: "No file" });
      const avatarUrl = `/uploads/${req.file.filename}`;
      const user = await updateUserProfile(req.session.userId!, { avatarUrl });
      if (!user) return res.status(404).json({ message: "User not found" });
      const { password: _, ...safeUser } = user;
      res.json(safeUser);
    }
  );

  app.get("/api/events", async (req: Request, res: Response) => {
    const { search, filter } = req.query;
    const eventList = await getEvents({
      search: search as string,
      filter: filter as string,
    });
    res.json(eventList);
  });

  app.get("/api/events/:id", async (req: Request, res: Response) => {
    const event = await getEventById(req.params.id);
    if (!event) return res.status(404).json({ message: "Event not found" });
    res.json(event);
  });

  app.get("/api/events/:id/tasks", async (req: Request, res: Response) => {
    const taskList = await getTasksByEvent(req.params.id);
    res.json(taskList);
  });

  app.get("/api/events/:id/participants", async (req: Request, res: Response) => {
    const list = await getParticipants(req.params.id);
    res.json(list);
  });

  app.post(
    "/api/events/:id/join",
    requireAuth,
    async (req: Request, res: Response) => {
      const participant = await joinEvent(req.params.id, req.session.userId!);
      res.json(participant);
    }
  );

  app.post(
    "/api/events/:id/leave",
    requireAuth,
    async (req: Request, res: Response) => {
      await leaveEvent(req.params.id, req.session.userId!);
      res.json({ ok: true });
    }
  );

  app.get(
    "/api/events/:id/my-participation",
    requireAuth,
    async (req: Request, res: Response) => {
      const p = await getUserParticipation(req.params.id, req.session.userId!);
      res.json(p);
    }
  );

  app.post(
    "/api/reports",
    requireAuth,
    upload.array("photos", 3),
    async (req: Request, res: Response) => {
      try {
        const { eventId, taskId, comment, geoLat, geoLng } = req.body;
        const files = req.files as Express.Multer.File[];
        const photoUrls = files ? files.map((f) => `/uploads/${f.filename}`) : [];
        const report = await createReport({
          userId: req.session.userId!,
          eventId,
          taskId,
          comment: comment || "",
          photoUrls,
          geoLat: geoLat ? parseFloat(geoLat) : undefined,
          geoLng: geoLng ? parseFloat(geoLng) : undefined,
        });
        res.json(report);
      } catch (err) {
        console.error("Report creation error:", err);
        res.status(500).json({ message: "Failed to create report" });
      }
    }
  );

  app.get("/api/reports/my", requireAuth, async (req: Request, res: Response) => {
    const reportList = await getReportsByUser(req.session.userId!);
    res.json(reportList);
  });

  app.get("/api/leaderboard", async (req: Request, res: Response) => {
    const period = (req.query.period as string) || "all";
    const list = await getLeaderboard(period as "week" | "month" | "all");
    res.json(list);
  });

  app.post(
    "/api/admin/events",
    requireAdmin,
    async (req: Request, res: Response) => {
      try {
        const event = await createEvent({
          ...req.body,
          createdBy: req.session.userId!,
          startAt: new Date(req.body.startAt),
          endAt: new Date(req.body.endAt),
        });
        res.json(event);
      } catch (err) {
        console.error("Create event error:", err);
        res.status(500).json({ message: "Failed to create event" });
      }
    }
  );

  app.put(
    "/api/admin/events/:id",
    requireAdmin,
    async (req: Request, res: Response) => {
      const data: any = { ...req.body };
      if (data.startAt) data.startAt = new Date(data.startAt);
      if (data.endAt) data.endAt = new Date(data.endAt);
      const event = await updateEvent(req.params.id, data);
      if (!event) return res.status(404).json({ message: "Event not found" });
      res.json(event);
    }
  );

  app.delete(
    "/api/admin/events/:id",
    requireAdmin,
    async (req: Request, res: Response) => {
      await deleteEvent(req.params.id);
      res.json({ ok: true });
    }
  );

  app.post(
    "/api/admin/tasks",
    requireAdmin,
    async (req: Request, res: Response) => {
      try {
        const task = await createTask(req.body);
        res.json(task);
      } catch (err) {
        console.error("Create task error:", err);
        res.status(500).json({ message: "Failed to create task" });
      }
    }
  );

  app.put(
    "/api/admin/tasks/:id",
    requireAdmin,
    async (req: Request, res: Response) => {
      const task = await updateTask(req.params.id, req.body);
      if (!task) return res.status(404).json({ message: "Task not found" });
      res.json(task);
    }
  );

  app.delete(
    "/api/admin/tasks/:id",
    requireAdmin,
    async (req: Request, res: Response) => {
      await deleteTask(req.params.id);
      res.json({ ok: true });
    }
  );

  app.get(
    "/api/admin/reports",
    requireAdmin,
    async (req: Request, res: Response) => {
      const status = req.query.status as string;
      if (status === "pending") {
        const list = await getPendingReports();
        res.json(list);
      } else {
        const list = await getAllReportsAdmin();
        res.json(list);
      }
    }
  );

  app.post(
    "/api/admin/reports/:id/moderate",
    requireAdmin,
    async (req: Request, res: Response) => {
      const { approve, reason } = req.body;
      const report = await moderateReport(
        req.params.id,
        req.session.userId!,
        approve,
        reason
      );
      if (!report) return res.status(404).json({ message: "Report not found" });
      res.json(report);
    }
  );

  const httpServer = createServer(app);
  return httpServer;
}

import express from "express";
