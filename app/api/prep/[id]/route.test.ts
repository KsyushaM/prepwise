import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { GET } from "@/app/api/prep/[id]/route"
import { getPrepPlanById } from "@/db/queries"

vi.mock("@/db/queries", () => ({ getPrepPlanById: vi.fn() }))

function retrieve(id: string) {
  return GET(new Request(`http://localhost/api/prep/${encodeURIComponent(id)}`), {
    params: Promise.resolve({ id }),
  })
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(console, "error").mockImplementation(() => {})
})

afterEach(() => vi.restoreAllMocks())

describe("GET /api/prep/[id]", () => {
  it("returns the persisted content and identifiers without caching", async () => {
    const plan = {
      role: "Engineer",
      company: "Acme",
      weeks: [
        {
          weekNumber: 1,
          label: "Foundations",
          dsa: { topic: "Arrays", problems: ["Two Sum"] },
          frontend: { topic: "React", focus: ["Components"] },
          daily: Array.from({ length: 7 }, (_, index) => ({
            dayNumber: index + 1,
            topic: "React",
            tasks: "Build a component",
          })),
        },
      ],
    }
    vi.mocked(getPrepPlanById).mockResolvedValue({
      id: 34,
      jobId: 12,
      content: plan,
      createdAt: new Date(),
    })

    const response = await retrieve("34")

    expect(getPrepPlanById).toHaveBeenCalledExactlyOnceWith(34)
    expect(response.status).toBe(200)
    expect(response.headers.get("Cache-Control")).toBe("no-store")
    expect(await response.json()).toEqual({ id: 34, jobId: 12, plan })
  })

  it.each([
    "",
    "0",
    "-1",
    "1.5",
    "abc",
    "1e2",
    " 1",
    "01",
    "2147483648",
    "9007199254740993",
  ])("rejects invalid ID %j without querying PostgreSQL", async (id) => {
    const response = await retrieve(id)

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ code: "INVALID_PLAN_ID" })
    expect(getPrepPlanById).not.toHaveBeenCalled()
  })

  it("accepts the largest serial ID and returns 404 for a missing record", async () => {
    vi.mocked(getPrepPlanById).mockResolvedValue(null)

    const response = await retrieve("2147483647")

    expect(getPrepPlanById).toHaveBeenCalledExactlyOnceWith(2147483647)
    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({
      code: "PLAN_NOT_FOUND",
      error: "This prep plan could not be found.",
    })
  })

  it("handles database failures without exposing connection details", async () => {
    vi.mocked(getPrepPlanById).mockRejectedValue(
      new Error("private database connection details"),
    )

    const response = await retrieve("34")

    expect(response.status).toBe(503)
    expect(response.headers.get("Cache-Control")).toBe("no-store")
    expect(await response.json()).toEqual({
      code: "PLAN_LOAD_FAILED",
      error: "Could not load your saved prep plan. Please try again.",
    })
  })
})
