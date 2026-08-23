import { prepPlanSchema } from "@/schemas/prep-plan"

export function parsePrepPlan(completion: string) {
  const clean = completion.replace(/```json|```/g, "").trim()
  const parsed = JSON.parse(clean)

  return prepPlanSchema.safeParse(parsed)
}
