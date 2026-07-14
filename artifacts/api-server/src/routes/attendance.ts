import { Router } from "express";
import { db } from "@workspace/db";
import { attendanceChecksTable, attendanceResponsesTable, usersTable, sectionMembersTable, classesTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/requireAuth";

const router = Router();

// POST /api/classes/:classId/attendance/trigger
router.post("/classes/:classId/attendance/trigger", requireAuth, async (req, res) => {
  try {
    const classId = Number(req.params.classId);
    const [cls] = await db.select().from(classesTable).where(eq(classesTable.id, classId)).limit(1);
    if (!cls) {
      res.status(404).json({ error: "Class not found" });
      return;
    }
    if (cls.teacherId !== req.user!.userId) {
      res.status(403).json({ error: "Only teacher can trigger attendance" });
      return;
    }
    const existing = await db.select().from(attendanceChecksTable).where(eq(attendanceChecksTable.classId, classId));
    const sequence = existing.length + 1;
    const [check] = await db.insert(attendanceChecksTable).values({
      classId,
      sequence,
    }).returning();
    res.status(201).json({
      id: check.id,
      classId: check.classId,
      triggeredAt: check.triggeredAt,
      sequence: check.sequence,
      responseCount: 0,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/attendance-checks/:checkId/respond
router.post("/attendance-checks/:checkId/respond", requireAuth, async (req, res) => {
  try {
    const checkId = Number(req.params.checkId);
    const userId = req.user!.userId;
    const existing = await db.select().from(attendanceResponsesTable).where(and(eq(attendanceResponsesTable.checkId, checkId), eq(attendanceResponsesTable.userId, userId))).limit(1);
    if (existing.length === 0) {
      await db.insert(attendanceResponsesTable).values({ checkId, userId });
    }
    res.status(201).json({ success: true, message: "Attendance recorded" });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/classes/:classId/attendance
router.get("/classes/:classId/attendance", requireAuth, async (req, res) => {
  try {
    const classId = Number(req.params.classId);
    const [cls] = await db.select().from(classesTable).where(eq(classesTable.id, classId)).limit(1);
    if (!cls) {
      res.status(404).json({ error: "Class not found" });
      return;
    }
    const checks = await db.select().from(attendanceChecksTable).where(eq(attendanceChecksTable.classId, classId));
    const totalChecks = checks.length;

    // Get all section members
    const members = await db
      .select({ userId: usersTable.id, name: usersTable.name, avatar: usersTable.avatar })
      .from(sectionMembersTable)
      .innerJoin(usersTable, eq(sectionMembersTable.userId, usersTable.id))
      .where(eq(sectionMembersTable.sectionId, cls.sectionId));

    const participants = await Promise.all(members.map(async (m) => {
      const responses = await db.select().from(attendanceResponsesTable).where(eq(attendanceResponsesTable.userId, m.userId));
      const responsesCount = responses.length;
      const attendancePercentage = totalChecks > 0 ? Math.round((responsesCount / totalChecks) * 100) : 0;
      return { ...m, responsesCount, attendancePercentage };
    }));

    res.json({ classId, totalChecks, participants });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
