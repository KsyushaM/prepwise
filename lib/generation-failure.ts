import {
  APICallError,
  NoObjectGeneratedError,
  NoOutputGeneratedError,
  RetryError,
} from "ai"

export function describeGenerationFailure(error: unknown) {
  const failure = RetryError.isInstance(error) ? error.lastError : error
  const apiError = APICallError.isInstance(failure) ? failure : null
  const outputError = NoObjectGeneratedError.isInstance(failure) ? failure : null
  const errorName = failure instanceof Error ? failure.name : "UnknownError"
  const diagnostics = {
    errorName,
    wrapperName: error instanceof Error ? error.name : "UnknownError",
    attempts: RetryError.isInstance(error) ? error.errors.length : undefined,
    statusCode: apiError?.statusCode,
    providerRequestId:
      apiError?.responseHeaders?.["request-id"] ?? outputError?.response?.id,
    finishReason: outputError?.finishReason,
    outputTokens: outputError?.usage?.outputTokens,
    causeName:
      failure instanceof Error && failure.cause instanceof Error
        ? failure.cause.name
        : undefined,
  }

  if (apiError?.statusCode === 429) {
    return {
      diagnostics,
      status: 429,
      body: {
        code: "AI_RATE_LIMITED",
        error: "The AI service is receiving too many requests. Please wait a moment and try again.",
      },
    }
  }

  if (
    errorName === "AbortError" ||
    errorName === "TimeoutError" ||
    apiError?.statusCode === 408 ||
    apiError?.statusCode === 504
  ) {
    return {
      diagnostics,
      status: 504,
      body: {
        code: "GENERATION_TIMEOUT",
        error: "Plan generation took too long. Please try again.",
      },
    }
  }

  if (outputError || NoOutputGeneratedError.isInstance(failure)) {
    return {
      diagnostics,
      status: 502,
      body: {
        code: "INVALID_PLAN",
        error: "The AI did not return a complete, valid prep plan. Please try again.",
      },
    }
  }

  return {
    diagnostics,
    status: 502,
    body: {
      code: "GENERATION_FAILED",
      error: "The AI service could not generate your prep plan. Please try again.",
    },
  }
}
