import { z } from "zod"

import { prepPlanSchema } from "@/schemas/prep-plan"
import type { Profile } from "@/types/profile"

const savedPrepPlanSchema = z.object({
  id: z.number().int().positive(),
  jobId: z.number().int().positive(),
  plan: prepPlanSchema,
})

export type SavedPrepPlan = z.infer<typeof savedPrepPlanSchema>

async function readSavedPlan(response: Response, fallback: string) {
  const data: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    const failure = z.object({ error: z.string().min(1) }).safeParse(data)
    throw new Error(failure.success ? failure.data.error : fallback)
  }

  const result = savedPrepPlanSchema.safeParse(data)

  if (!result.success) {
    throw new Error("The saved prep plan had an invalid format. Please try again.")
  }

  return result.data
}

export async function generatePrepPlan(input: {
  profile: Profile
  company: string
  position: string
  jd: string
}) {
  const response = await fetch("/api/prep", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  })

  return readSavedPlan(response, "Failed to generate prep plan. Please try again.")
}

export async function loadPrepPlan(id: string, signal: AbortSignal) {
  if (!/^[1-9]\d*$/.test(id) || Number(id) > 2147483647) {
    throw new Error("This prep plan link is invalid.")
  }

  const response = await fetch(`/api/prep/${id}`, { signal, cache: "no-store" })
  const savedPlan = await readSavedPlan(
    response,
    "Could not load your saved prep plan. Please try again.",
  )

  if (savedPlan.id !== Number(id)) {
    throw new Error("The saved prep plan did not match this link. Please try again.")
  }

  return savedPlan
}
