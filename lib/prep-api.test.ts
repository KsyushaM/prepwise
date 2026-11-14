import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { generatePrepPlan, loadPrepPlan } from "@/lib/prep-api"

const input = {
  profile: { experience: "1-3", weakAreas: [], hoursPerDay: "1", weeks: "1" },
  company: "Acme",
  position: "Engineer",
  jd: "Build React applications",
}

const savedPlan = {
  id: 34,
  jobId: 12,
  plan: {
    role: "Engineer",
    company: "Acme",
    weeks: [{
      weekNumber: 1,
      label: "Foundations",
      dsa: { topic: "Arrays", problems: ["Two Sum"] },
      frontend: { topic: "React", focus: ["Components"] },
      daily: Array.from({ length: 7 }, (_, index) => ({
        dayNumber: index + 1,
        topic: "React",
        tasks: "Build a component",
      })),
    }],
  },
}

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal("fetch", fetchMock)
})

afterEach(() => vi.unstubAllGlobals())

describe("generatePrepPlan", () => {
  it("submits the profile and job and consumes the saved response", async () => {
    fetchMock.mockResolvedValue(Response.json(savedPlan, { status: 201 }))

    await expect(generatePrepPlan(input)).resolves.toEqual(savedPlan)
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith("/api/prep", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    })
  })

  it("surfaces persistence errors so the form can stay visible", async () => {
    fetchMock.mockResolvedValue(Response.json({
      code: "PLAN_SAVE_FAILED",
      error: "Your prep plan could not be saved. Please try again.",
    }, { status: 503 }))

    await expect(generatePrepPlan(input)).rejects.toThrow(
      "Your prep plan could not be saved. Please try again.",
    )
  })

  it.each([
    savedPlan.plan,
    { ...savedPlan, id: undefined },
    { ...savedPlan, jobId: 0 },
    { ...savedPlan, plan: { role: "Engineer" } },
  ])("rejects malformed successful responses", async (body) => {
    fetchMock.mockResolvedValue(Response.json(body))

    await expect(generatePrepPlan(input)).rejects.toThrow("invalid format")
  })

  it("handles a non-JSON server error with a useful message", async () => {
    fetchMock.mockResolvedValue(new Response("Bad gateway", { status: 502 }))

    await expect(generatePrepPlan(input)).rejects.toThrow(
      "Failed to generate prep plan. Please try again.",
    )
  })

  it("rejects network failures without producing a saved record", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"))

    await expect(generatePrepPlan(input)).rejects.toThrow("Failed to fetch")
  })
})

describe("loadPrepPlan", () => {
  it("retrieves the URL's plan from the server without caching", async () => {
    const { signal } = new AbortController()
    fetchMock.mockResolvedValue(Response.json(savedPlan))

    await expect(loadPrepPlan("34", signal)).resolves.toEqual(savedPlan)
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith("/api/prep/34", {
      signal,
      cache: "no-store",
    })
  })

  it.each(["", "0", "abc", "1/2", "2147483648"])(
    "rejects invalid link ID %j without fetching",
    async (id) => {
      await expect(loadPrepPlan(id, new AbortController().signal)).rejects.toThrow(
        "This prep plan link is invalid.",
      )
      expect(fetchMock).not.toHaveBeenCalled()
    },
  )

  it("surfaces a missing-plan error", async () => {
    fetchMock.mockResolvedValue(Response.json({
      code: "PLAN_NOT_FOUND",
      error: "This prep plan could not be found.",
    }, { status: 404 }))

    await expect(loadPrepPlan("34", new AbortController().signal)).rejects.toThrow(
      "This prep plan could not be found.",
    )
  })

  it("allows retrying a failed retrieval", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({
      error: "Could not load your saved prep plan. Please try again.",
    }, { status: 503 })).mockResolvedValueOnce(Response.json(savedPlan))

    await expect(loadPrepPlan("34", new AbortController().signal)).rejects.toThrow(
      "Could not load your saved prep plan.",
    )
    await expect(loadPrepPlan("34", new AbortController().signal)).resolves.toEqual(savedPlan)
  })

  it("rejects a response for a different plan", async () => {
    fetchMock.mockResolvedValue(Response.json({ ...savedPlan, id: 35 }))

    await expect(loadPrepPlan("34", new AbortController().signal)).rejects.toThrow(
      "did not match this link",
    )
  })
})
