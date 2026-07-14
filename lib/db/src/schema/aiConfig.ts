import { pgTable, serial, text, boolean, timestamp, pgEnum } from "drizzle-orm/pg-core";

export const aiProviderEnum = pgEnum("ai_provider", ["openrouter", "groq"]);

export const aiConfigsTable = pgTable("ai_configs", {
  id: serial("id").primaryKey(),
  provider: aiProviderEnum("provider").notNull(),
  model: text("model").notNull(),
  apiKey: text("api_key"),
  isActive: boolean("is_active").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export type AiConfig = typeof aiConfigsTable.$inferSelect;
