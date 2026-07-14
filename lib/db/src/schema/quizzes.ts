import { pgTable, serial, text, integer, timestamp, jsonb, pgEnum } from "drizzle-orm/pg-core";
import { classesTable } from "./classes";
import { usersTable } from "./users";

export const quizTypeEnum = pgEnum("quiz_type", ["premade", "live", "recording"]);

export const quizzesTable = pgTable("quizzes", {
  id: serial("id").primaryKey(),
  classId: integer("class_id").notNull().references(() => classesTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  type: quizTypeEnum("type").notNull().default("premade"),
  questions: jsonb("questions").notNull().default([]),
  triggerAtSeconds: integer("trigger_at_seconds"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Quiz = typeof quizzesTable.$inferSelect;

export const quizAttemptsTable = pgTable("quiz_attempts", {
  id: serial("id").primaryKey(),
  quizId: integer("quiz_id").notNull().references(() => quizzesTable.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  answers: jsonb("answers").notNull().default([]),
  score: integer("score").notNull().default(0),
  totalQuestions: integer("total_questions").notNull().default(0),
  submittedAt: timestamp("submitted_at").notNull().defaultNow(),
});

export type QuizAttempt = typeof quizAttemptsTable.$inferSelect;
