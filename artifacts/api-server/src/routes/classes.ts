import { Router } from "express";
import crypto from "crypto";
import { db } from "@workspace/db";
import { classesTable, sectionsTable, sectionMembersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth } from "../middlewares/requireAuth";

const router = Router();

const ZOOM_SDK_KEY = process.env.ZOOM_SDK_KEY ?? "";
const ZOOM_SDK_SECRET = process.env.ZOOM_SDK_SECRET ?? "";

function generateZoomSignature(meetingNumber: string, role: number): string {
  const timestamp = Math.round(new Date().getTime() / 1000) - 30;
  const msg = Buffer.from(ZOOM_SDK_KEY + meetingNumber + timestamp + role).toString("base64");
  const hash = crypto.createHmac("sha256", ZOOM_SDK_SECRET).update(msg).digest("base64");
  const signature = Buffer.from(`${ZOOM_SDK_KEY}.${meetingNumber}.${timestamp}.${role}.${hash}`).toString("base64");
  return signature;
}

function classToResponse(cls: typeof classesTable.$inferSelect) {
  return {
    id: cls.id,
    sectionId: cls.sectionId,
    teacherId: cls.teacherId,
    title: cls.title,
    description: cls.description,
    status: cls.status,
    scheduledAt: cls.scheduledAt,
    startedAt: cls.startedAt,
    endedAt: cls.endedAt,
    zoomMeetingId: cls.zoomMeetingId,
    zoomJoinUrl: cls.zoomJoinUrl,
    attendanceIntervalMinutes: cls.attendanceIntervalMinutes,
    quizEnabledPremade: cls.quizEnabledPremade,
    quizEnabledLive: cls.quizEnabledLive,
    recordingUrl: cls.recordingUrl,
    createdAt: cls.createdAt,
  };
}

// GET /api/sections/:sectionId/classes
router.get("/sections/:sectionId/classes", requireAuth, async (req, res) => {
  try {
    const sectionId = Number(req.params.sectionId);
    const classes = await db.select().from(classesTable).where(eq(classesTable.sectionId, sectionId));
    res.json(classes.map(classToResponse));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/sections/:sectionId/classes
router.post("/sections/:sectionId/classes", requireAuth, async (req, res) => {
  try {
    const sectionId = Number(req.params.sectionId);
    const [section] = await db.select().from(sectionsTable).where(eq(sectionsTable.id, sectionId)).limit(1);
    if (!section) {
      res.status(404).json({ error: "Section not found" });
      return;
    }
    if (section.teacherId !== req.user!.userId && !["admin", "super_admin"].includes(req.user!.role)) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const { title, description, scheduledAt, attendanceIntervalMinutes = 15, quizEnabledPremade = true, quizEnabledLive = false } = req.body;
    if (!title) {
      res.status(400).json({ error: "Title is required" });
      return;
    }
    const [cls] = await db.insert(classesTable).values({
      sectionId,
      teacherId: req.user!.userId,
      title,
      description,
      scheduledAt: scheduledAt ? new Date(scheduledAt) : undefined,
      attendanceIntervalMinutes,
      quizEnabledPremade,
      quizEnabledLive,
    }).returning();
    res.status(201).json(classToResponse(cls));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/classes/:classId
router.get("/classes/:classId", requireAuth, async (req, res) => {
  try {
    const [cls] = await db.select().from(classesTable).where(eq(classesTable.id, Number(req.params.classId))).limit(1);
    if (!cls) {
      res.status(404).json({ error: "Class not found" });
      return;
    }
    res.json(classToResponse(cls));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// PATCH /api/classes/:classId
router.patch("/classes/:classId", requireAuth, async (req, res) => {
  try {
    const classId = Number(req.params.classId);
    const [cls] = await db.select().from(classesTable).where(eq(classesTable.id, classId)).limit(1);
    if (!cls) {
      res.status(404).json({ error: "Class not found" });
      return;
    }
    if (cls.teacherId !== req.user!.userId && !["admin", "super_admin"].includes(req.user!.role)) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const { title, description, scheduledAt, attendanceIntervalMinutes, quizEnabledPremade, quizEnabledLive } = req.body;
    const updates: Partial<typeof classesTable.$inferInsert> = {};
    if (title !== undefined) updates.title = title;
    if (description !== undefined) updates.description = description;
    if (scheduledAt !== undefined) updates.scheduledAt = new Date(scheduledAt);
    if (attendanceIntervalMinutes !== undefined) updates.attendanceIntervalMinutes = attendanceIntervalMinutes;
    if (quizEnabledPremade !== undefined) updates.quizEnabledPremade = quizEnabledPremade;
    if (quizEnabledLive !== undefined) updates.quizEnabledLive = quizEnabledLive;
    const [updated] = await db.update(classesTable).set(updates).where(eq(classesTable.id, classId)).returning();
    res.json(classToResponse(updated));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /api/classes/:classId
router.delete("/classes/:classId", requireAuth, async (req, res) => {
  try {
    const classId = Number(req.params.classId);
    const [cls] = await db.select().from(classesTable).where(eq(classesTable.id, classId)).limit(1);
    if (!cls) {
      res.status(404).json({ error: "Class not found" });
      return;
    }
    if (cls.teacherId !== req.user!.userId && !["admin", "super_admin"].includes(req.user!.role)) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    await db.delete(classesTable).where(eq(classesTable.id, classId));
    res.json({ success: true, message: "Class deleted" });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/classes/:classId/start
router.post("/classes/:classId/start", requireAuth, async (req, res) => {
  try {
    const classId = Number(req.params.classId);
    const [cls] = await db.select().from(classesTable).where(eq(classesTable.id, classId)).limit(1);
    if (!cls) {
      res.status(404).json({ error: "Class not found" });
      return;
    }
    if (cls.teacherId !== req.user!.userId) {
      res.status(403).json({ error: "Only the teacher can start the class" });
      return;
    }
    const meetingNumber = String(Math.floor(Math.random() * 9000000000) + 1000000000);
    const [updated] = await db.update(classesTable).set({
      status: "live",
      startedAt: new Date(),
      zoomMeetingId: meetingNumber,
      zoomJoinUrl: `https://zoom.us/j/${meetingNumber}`,
    }).where(eq(classesTable.id, classId)).returning();
    res.json(classToResponse(updated));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/classes/:classId/end
router.post("/classes/:classId/end", requireAuth, async (req, res) => {
  try {
    const classId = Number(req.params.classId);
    const [cls] = await db.select().from(classesTable).where(eq(classesTable.id, classId)).limit(1);
    if (!cls) {
      res.status(404).json({ error: "Class not found" });
      return;
    }
    if (cls.teacherId !== req.user!.userId) {
      res.status(403).json({ error: "Only the teacher can end the class" });
      return;
    }
    const [updated] = await db.update(classesTable).set({
      status: "ended",
      endedAt: new Date(),
    }).where(eq(classesTable.id, classId)).returning();
    res.json(classToResponse(updated));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/classes/:classId/zoom-signature
router.get("/classes/:classId/zoom-signature", requireAuth, async (req, res) => {
  try {
    const classId = Number(req.params.classId);
    const [cls] = await db.select().from(classesTable).where(eq(classesTable.id, classId)).limit(1);
    if (!cls) {
      res.status(404).json({ error: "Class not found" });
      return;
    }
    const meetingNumber = cls.zoomMeetingId || String(classId).padStart(10, "0");
    const isHost = cls.teacherId === req.user!.userId;
    const role = isHost ? 1 : 0;
    const signature = generateZoomSignature(meetingNumber, role);
    const [user] = await db.select().from(sectionMembersTable).where(and(eq(sectionMembersTable.sectionId, cls.sectionId), eq(sectionMembersTable.userId, req.user!.userId))).limit(1);
    res.json({
      signature,
      sdkKey: ZOOM_SDK_KEY,
      meetingNumber,
      userName: req.user!.email,
      userEmail: req.user!.email,
      role,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
