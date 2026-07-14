import { pgTable, serial, text, integer, boolean, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { sectionsTable } from "./sections";
import { usersTable } from "./users";

export const classStatusEnum = pgEnum("class_status", ["scheduled", "live", "ended"]);

export const classesTable = pgTable("classes", {
  id: serial("id").primaryKey(),
  sectionId: integer("section_id").notNull().references(() => sectionsTable.id, { onDelete: "cascade" }),
  teacherId: integer("teacher_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  status: classStatusEnum("status").notNull().default("scheduled"),
  scheduledAt: timestamp("scheduled_at"),
  startedAt: timestamp("started_at"),
  endedAt: timestamp("ended_at"),
  zoomMeetingId: text("zoom_meeting_id"),
  zoomJoinUrl: text("zoom_join_url"),
  attendanceIntervalMinutes: integer("attendance_interval_minutes").notNull().default(15),
  quizEnabledPremade: boolean("quiz_enabled_premade").notNull().default(true),
  quizEnabledLive: boolean("quiz_enabled_live").notNull().default(false),
  recordingUrl: text("recording_url"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Class = typeof classesTable.$inferSelect;
