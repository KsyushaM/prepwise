import {
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core"

import type { PrepPlan } from "@/schemas/prep-plan"

export const jobs = pgTable("jobs", {
  id: serial("id").primaryKey(),
  role: text("role").notNull(),
  company: text("company"),
  description: text("description").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
})

export const prepPlans = pgTable("prep_plans", {
  id: serial("id").primaryKey(),
  jobId: integer("job_id")
    .notNull()
    .references(() => jobs.id),
  content: jsonb("content").$type<PrepPlan>().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
})
