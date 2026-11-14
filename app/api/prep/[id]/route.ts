import { getPrepPlanById } from "@/db/queries"

const headers = { "Cache-Control": "no-store" }

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const planId = Number(id)

  // IDs use PostgreSQL serial, a positive signed 32-bit integer.
  if (!/^[1-9]\d*$/.test(id) || !Number.isInteger(planId) || planId > 2147483647) {
    return Response.json(
      { code: "INVALID_PLAN_ID", error: "Please provide a valid prep plan ID." },
      { status: 400, headers },
    )
  }

  try {
    const savedPlan = await getPrepPlanById(planId)

    if (!savedPlan) {
      return Response.json(
        { code: "PLAN_NOT_FOUND", error: "This prep plan could not be found." },
        { status: 404, headers },
      )
    }

    return Response.json(
      { id: savedPlan.id, jobId: savedPlan.jobId, plan: savedPlan.content },
      { headers },
    )
  } catch {
    console.error("Failed to retrieve the saved prep plan")
    return Response.json(
      {
        code: "PLAN_LOAD_FAILED",
        error: "Could not load your saved prep plan. Please try again.",
      },
      { status: 503, headers },
    )
  }
}
