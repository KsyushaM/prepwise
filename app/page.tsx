"use client"

import { Suspense, useState } from "react"
import { useSearchParams } from "next/navigation"

import { JobForm } from "@/components/JobForm"
import { ProfileForm } from "@/components/ProfileForm"
import { SavedPrepPlan } from "@/components/SavedPrepPlan"
import { generatePrepPlan, type SavedPrepPlan as SavedPlan } from "@/lib/prep-api"
import type { Profile } from "@/types/profile"

export default function Page() {
  return (
    <Suspense fallback={<p role="status">Loading Prepwise…</p>}>
      <Prepwise />
    </Suspense>
  )
}

function Prepwise() {
  const searchParams = useSearchParams()
  const planId = searchParams.get("plan")
  const [step, setStep] = useState<"profile" | "jd">("profile")

  const [profile, setProfile] = useState<Profile>({
    experience: "",
    weakAreas: [],
    hoursPerDay: "",
    weeks: "3",
  })

  const [company, setCompany] = useState("")
  const [position, setPosition] = useState("")
  const [jd, setJd] = useState("")

  const [savedPlan, setSavedPlan] = useState<SavedPlan | null>(null)
  const [error, setError] = useState("")
  const [isLoading, setIsLoading] = useState(false)

  const [lastInput, setLastInput] = useState<string | null>(null)

  const updatePlanUrl = (id: number | null) => {
    const url = new URL(window.location.href)
    if (id === null) url.searchParams.delete("plan")
    else url.searchParams.set("plan", String(id))
    window.history.replaceState(null, "", url.pathname + url.search + url.hash)
  }

  const handleNewPlan = () => {
    updatePlanUrl(null)
    setError("")
    setStep(profile.experience && profile.hoursPerDay ? "jd" : "profile")
  }

  const handleGenerate = async () => {
    if (isLoading) return

    const currentInput = JSON.stringify({
      profile,
      company,
      position,
      jd,
    })

    if (currentInput === lastInput && savedPlan) {
      updatePlanUrl(savedPlan.id)
      return
    }

    setError("")
    setIsLoading(true)

    try {
      const record = await generatePrepPlan({ profile, company, position, jd })

      setSavedPlan(record)
      setLastInput(currentInput)
      updatePlanUrl(record.id)
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Failed to generate prep plan. Please try again.",
      )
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
      {planId === null && step === "profile" && (
        <ProfileForm
          profile={profile}
          onChange={setProfile}
          onContinue={() => setStep("jd")}
        />
      )}

      {/* Step 2: JD */}
      {planId === null && step === "jd" && (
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
      {planId !== null && (
        <SavedPrepPlan
          key={planId}
          id={planId}
          initialPlan={savedPlan && String(savedPlan.id) === planId ? savedPlan : null}
          onNewPlan={handleNewPlan}
        />
      )}
    </main>
  )
}
