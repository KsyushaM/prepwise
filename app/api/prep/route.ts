import { anthropic } from "@ai-sdk/anthropic"
import { generateText, Output } from "ai"
import { z } from "zod"

import { prepPlanSchema, prepWeekSchema } from "@/schemas/prep-plan"

export const maxDuration = 60

const prepRequestSchema = z.object({
  profile: z.object({
    experience: z.string(),
    weakAreas: z.array(z.string()),
    hoursPerDay: z.string(),
    weeks: z.coerce.number().int().min(1).max(4),
  }),
  company: z.string(),
  position: z.string().min(1),
  jd: z.string().min(1),
})

export async function POST(req: Request) {
  const input = prepRequestSchema.parse(await req.json())

  const { profile, company, position, jd } = input

  const outputSchema = prepPlanSchema.extend({
    weeks: z
      .array(prepWeekSchema)
      .length(profile.weeks)
      .describe(
        `Exactly ${profile.weeks} sequential weeks of interview preparation`,
      ),
  })

  const { output } = await generateText({
    model: anthropic("claude-sonnet-4-6"),

    output: Output.object({
      name: "InterviewPrepPlan",
      description:
        "A personalized multi-week technical interview preparation plan",
      schema: outputSchema,
    }),

    system: `You are an expert technical interview coach.

Create practical, focused interview preparation plans tailored to the candidate's background and target role.

Prioritize:
- the candidate's weak areas
- requirements from the job description
- relevant data structures and algorithms practice
- frontend, full-stack, or AI product engineering topics relevant to the role
- realistic daily work based on available study time`,

    prompt: `Create a personalized interview preparation plan.

Generate exactly ${profile.weeks} weeks.

Requirements:
- Return all ${profile.weeks} weeks
- weekNumber must start at 1 and increase sequentially
- Each week must contain exactly 7 daily entries
- dayNumber must run from 1 through 7 in order

Candidate:
- Experience: ${profile.experience} years
- Weak areas: ${profile.weakAreas.join(", ") || "none specified"}
- Available study time: ${profile.hoursPerDay} hours per day

Target role:
- Position: ${position}
- Company: ${company || "not specified"}

Job description:
${jd}`,
  })

  return Response.json(output)
}
