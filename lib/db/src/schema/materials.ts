import { pgTable, serial, text, integer, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { classesTable } from "./classes";

export const fileTypeEnum = pgEnum("file_type", ["pdf", "pptx", "docx"]);

export const classMaterialsTable = pgTable("class_materials", {
  id: serial("id").primaryKey(),
  classId: integer("class_id").notNull().references(() => classesTable.id, { onDelete: "cascade" }),
  filename: text("filename").notNull(),
  fileUrl: text("file_url").notNull(),
  fileType: fileTypeEnum("file_type").notNull(),
  uploadedAt: timestamp("uploaded_at").notNull().defaultNow(),
});

export type ClassMaterial = typeof classMaterialsTable.$inferSelect;
