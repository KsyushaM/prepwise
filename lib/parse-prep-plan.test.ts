import { describe, expect, it } from "vitest"
import { parsePrepPlan } from "@/lib/parse-prep-plan"

function validPlan() {
  return {
    role: "Frontend Engineer",
    company: "Acme",
    weeks: [
      {
        weekNumber: 1,
        label: "Foundations",
        dsa: {
          topic: "Arrays",
          problems: ["Two Sum"],
        },
        frontend: {
          topic: "React basics",
          focus: ["Components"],
        },
        daily: [
          {
            day: "Monday",
            topic: "Arrays",
            tasks: "Solve 3 problems",
          },
        ],
      },
    ],
  }
}

describe("parsePrepPlan", () => {
  it("parses a plain JSON completion into a successful result", () => {
    const plan = validPlan()
    const result = parsePrepPlan(JSON.stringify(plan))

    expect(result.success).toBe(true)

    if (result.success) {
      expect(result.data).toEqual(plan)
    }
  })

  it("strips a ```json fenced code block before parsing", () => {
    const plan = validPlan()
    const completion = `\`\`\`json
${JSON.stringify(plan)}
\`\`\``

    const result = parsePrepPlan(completion)

    expect(result.success).toBe(true)

    if (result.success) {
      expect(result.data).toEqual(plan)
    }
  })

  it("strips a fenced code block without the json language tag", () => {
    const completion = `\`\`\`
${JSON.stringify(validPlan())}
\`\`\``

    const result = parsePrepPlan(completion)

    expect(result.success).toBe(true)
  })

  it("trims surrounding whitespace", () => {
    const result = parsePrepPlan(
      `   ${JSON.stringify(validPlan())}   
`,
    )

    expect(result.success).toBe(true)
  })

  it("returns a failed result when the JSON is valid but does not match the schema", () => {
    const result = parsePrepPlan(
      JSON.stringify({
        role: "Frontend Engineer",
      }),
    )

    expect(result.success).toBe(false)
  })

  it("rejects AI output using week instead of weekNumber", () => {
    const plan = validPlan()

    const malformedPlan = {
      ...plan,
      weeks: [
        {
          ...plan.weeks[0],
          weekNumber: undefined,
          week: 1,
        },
      ],
    }

    const result = parsePrepPlan(JSON.stringify(malformedPlan))

    expect(result.success).toBe(false)
  })

  it("throws when the completion is not valid JSON", () => {
    expect(() => parsePrepPlan("not json")).toThrow()
  })
})
