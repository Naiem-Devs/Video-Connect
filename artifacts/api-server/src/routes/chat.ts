import { Router } from "express";
import { db } from "@workspace/db";
import { chatMessagesTable, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth } from "../middlewares/requireAuth";

const router = Router();

// GET /api/classes/:classId/messages
router.get("/classes/:classId/messages", requireAuth, async (req, res) => {
  try {
    const classId = Number(req.params.classId);
    const messages = await db
      .select({
        id: chatMessagesTable.id,
        classId: chatMessagesTable.classId,
        userId: chatMessagesTable.userId,
        userName: usersTable.name,
        avatar: usersTable.avatar,
        content: chatMessagesTable.content,
        createdAt: chatMessagesTable.createdAt,
      })
      .from(chatMessagesTable)
      .innerJoin(usersTable, eq(chatMessagesTable.userId, usersTable.id))
      .where(eq(chatMessagesTable.classId, classId));
    res.json(messages.slice(-100)); // last 100 messages
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/classes/:classId/messages
router.post("/classes/:classId/messages", requireAuth, async (req, res) => {
  try {
    const classId = Number(req.params.classId);
    const { content } = req.body;
    if (!content || content.trim().length === 0) {
      res.status(400).json({ error: "Content is required" });
      return;
    }
    const [msg] = await db.insert(chatMessagesTable).values({
      classId,
      userId: req.user!.userId,
      content: content.trim(),
    }).returning();
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.user!.userId)).limit(1);
    res.status(201).json({
      id: msg.id,
      classId: msg.classId,
      userId: msg.userId,
      userName: user?.name ?? "",
      avatar: user?.avatar ?? null,
      content: msg.content,
      createdAt: msg.createdAt,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
