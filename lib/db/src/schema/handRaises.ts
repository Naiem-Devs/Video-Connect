import { pgTable, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { classesTable } from "./classes";
import { usersTable } from "./users";

export const handRaisesTable = pgTable("hand_raises", {
  id: serial("id").primaryKey(),
  classId: integer("class_id").notNull().references(() => classesTable.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  raisedAt: timestamp("raised_at").notNull().defaultNow(),
  loweredAt: timestamp("lowered_at"),
  orderPosition: integer("order_position").notNull().default(0),
});

export type HandRaise = typeof handRaisesTable.$inferSelect;
