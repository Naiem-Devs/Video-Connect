import { Router } from "express";
import crypto from "crypto";
import { db } from "@workspace/db";
import { sectionsTable, sectionMembersTable, usersTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/requireAuth";

const router = Router();

function generateInviteCode() {
  return crypto.randomBytes(4).toString("hex").toUpperCase();
}

async function sectionToResponse(section: typeof sectionsTable.$inferSelect) {
  const [teacher] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, section.teacherId)).limit(1);
  const [{ count }] = await db.select({ count: sql<number>`count(*)` }).from(sectionMembersTable).where(eq(sectionMembersTable.sectionId, section.id));
  return {
    id: section.id,
    name: section.name,
    description: section.description,
    teacherId: section.teacherId,
    teacherName: teacher?.name ?? "",
    inviteCode: section.inviteCode,
    memberCount: Number(count),
    createdAt: section.createdAt,
  };
}

// GET /api/sections
router.get("/sections", requireAuth, async (req, res) => {
  try {
    const { userId, role } = req.user!;
    let sections: typeof sectionsTable.$inferSelect[];
    if (role === "teacher" || role === "admin" || role === "super_admin") {
      sections = await db.select().from(sectionsTable).where(eq(sectionsTable.teacherId, userId));
    } else {
      // student: get sections they are members of
      const memberships = await db.select({ sectionId: sectionMembersTable.sectionId }).from(sectionMembersTable).where(eq(sectionMembersTable.userId, userId));
      const sectionIds = memberships.map(m => m.sectionId);
      if (sectionIds.length === 0) {
        res.json([]);
        return;
      }
      sections = await db.select().from(sectionsTable).where(sql`${sectionsTable.id} = ANY(${sectionIds})`);
    }
    const result = await Promise.all(sections.map(sectionToResponse));
    res.json(result);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/sections
router.post("/sections", requireAuth, requireRole("teacher", "admin", "super_admin"), async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name) {
      res.status(400).json({ error: "Name is required" });
      return;
    }
    const inviteCode = generateInviteCode();
    const [section] = await db.insert(sectionsTable).values({
      name,
      description,
      teacherId: req.user!.userId,
      inviteCode,
    }).returning();
    res.status(201).json(await sectionToResponse(section));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/sections/:sectionId
router.get("/sections/:sectionId", requireAuth, async (req, res) => {
  try {
    const [section] = await db.select().from(sectionsTable).where(eq(sectionsTable.id, Number(req.params.sectionId))).limit(1);
    if (!section) {
      res.status(404).json({ error: "Section not found" });
      return;
    }
    res.json(await sectionToResponse(section));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// PATCH /api/sections/:sectionId
router.patch("/sections/:sectionId", requireAuth, async (req, res) => {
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
    const { name, description } = req.body;
    const updates: Partial<typeof sectionsTable.$inferInsert> = {};
    if (name) updates.name = name;
    if (description !== undefined) updates.description = description;
    const [updated] = await db.update(sectionsTable).set(updates).where(eq(sectionsTable.id, sectionId)).returning();
    res.json(await sectionToResponse(updated));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /api/sections/:sectionId
router.delete("/sections/:sectionId", requireAuth, async (req, res) => {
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
    await db.delete(sectionsTable).where(eq(sectionsTable.id, sectionId));
    res.json({ success: true, message: "Section deleted" });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/sections/:sectionId/join
router.post("/sections/:sectionId/join", requireAuth, async (req, res) => {
  try {
    const sectionId = Number(req.params.sectionId);
    const { inviteCode } = req.body;
    const [section] = await db.select().from(sectionsTable).where(and(eq(sectionsTable.id, sectionId), eq(sectionsTable.inviteCode, inviteCode))).limit(1);
    if (!section) {
      res.status(400).json({ error: "Invalid invite code" });
      return;
    }
    const existing = await db.select().from(sectionMembersTable).where(and(eq(sectionMembersTable.sectionId, sectionId), eq(sectionMembersTable.userId, req.user!.userId))).limit(1);
    if (existing.length > 0) {
      res.json({ success: true, message: "Already a member" });
      return;
    }
    await db.insert(sectionMembersTable).values({ sectionId, userId: req.user!.userId });
    res.json({ success: true, message: "Joined section" });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/sections/join-by-code
router.post("/sections/join-by-code", requireAuth, async (req, res) => {
  try {
    const { inviteCode } = req.body;
    const [section] = await db.select().from(sectionsTable).where(eq(sectionsTable.inviteCode, inviteCode)).limit(1);
    if (!section) {
      res.status(400).json({ error: "Invalid invite code" });
      return;
    }
    const existing = await db.select().from(sectionMembersTable).where(and(eq(sectionMembersTable.sectionId, section.id), eq(sectionMembersTable.userId, req.user!.userId))).limit(1);
    if (existing.length === 0) {
      await db.insert(sectionMembersTable).values({ sectionId: section.id, userId: req.user!.userId });
    }
    res.json(await sectionToResponse(section));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/sections/:sectionId/members
router.get("/sections/:sectionId/members", requireAuth, async (req, res) => {
  try {
    const sectionId = Number(req.params.sectionId);
    const members = await db
      .select({
        userId: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        role: usersTable.role,
        avatar: usersTable.avatar,
        joinedAt: sectionMembersTable.joinedAt,
      })
      .from(sectionMembersTable)
      .innerJoin(usersTable, eq(sectionMembersTable.userId, usersTable.id))
      .where(eq(sectionMembersTable.sectionId, sectionId));
    res.json(members);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
