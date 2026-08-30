import { z } from "zod"

export const prepDaySchema = z.object({
  dayNumber: z
    .number()
    .int()
    .min(1)
    .max(7)
    .describe("Sequential day number within the week, from 1 to 7"),

  topic: z.string().describe("Short study topic for this day"),

  tasks: z
    .string()
    .describe(
      "Concrete study tasks sized to the candidate's available study time",
    ),
})

export const prepWeekSchema = z.object({
  weekNumber: z
    .number()
    .int()
    .min(1)
    .describe("Sequential week number starting at 1"),

  label: z
    .string()
    .describe("Short descriptive name for this preparation phase"),

  dsa: z.object({
    topic: z.string().describe("Main data structures and algorithms topic"),
    problems: z
      .array(z.string())
      .describe("Relevant interview practice problems"),
  }),

  frontend: z.object({
    topic: z.string().describe("Main frontend or product engineering topic"),
    focus: z.array(z.string()).describe("Specific frontend concepts to study"),
  }),

  daily: z
    .array(prepDaySchema)
    .length(7)
    .describe("Exactly seven daily study entries for this week"),
})

export const prepPlanSchema = z.object({
  role: z.string(),
  company: z.string().nullable(),
  weeks: z.array(prepWeekSchema),
})

export type PrepDay = z.infer<typeof prepDaySchema>
export type PrepWeek = z.infer<typeof prepWeekSchema>
export type PrepPlan = z.infer<typeof prepPlanSchema>
