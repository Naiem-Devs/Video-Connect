import { Router } from "express";
import { db } from "@workspace/db";
import { handRaisesTable, usersTable } from "@workspace/db";
import { eq, and, isNull, sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/requireAuth";

const router = Router();

// GET /api/classes/:classId/hand-raises
router.get("/classes/:classId/hand-raises", requireAuth, async (req, res) => {
  try {
    const classId = Number(req.params.classId);
    const raises = await db
      .select({
        id: handRaisesTable.id,
        classId: handRaisesTable.classId,
        userId: handRaisesTable.userId,
        userName: usersTable.name,
        avatar: usersTable.avatar,
        raisedAt: handRaisesTable.raisedAt,
        orderPosition: handRaisesTable.orderPosition,
      })
      .from(handRaisesTable)
      .innerJoin(usersTable, eq(handRaisesTable.userId, usersTable.id))
      .where(and(eq(handRaisesTable.classId, classId), isNull(handRaisesTable.loweredAt)));
    res.json(raises.sort((a, b) => a.orderPosition - b.orderPosition));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/classes/:classId/hand-raise
router.post("/classes/:classId/hand-raise", requireAuth, async (req, res) => {
  try {
    const classId = Number(req.params.classId);
    const userId = req.user!.userId;
    // Check if already raised
    const existing = await db.select().from(handRaisesTable).where(and(eq(handRaisesTable.classId, classId), eq(handRaisesTable.userId, userId), isNull(handRaisesTable.loweredAt))).limit(1);
    if (existing.length > 0) {
      res.status(400).json({ error: "Hand already raised" });
      return;
    }
    // Get next position
    const [{ maxPos }] = await db.select({ maxPos: sql<number>`COALESCE(MAX(${handRaisesTable.orderPosition}), 0)` }).from(handRaisesTable).where(and(eq(handRaisesTable.classId, classId), isNull(handRaisesTable.loweredAt)));
    const [raise] = await db.insert(handRaisesTable).values({
      classId,
      userId,
      orderPosition: Number(maxPos) + 1,
    }).returning();
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    res.status(201).json({
      id: raise.id,
      classId: raise.classId,
      userId: raise.userId,
      userName: user?.name ?? "",
      avatar: user?.avatar ?? null,
      raisedAt: raise.raisedAt,
      orderPosition: raise.orderPosition,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /api/classes/:classId/hand-raise
router.delete("/classes/:classId/hand-raise", requireAuth, async (req, res) => {
  try {
    const classId = Number(req.params.classId);
    const userId = req.user!.userId;
    await db.update(handRaisesTable).set({ loweredAt: new Date() }).where(and(eq(handRaisesTable.classId, classId), eq(handRaisesTable.userId, userId), isNull(handRaisesTable.loweredAt)));
    res.json({ success: true, message: "Hand lowered" });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
