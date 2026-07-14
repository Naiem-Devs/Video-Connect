import { Router } from "express";
import { db } from "@workspace/db";
import { aiConfigsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/requireAuth";

const router = Router();

function configToResponse(c: typeof aiConfigsTable.$inferSelect) {
  return {
    id: c.id,
    provider: c.provider,
    model: c.model,
    isActive: c.isActive,
    hasApiKey: !!c.apiKey,
  };
}

// GET /api/admin/ai-config
router.get("/admin/ai-config", requireAuth, requireRole("super_admin", "admin"), async (req, res) => {
  try {
    const configs = await db.select().from(aiConfigsTable);
    res.json(configs.map(configToResponse));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/admin/ai-config
router.post("/admin/ai-config", requireAuth, requireRole("super_admin", "admin"), async (req, res) => {
  try {
    const { provider, model, apiKey, isActive } = req.body;
    if (!provider || !model) {
      res.status(400).json({ error: "Provider and model are required" });
      return;
    }
    // If setting as active, deactivate others
    if (isActive) {
      await db.update(aiConfigsTable).set({ isActive: false });
    }
    // Check if provider already exists
    const [existing] = await db.select().from(aiConfigsTable).where(eq(aiConfigsTable.provider, provider)).limit(1);
    if (existing) {
      const updates: Partial<typeof aiConfigsTable.$inferInsert> = { model, updatedAt: new Date() };
      if (apiKey) updates.apiKey = apiKey;
      if (isActive !== undefined) updates.isActive = isActive;
      const [updated] = await db.update(aiConfigsTable).set(updates).where(eq(aiConfigsTable.provider, provider)).returning();
      res.json(configToResponse(updated));
    } else {
      const [created] = await db.insert(aiConfigsTable).values({
        provider,
        model,
        apiKey: apiKey || null,
        isActive: isActive ?? false,
      }).returning();
      res.json(configToResponse(created));
    }
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
