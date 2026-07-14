import { Router } from "express";
import bcrypt from "bcryptjs";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq, ilike, or } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/requireAuth";

const router = Router();

function userToResponse(user: typeof usersTable.$inferSelect) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    avatar: user.avatar,
    createdAt: user.createdAt,
  };
}

// GET /api/users
router.get("/users", requireAuth, requireRole("super_admin", "admin"), async (req, res) => {
  try {
    const { role, search } = req.query as { role?: string; search?: string };
    let query = db.select().from(usersTable);
    const conditions = [];
    if (role) conditions.push(eq(usersTable.role, role as any));
    if (search) conditions.push(or(ilike(usersTable.name, `%${search}%`), ilike(usersTable.email, `%${search}%`)));
    const users = conditions.length > 0
      ? await db.select().from(usersTable).where(conditions.length === 1 ? conditions[0] : conditions.reduce((a, b) => a && b as any) as any)
      : await query;
    res.json(users.map(userToResponse));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/users (super_admin creates admin)
router.post("/users", requireAuth, requireRole("super_admin"), async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    if (!name || !email || !password || !role) {
      res.status(400).json({ error: "Missing required fields" });
      return;
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const [user] = await db.insert(usersTable).values({ name, email, passwordHash, role }).returning();
    res.status(201).json(userToResponse(user));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/users/:userId
router.get("/users/:userId", requireAuth, async (req, res) => {
  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, Number(req.params.userId))).limit(1);
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    res.json(userToResponse(user));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// PATCH /api/users/:userId
router.patch("/users/:userId", requireAuth, async (req, res) => {
  try {
    const userId = Number(req.params.userId);
    if (req.user!.userId !== userId && !["super_admin", "admin"].includes(req.user!.role)) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const { name, avatar, password } = req.body;
    const updates: Partial<typeof usersTable.$inferInsert> = {};
    if (name) updates.name = name;
    if (avatar) updates.avatar = avatar;
    if (password) updates.passwordHash = await bcrypt.hash(password, 10);
    const [user] = await db.update(usersTable).set(updates).where(eq(usersTable.id, userId)).returning();
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    res.json(userToResponse(user));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /api/users/:userId
router.delete("/users/:userId", requireAuth, requireRole("super_admin", "admin"), async (req, res) => {
  try {
    await db.delete(usersTable).where(eq(usersTable.id, Number(req.params.userId)));
    res.json({ success: true, message: "User deleted" });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
