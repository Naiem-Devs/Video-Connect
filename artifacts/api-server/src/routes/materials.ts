import { Router } from "express";
import path from "path";
import fs from "fs";
import { db } from "@workspace/db";
import { classMaterialsTable, classesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth } from "../middlewares/requireAuth";

const router = Router();

const UPLOAD_DIR = path.join(process.cwd(), "uploads");
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

function materialToResponse(m: typeof classMaterialsTable.$inferSelect) {
  return {
    id: m.id,
    classId: m.classId,
    filename: m.filename,
    fileUrl: m.fileUrl,
    fileType: m.fileType,
    uploadedAt: m.uploadedAt,
  };
}

// GET /api/classes/:classId/materials
router.get("/classes/:classId/materials", requireAuth, async (req, res) => {
  try {
    const materials = await db.select().from(classMaterialsTable).where(eq(classMaterialsTable.classId, Number(req.params.classId)));
    res.json(materials.map(materialToResponse));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/classes/:classId/materials
router.post("/classes/:classId/materials", requireAuth, async (req, res) => {
  try {
    const classId = Number(req.params.classId);
    const [cls] = await db.select().from(classesTable).where(eq(classesTable.id, classId)).limit(1);
    if (!cls) {
      res.status(404).json({ error: "Class not found" });
      return;
    }
    if (cls.teacherId !== req.user!.userId) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const { filename, fileType, fileData } = req.body;
    if (!filename || !fileType || !fileData) {
      res.status(400).json({ error: "Missing required fields" });
      return;
    }
    // Save base64 to file
    const sanitizedName = `${Date.now()}-${filename.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const filePath = path.join(UPLOAD_DIR, sanitizedName);
    const buffer = Buffer.from(fileData, "base64");
    fs.writeFileSync(filePath, buffer);
    const fileUrl = `/api/uploads/${sanitizedName}`;
    const [material] = await db.insert(classMaterialsTable).values({
      classId,
      filename,
      fileUrl,
      fileType,
    }).returning();
    res.status(201).json(materialToResponse(material));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /api/materials/:materialId
router.delete("/materials/:materialId", requireAuth, async (req, res) => {
  try {
    const materialId = Number(req.params.materialId);
    const [material] = await db.select().from(classMaterialsTable).where(eq(classMaterialsTable.id, materialId)).limit(1);
    if (!material) {
      res.status(404).json({ error: "Material not found" });
      return;
    }
    // Try to delete the file
    const filename = material.fileUrl.replace("/api/uploads/", "");
    const filePath = path.join(UPLOAD_DIR, filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    await db.delete(classMaterialsTable).where(eq(classMaterialsTable.id, materialId));
    res.json({ success: true, message: "Material deleted" });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
