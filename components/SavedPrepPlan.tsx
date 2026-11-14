"use client"

import { useEffect, useState } from "react"

import { PrepPlanView } from "@/components/PrepPlanView"
import { loadPrepPlan, type SavedPrepPlan as SavedPlan } from "@/lib/prep-api"

type SavedPrepPlanProps = {
  id: string
  initialPlan: SavedPlan | null
  onNewPlan: () => void
}

export function SavedPrepPlan({ id, initialPlan, onNewPlan }: SavedPrepPlanProps) {
  const [record, setRecord] = useState(initialPlan)
  const [error, setError] = useState("")
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (initialPlan) return

    const controller = new AbortController()

    loadPrepPlan(id, controller.signal)
      .then((savedPlan) => {
        if (!controller.signal.aborted) setRecord(savedPlan)
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setError(
            failure instanceof Error
              ? failure.message
              : "Could not load your saved prep plan. Please try again.",
          )
        }
      })

    return () => controller.abort()
  }, [id, initialPlan, attempt])

  if (record) {
    return <PrepPlanView plan={record.plan} onNewPlan={onNewPlan} />
  }

  if (error) {
    return (
      <div className="pw-card">
        <p role="alert" style={{ marginBottom: 16 }}>{error}</p>
        <div style={{ display: "flex", gap: 12 }}>
          <button
            className="pw-btn"
            onClick={() => {
              setError("")
              setAttempt((previous) => previous + 1)
            }}
          >
            Try again
          </button>
          <button className="pw-btn" onClick={onNewPlan}>Create a new plan</button>
        </div>
      </div>
    )
  }

  return <p role="status">Loading your saved prep plan…</p>
}
