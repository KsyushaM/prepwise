import { describe, expect, it } from "vitest"

import { prepPlanSchema, prepWeekSchema } from "@/schemas/prep-plan"

function validDailyPlan() {
  return Array.from({ length: 7 }, (_, index) => ({
    dayNumber: index + 1,
    topic: `Topic ${index + 1}`,
    tasks: `Tasks for day ${index + 1}`,
  }))
}

function validWeek() {
  return {
    weekNumber: 1,
    label: "Foundations",
    dsa: {
      topic: "Arrays",
      problems: ["Two Sum", "Best Time to Buy and Sell Stock"],
    },
    frontend: {
      topic: "React basics",
      focus: ["Components", "Props"],
    },
    daily: validDailyPlan(),
  }
}

function validPlan() {
  return {
    role: "Frontend Engineer",
    company: "Acme",
    weeks: [validWeek()],
  }
}

describe("prepWeekSchema", () => {
  it("accepts a well-formed week", () => {
    const result = prepWeekSchema.safeParse(validWeek())

    expect(result.success).toBe(true)

    if (result.success) {
      expect(result.data.weekNumber).toBe(1)
      expect(result.data.daily).toHaveLength(7)
    }
  })

  it("rejects a non-number weekNumber", () => {
    const result = prepWeekSchema.safeParse({
      ...validWeek(),
      weekNumber: "1",
    })

    expect(result.success).toBe(false)
  })

  it("rejects week instead of weekNumber", () => {
    const { weekNumber, ...week } = validWeek()

    const result = prepWeekSchema.safeParse({
      ...week,
      week: weekNumber,
    })

    expect(result.success).toBe(false)
  })

  it("rejects a dsa.problems array with non-string entries", () => {
    const week = validWeek()

    const result = prepWeekSchema.safeParse({
      ...week,
      dsa: {
        ...week.dsa,
        problems: [1],
      },
    })

    expect(result.success).toBe(false)
  })

  it("rejects a daily entry missing required fields", () => {
    const daily = validDailyPlan()

    daily[0] = {
      dayNumber: 1,
      topic: "Arrays",
    } as (typeof daily)[number]

    const result = prepWeekSchema.safeParse({
      ...validWeek(),
      daily,
    })

    expect(result.success).toBe(false)
  })

  it("rejects fewer than 7 daily entries", () => {
    const result = prepWeekSchema.safeParse({
      ...validWeek(),
      daily: validDailyPlan().slice(0, 6),
    })

    expect(result.success).toBe(false)
  })

  it("rejects more than 7 daily entries", () => {
    const result = prepWeekSchema.safeParse({
      ...validWeek(),
      daily: [
        ...validDailyPlan(),
        {
          dayNumber: 7,
          topic: "Extra",
          tasks: "Extra tasks",
        },
      ],
    })

    expect(result.success).toBe(false)
  })

  it("rejects a dayNumber below 1", () => {
    const daily = validDailyPlan()
    daily[0] = {
      ...daily[0],
      dayNumber: 0,
    }

    const result = prepWeekSchema.safeParse({
      ...validWeek(),
      daily,
    })

    expect(result.success).toBe(false)
  })

  it("rejects a dayNumber above 7", () => {
    const daily = validDailyPlan()
    daily[6] = {
      ...daily[6],
      dayNumber: 8,
    }

    const result = prepWeekSchema.safeParse({
      ...validWeek(),
      daily,
    })

    expect(result.success).toBe(false)
  })

  it("rejects a missing frontend field", () => {
    const { frontend, ...weekWithoutFrontend } = validWeek()

    const result = prepWeekSchema.safeParse(weekWithoutFrontend)

    expect(result.success).toBe(false)
  })
})

describe("prepPlanSchema", () => {
  it("accepts a well-formed plan", () => {
    const result = prepPlanSchema.safeParse(validPlan())

    expect(result.success).toBe(true)

    if (result.success) {
      expect(result.data.role).toBe("Frontend Engineer")
      expect(result.data.company).toBe("Acme")
      expect(result.data.weeks).toHaveLength(1)
    }
  })

  it("accepts a null company", () => {
    const result = prepPlanSchema.safeParse({
      ...validPlan(),
      company: null,
    })

    expect(result.success).toBe(true)
  })

  it("rejects a missing company field", () => {
    const { company, ...planWithoutCompany } = validPlan()

    const result = prepPlanSchema.safeParse(planWithoutCompany)

    expect(result.success).toBe(false)
  })

  it("rejects an undefined company", () => {
    const result = prepPlanSchema.safeParse({
      ...validPlan(),
      company: undefined,
    })

    expect(result.success).toBe(false)
  })

  it("accepts an empty weeks array", () => {
    const result = prepPlanSchema.safeParse({
      ...validPlan(),
      weeks: [],
    })

    expect(result.success).toBe(true)
  })

  it("rejects a weeks array containing a malformed week", () => {
    const result = prepPlanSchema.safeParse({
      ...validPlan(),
      weeks: [
        {
          ...validWeek(),
          label: 42,
        },
      ],
    })

    expect(result.success).toBe(false)
  })

  it("rejects a non-string role", () => {
    const result = prepPlanSchema.safeParse({
      ...validPlan(),
      role: 123,
    })

    expect(result.success).toBe(false)
  })

  it("rejects a completely empty object", () => {
    const result = prepPlanSchema.safeParse({})

    expect(result.success).toBe(false)
  })
})
