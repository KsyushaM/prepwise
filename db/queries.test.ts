import { afterEach, describe, expect, it, vi } from "vitest"

import { getDb } from "@/db"
import { savePrepPlan } from "@/db/queries"

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("database configuration", () => {
  it.each([undefined, "", "   "])(
    "rejects a missing or blank DATABASE_URL (%s)",
    (value) => {
      vi.stubEnv("DATABASE_URL", value)

      expect(() => getDb()).toThrow(
        "DATABASE_URL is required to access PostgreSQL",
      )
    },
  )
})

describe("savePrepPlan", () => {
  it("rejects invalid output before accessing the database", async () => {
    vi.stubEnv("DATABASE_URL", undefined)

    await expect(savePrepPlan(1, { role: "Engineer" })).rejects.toMatchObject({
      name: "ZodError",
    })
  })
})
