import { anthropic } from "@ai-sdk/anthropic"
import { generateText, Output } from "ai"
import { z } from "zod"

import { createJob, savePrepPlan } from "@/db/queries"
import { describeGenerationFailure } from "@/lib/generation-failure"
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
  let input: z.infer<typeof prepRequestSchema>

  try {
    input = prepRequestSchema.parse(await req.json())
  } catch {
    return Response.json(
      {
        code: "INVALID_REQUEST",
        error: "Please check your job details and profile.",
      },
      { status: 400 },
    )
  }

  const { profile, company, position, jd } = input

  let job: Awaited<ReturnType<typeof createJob>>

  try {
    job = await createJob({ role: position, company, description: jd })
  } catch {
    console.error("Failed to save the submitted job")
    return Response.json(
      {
        code: "JOB_SAVE_FAILED",
        error: "Could not save your job. Please try again.",
      },
      { status: 503 },
    )
  }

  const outputSchema = prepPlanSchema.extend({
    weeks: z
      .array(prepWeekSchema)
      .length(profile.weeks)
      .describe(
        `Exactly ${profile.weeks} sequential weeks of interview preparation`,
      ),
  })

  let output: unknown
  const generationStartedAt = Date.now()
  let generationDetails: {
    finishReason?: string
    outputTokens?: number
    providerRequestId?: string
  } = {}

  try {
    const result = await generateText({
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
    generationDetails = {
      finishReason: result.finishReason,
      outputTokens: result.usage?.outputTokens,
      providerRequestId: result.response?.id,
    }
    output = result.output
  } catch (error) {
    const failure = describeGenerationFailure(error)
    // Log metadata only: SDK errors can contain the full prompt and AI output.
    console.error("Prep plan generation failed", {
      ...Object.fromEntries(
        Object.entries(failure.diagnostics).filter(([, value]) => value !== undefined),
      ),
      ...generationDetails,
      code: failure.body.code,
      jobId: job.id,
      weeks: profile.weeks,
      durationMs: Date.now() - generationStartedAt,
    })
    return Response.json(failure.body, { status: failure.status })
  }

  const validatedPlan = outputSchema.safeParse(output)

  if (!validatedPlan.success) {
    console.error("Prep plan validation failed", {
      ...generationDetails,
      jobId: job.id,
      weeks: profile.weeks,
      durationMs: Date.now() - generationStartedAt,
      issues: validatedPlan.error.issues.map(({ code, path }) => ({ code, path })),
    })
    return Response.json(
      {
        code: "INVALID_PLAN",
        error: "The generated prep plan had an invalid format. Please try again.",
      },
      { status: 502 },
    )
  }

  try {
    const savedPlan = await savePrepPlan(job.id, validatedPlan.data)

    return Response.json(
      { id: savedPlan.id, jobId: savedPlan.jobId, plan: savedPlan.content },
      { status: 201 },
    )
  } catch {
    console.error("Failed to save the generated prep plan")
    return Response.json(
      {
        code: "PLAN_SAVE_FAILED",
        error: "Your prep plan could not be saved. Please try again.",
      },
      { status: 503 },
    )
  }
}
