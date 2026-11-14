import { eq } from "drizzle-orm"

import { getDb } from "@/db"
import { jobs, prepPlans } from "@/db/schema"
import { prepPlanSchema } from "@/schemas/prep-plan"

type NewJob = Pick<typeof jobs.$inferInsert, "role" | "company" | "description">

export async function createJob(input: NewJob) {
  const [job] = await getDb().insert(jobs).values(input).returning()

  if (!job) throw new Error("Job insert did not return a saved record")

  return job
}

export async function savePrepPlan(jobId: number, content: unknown) {
  // TypeScript types alone cannot validate AI output at runtime.
  const plan = prepPlanSchema.parse(content)
  const [savedPlan] = await getDb()
    .insert(prepPlans)
    .values({ jobId, content: plan })
    .returning()

  if (!savedPlan) throw new Error("Prep plan insert did not return a saved record")

  return savedPlan
}

export async function getPrepPlanById(
  id: number,
): Promise<typeof prepPlans.$inferSelect | null> {
  const [plan] = await getDb()
    .select()
    .from(prepPlans)
    .where(eq(prepPlans.id, id))
    .limit(1)

  return plan ?? null
}
