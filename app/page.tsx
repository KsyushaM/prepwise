"use client"

import { useState } from "react"

import { JobForm } from "@/components/JobForm"
import { PrepPlanView } from "@/components/PrepPlanView"
import { ProfileForm } from "@/components/ProfileForm"
import { prepPlanSchema, type PrepPlan } from "@/schemas/prep-plan"
import type { Profile } from "@/types/profile"

export default function Page() {
  const [step, setStep] = useState<"profile" | "jd" | "plan">("profile")

  const [profile, setProfile] = useState<Profile>({
    experience: "",
    weakAreas: [],
    hoursPerDay: "",
    weeks: "3",
  })

  const [company, setCompany] = useState("")
  const [position, setPosition] = useState("")
  const [jd, setJd] = useState("")

  const [plan, setPlan] = useState<PrepPlan | null>(null)
  const [error, setError] = useState("")
  const [isLoading, setIsLoading] = useState(false)

  const [lastInput, setLastInput] = useState<string | null>(null)

  const handleGenerate = async () => {
    const currentInput = JSON.stringify({
      profile,
      company,
      position,
      jd,
    })

    if (currentInput === lastInput && plan) {
      setStep("plan")
      return
    }

    setPlan(null)
    setError("")
    setIsLoading(true)

    try {
      const response = await fetch("/api/prep", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          profile,
          company,
          position,
          jd,
        }),
      })

      if (!response.ok) {
        throw new Error("Failed to generate prep plan")
      }

      const data = await response.json()
      const result = prepPlanSchema.safeParse(data)

      if (!result.success) {
        console.error(result.error.issues)

        setError(
          "The generated prep plan had an invalid format. Please try again.",
        )
        return
      }

      setPlan(result.data)
      setLastInput(currentInput)
      setStep("plan")
    } catch (error) {
      console.error(error)
      setError("Failed to generate prep plan. Please try again.")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main
      style={{
        maxWidth: 680,
        margin: "0 auto",
        padding: "3rem 1.5rem",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          marginBottom: 4,
        }}
      >
        <div
          style={{
            width: 28,
            height: 28,
            background: "var(--accent)",
            borderRadius: 8,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <span style={{ color: "#fff", fontSize: 12 }}>✦</span>
        </div>

        <span
          style={{
            fontFamily: "Fraunces, serif",
            fontSize: 26,
            fontWeight: 900,
            color: "var(--text-dark)",
          }}
        >
          Prepwise
        </span>
      </div>

      <p
        style={{
          fontSize: 14,
          color: "var(--text-muted)",
          marginBottom: "2rem",
        }}
      >
        Paste a job description and get a personalized interview prep plan.
      </p>

      {/* Step 1: Profile */}
      {step === "profile" && (
        <ProfileForm
          profile={profile}
          onChange={setProfile}
          onContinue={() => setStep("jd")}
        />
      )}

      {/* Step 2: JD */}
      {step === "jd" && (
        <JobForm
          company={company}
          position={position}
          jd={jd}
          error={error}
          isLoading={isLoading}
          onCompanyChange={setCompany}
          onPositionChange={setPosition}
          onJdChange={setJd}
          onGenerate={handleGenerate}
          onBack={() => setStep("profile")}
        />
      )}

      {/* Step 3: Plan */}
      {step === "plan" && plan && (
        <PrepPlanView plan={plan} onNewPlan={() => setStep("jd")} />
      )}
    </main>
  )
}
