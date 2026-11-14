import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { APICallError, generateText } from "ai"

import { POST } from "@/app/api/prep/route"
import { createJob, savePrepPlan } from "@/db/queries"

vi.mock("ai", async (importOriginal) => ({
  ...await importOriginal<typeof import("ai")>(),
  generateText: vi.fn(),
  Output: { object: vi.fn() },
}))

vi.mock("@ai-sdk/anthropic", () => ({ anthropic: vi.fn() }))
vi.mock("@/db/queries", () => ({
  createJob: vi.fn(),
  savePrepPlan: vi.fn(),
}))

const input = {
  profile: {
    experience: "1-3",
    weakAreas: ["Frontend"],
    hoursPerDay: "1",
    weeks: "1",
  },
  company: "Acme",
  position: "Frontend Engineer",
  jd: "Build accessible React applications",
}

const plan = {
  role: input.position,
  company: input.company,
  weeks: [
    {
      weekNumber: 1,
      label: "Foundations",
      dsa: { topic: "Arrays", problems: ["Two Sum"] },
      frontend: { topic: "React", focus: ["Components"] },
      daily: Array.from({ length: 7 }, (_, index) => ({
        dayNumber: index + 1,
        topic: "React practice",
        tasks: "Build an accessible component",
      })),
    },
  ],
}

function request(body: unknown = input) {
  return new Request("http://localhost/api/prep", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

// The route only consumes output; other SDK result fields are irrelevant here.
function generatedOutput(output: unknown) {
  vi.mocked(generateText).mockResolvedValue(
    { output } as Awaited<ReturnType<typeof generateText>>,
  )
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(console, "error").mockImplementation(() => {})
  vi.mocked(createJob).mockResolvedValue({
    id: 12,
    role: input.position,
    company: input.company,
    description: input.jd,
    createdAt: new Date(),
  })
  generatedOutput(plan)
  vi.mocked(savePrepPlan).mockResolvedValue({
    id: 34,
    jobId: 12,
    content: plan,
    createdAt: new Date(),
  })
})

afterEach(() => vi.restoreAllMocks())

describe("POST /api/prep", () => {
  it("saves the job before generation and links the validated plan to it", async () => {
    vi.mocked(generateText).mockImplementationOnce(async () => {
      expect(createJob).toHaveBeenCalledWith({
        role: input.position,
        company: input.company,
        description: input.jd,
      })
      expect(savePrepPlan).not.toHaveBeenCalled()
      return { output: plan } as Awaited<ReturnType<typeof generateText>>
    })

    const response = await POST(request())

    expect(savePrepPlan).toHaveBeenCalledExactlyOnceWith(12, plan)
    expect(response.status).toBe(201)
    expect(await response.json()).toEqual({ id: 34, jobId: 12, plan })
  })

  it.each([
    {},
    { ...input, position: "" },
    { ...input, profile: { ...input.profile, weeks: "5" } },
  ])(
    "rejects invalid input without database writes or generation",
    async (body) => {
      const response = await POST(request(body))

      expect(response.status).toBe(400)
      expect(await response.json()).toMatchObject({ code: "INVALID_REQUEST" })
      expect(createJob).not.toHaveBeenCalled()
      expect(generateText).not.toHaveBeenCalled()
      expect(savePrepPlan).not.toHaveBeenCalled()
    },
  )

  it("handles malformed JSON without creating a job", async () => {
    const response = await POST(
      new Request("http://localhost/api/prep", {
        method: "POST",
        body: "{",
      }),
    )

    expect(response.status).toBe(400)
    expect(createJob).not.toHaveBeenCalled()
  })

  it("does not generate when saving the job fails", async () => {
    vi.mocked(createJob).mockRejectedValue(new Error("database unavailable"))

    const response = await POST(request())

    expect(response.status).toBe(503)
    expect(await response.json()).toMatchObject({ code: "JOB_SAVE_FAILED" })
    expect(generateText).not.toHaveBeenCalled()
    expect(savePrepPlan).not.toHaveBeenCalled()
  })

  it("does not save a plan when the AI SDK rejects generation or validation", async () => {
    vi.mocked(generateText).mockRejectedValue(
      new Error("provider or output failure"),
    )

    const response = await POST(request())

    expect(response.status).toBe(502)
    expect(await response.json()).toMatchObject({ code: "GENERATION_FAILED" })
    expect(createJob).toHaveBeenCalledOnce()
    expect(savePrepPlan).not.toHaveBeenCalled()
  })

  it.each([
    undefined,
    { role: "Engineer" },
    { ...plan, weeks: [] },
    { ...plan, weeks: [plan.weeks[0], plan.weeks[0]] },
    { ...plan, weeks: [{ ...plan.weeks[0], daily: [] }] },
  ])("does not persist invalid or incomplete output", async (output) => {
    generatedOutput(output)

    const response = await POST(request())

    expect(response.status).toBe(502)
    expect(await response.json()).toMatchObject({ code: "INVALID_PLAN" })
    expect(createJob).toHaveBeenCalledOnce()
    expect(savePrepPlan).not.toHaveBeenCalled()
    expect(console.error).toHaveBeenCalledWith(
      "Prep plan validation failed",
      expect.objectContaining({ jobId: 12, weeks: 1, issues: expect.any(Array) }),
    )
  })

  it("returns an actionable provider error and logs safe diagnostic metadata", async () => {
    vi.mocked(generateText).mockRejectedValue(new APICallError({
      message: "private provider message",
      url: "https://example.test/messages",
      requestBodyValues: { prompt: "private prompt" },
      responseBody: "private response body",
      responseHeaders: { "request-id": "req-test" },
      statusCode: 429,
    }))

    const response = await POST(request())

    expect(response.status).toBe(429)
    expect(await response.json()).toMatchObject({ code: "AI_RATE_LIMITED" })
    expect(console.error).toHaveBeenCalledWith(
      "Prep plan generation failed",
      expect.objectContaining({
        jobId: 12,
        weeks: 1,
        statusCode: 429,
        providerRequestId: "req-test",
        durationMs: expect.any(Number),
      }),
    )
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("private")
    expect(savePrepPlan).not.toHaveBeenCalled()
  })

  it("returns a save failure instead of reporting an unsaved plan as successful", async () => {
    vi.mocked(savePrepPlan).mockRejectedValue(
      new Error("private connection details"),
    )

    const response = await POST(request())
    const body = await response.json()

    expect(response.status).toBe(503)
    expect(body).toEqual({
      code: "PLAN_SAVE_FAILED",
      error: "Your prep plan could not be saved. Please try again.",
    })
    expect(body).not.toHaveProperty("plan")
    expect(body).not.toHaveProperty("id")
  })
})
