import { describe, expect, it } from "vitest"
import {
  APICallError,
  NoObjectGeneratedError,
  NoOutputGeneratedError,
  RetryError,
  type LanguageModelUsage,
} from "ai"

import { describeGenerationFailure } from "@/lib/generation-failure"

function providerError(statusCode: number) {
  return new APICallError({
    message: "private provider message",
    url: "https://example.test/messages",
    requestBodyValues: { prompt: "private job description" },
    responseBody: "private AI output",
    responseHeaders: { "request-id": "req-test-123" },
    statusCode,
  })
}

describe("describeGenerationFailure", () => {
  it("identifies rate limiting after the SDK exhausts its retries", () => {
    const error = providerError(429)
    const failure = describeGenerationFailure(new RetryError({
      message: "private retry message",
      reason: "maxRetriesExceeded",
      errors: [error, error, error],
    }))

    expect(failure.status).toBe(429)
    expect(failure.body.code).toBe("AI_RATE_LIMITED")
    expect(failure.diagnostics).toMatchObject({
      errorName: "AI_APICallError",
      wrapperName: "AI_RetryError",
      attempts: 3,
      statusCode: 429,
      providerRequestId: "req-test-123",
    })
    expect(JSON.stringify(failure)).not.toContain("private")
  })

  it.each([
    new DOMException("private details", "AbortError"),
    new DOMException("private details", "TimeoutError"),
    providerError(408),
    providerError(504),
  ])("identifies request timeouts", (error) => {
    const failure = describeGenerationFailure(error)

    expect(failure.status).toBe(504)
    expect(failure.body.code).toBe("GENERATION_TIMEOUT")
  })

  it("logs finish reason and usage for rejected structured output", () => {
    const failure = describeGenerationFailure(new NoObjectGeneratedError({
      message: "private schema failure",
      text: "private generated output",
      response: { id: "response-test", timestamp: new Date(), modelId: "test" },
      usage: { outputTokens: 4000 } as LanguageModelUsage,
      finishReason: "length",
      cause: new SyntaxError("private parse details"),
    }))

    expect(failure.body.code).toBe("INVALID_PLAN")
    expect(failure.diagnostics).toMatchObject({
      finishReason: "length",
      outputTokens: 4000,
      providerRequestId: "response-test",
      causeName: "SyntaxError",
    })
    expect(JSON.stringify(failure)).not.toContain("private")
  })

  it("identifies missing output", () => {
    expect(describeGenerationFailure(new NoOutputGeneratedError()).body.code)
      .toBe("INVALID_PLAN")
  })

  it.each([providerError(500), new Error("private secret"), null])(
    "returns a safe generic error for other failures",
    (error) => {
      const failure = describeGenerationFailure(error)

      expect(failure.status).toBe(502)
      expect(failure.body.code).toBe("GENERATION_FAILED")
      expect(JSON.stringify(failure)).not.toContain("private")
    },
  )
})
