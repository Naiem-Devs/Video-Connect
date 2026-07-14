import { Router } from "express";
import { db } from "@workspace/db";
import { classesTable, sectionMembersTable, usersTable, quizzesTable, quizAttemptsTable, attendanceChecksTable, attendanceResponsesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth } from "../middlewares/requireAuth";

const router = Router();

async function getUserPerformanceData(classId: number, userId: number) {
  const [cls] = await db.select().from(classesTable).where(eq(classesTable.id, classId)).limit(1);
  if (!cls) return null;

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user) return null;

  // Attendance
  const checks = await db.select().from(attendanceChecksTable).where(eq(attendanceChecksTable.classId, classId));
  const totalAttendanceChecks = checks.length;
  const responses = await db.select().from(attendanceResponsesTable).where(eq(attendanceResponsesTable.userId, userId));
  const attendanceChecksResponded = responses.length;
  const attendancePercentage = totalAttendanceChecks > 0 ? Math.round((attendanceChecksResponded / totalAttendanceChecks) * 100) : 100;

  // Quiz
  const quizzes = await db.select().from(quizzesTable).where(eq(quizzesTable.classId, classId));
  const attempts = await db.select().from(quizAttemptsTable).where(eq(quizAttemptsTable.userId, userId));
  const totalQuizAttempts = attempts.length;
  let quizPercentage = 0;
  if (totalQuizAttempts > 0) {
    const totalScore = attempts.reduce((sum, a) => sum + (a.totalQuestions > 0 ? (a.score / a.totalQuestions) * 100 : 0), 0);
    quizPercentage = Math.round(totalScore / totalQuizAttempts);
  }

  const cumulativePercentage = Math.round((attendancePercentage + quizPercentage) / 2);

  return {
    userId: user.id,
    name: user.name,
    email: user.email,
    avatar: user.avatar,
    attendancePercentage,
    quizPercentage,
    cumulativePercentage,
    totalQuizAttempts,
    attendanceChecksResponded,
    totalAttendanceChecks,
  };
}

// GET /api/classes/:classId/performance
router.get("/classes/:classId/performance", requireAuth, async (req, res) => {
  try {
    const classId = Number(req.params.classId);
    const [cls] = await db.select().from(classesTable).where(eq(classesTable.id, classId)).limit(1);
    if (!cls) {
      res.status(404).json({ error: "Class not found" });
      return;
    }
    // Get all section members
    const members = await db
      .select({ userId: sectionMembersTable.userId })
      .from(sectionMembersTable)
      .where(eq(sectionMembersTable.sectionId, cls.sectionId));

    const performances = await Promise.all(members.map(m => getUserPerformanceData(classId, m.userId)));
    res.json(performances.filter(Boolean));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/classes/:classId/performance/:userId
router.get("/classes/:classId/performance/:userId", requireAuth, async (req, res) => {
  try {
    const classId = Number(req.params.classId);
    const userId = Number(req.params.userId);
    const perf = await getUserPerformanceData(classId, userId);
    if (!perf) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(perf);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
