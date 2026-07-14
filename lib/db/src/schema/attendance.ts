import { pgTable, serial, integer, timestamp, primaryKey } from "drizzle-orm/pg-core";
import { classesTable } from "./classes";
import { usersTable } from "./users";

export const attendanceChecksTable = pgTable("attendance_checks", {
  id: serial("id").primaryKey(),
  classId: integer("class_id").notNull().references(() => classesTable.id, { onDelete: "cascade" }),
  triggeredAt: timestamp("triggered_at").notNull().defaultNow(),
  sequence: integer("sequence").notNull().default(1),
});

export type AttendanceCheck = typeof attendanceChecksTable.$inferSelect;

export const attendanceResponsesTable = pgTable("attendance_responses", {
  id: serial("id").primaryKey(),
  checkId: integer("check_id").notNull().references(() => attendanceChecksTable.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  respondedAt: timestamp("responded_at").notNull().defaultNow(),
});

export type AttendanceResponse = typeof attendanceResponsesTable.$inferSelect;
