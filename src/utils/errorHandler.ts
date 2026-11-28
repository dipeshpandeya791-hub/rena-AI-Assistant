import type { AssistantError } from "../types/assistant";
import { sleep } from "./id";

export class HttpError extends Error {
  status: number;
  retryAfterMs?: number;
  constructor(status: number, message: string, retryAfterMs?: number) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.retryAfterMs = retryAfterMs;
  }
}

export class TimeoutError extends Error {
  constructor(message = "The request timed out.") {
    super(message);
    this.name = "TimeoutError";
  }
}

export class SafetyBlockError extends Error {
  constructor(message = "The response was blocked by Gemini's safety filters.") {
    super(message);
    this.name = "SafetyBlockError";
  }
}

export function isAbortError(e: unknown): boolean {
  return (
    (typeof DOMException !== "undefined" && e instanceof DOMException && e.name === "AbortError") ||
    (e instanceof Error && e.name === "AbortError")
  );
}

/** Turn any thrown value into an error the UI can show, with a concrete recovery step. */
export function classifyError(e: unknown): AssistantError {
  if (isAbortError(e)) {
    return { kind: "aborted", message: "Generation stopped.", recovery: "Send a new message to continue.", retryable: false };
  }
  if (e instanceof TimeoutError) {
    return {
      kind: "timeout",
      message: "Gemini took too long to answer.",
      recovery: "Check your connection, then tap Retry.",
      retryable: true
    };
  }
  if (e instanceof SafetyBlockError) {
    return {
      kind: "safety",
      message: "Gemini declined to answer this prompt.",
      recovery: "Rephrase the request or remove sensitive details, then send it again.",
      retryable: false
    };
  }
  if (e instanceof HttpError) {
    const s = e.status;
    const text = e.message || "";
    if (s === 429) {
      return {
        kind: "rate_limit",
        message: "You've hit the free-tier rate limit.",
        recovery: "Wait a minute, then tap Retry. Switching to a lighter model also helps.",
        retryable: true,
        status: s
      };
    }
    if (s === 401 || s === 403 || (s === 400 && /api key|api_key/i.test(text))) {
      if (s === 403 && /location|region|country/i.test(text)) {
        return {
          kind: "bad_request",
          message: "Gemini isn't available from your current location.",
          recovery: "Try a different network or check Google AI Studio's supported regions.",
          retryable: false,
          status: s
        };
      }
      return {
        kind: "invalid_key",
        message: "Google rejected the API key.",
        recovery: "Open Settings, paste a valid key from Google AI Studio, and try again.",
        retryable: false,
        status: s
      };
    }
    if (s === 400 || s === 404 || s === 413 || s === 422) {
      return {
        kind: "bad_request",
        message: s === 413 ? "The request is too large." : "Gemini couldn't read that request.",
        recovery: s === 413 ? "Remove an attachment or shorten the message and send it again." : "Shorten the message or remove attachments, then send it again.",
        retryable: false,
        status: s
      };
    }
    if (s >= 500) {
      return {
        kind: "server",
        message: "Gemini is having trouble right now.",
        recovery: "Tap Retry in a moment.",
        retryable: true,
        status: s
      };
    }
    return { kind: "unknown", message: `Unexpected response (${s}).`, recovery: "Tap Retry. If it keeps happening, restart the app.", retryable: true, status: s };
  }
  if (e instanceof TypeError) {
    return {
      kind: "network",
      message: "Can't reach Gemini.",
      recovery: "Check that you're online, then tap Retry. Your message is saved.",
      retryable: true
    };
  }
  return {
    kind: "unknown",
    message: e instanceof Error && e.message ? e.message : "Something went wrong.",
    recovery: "Tap Retry. If it keeps happening, restart the app.",
    retryable: true
  };
}

export interface RetryOptions {
  /** Retries after the first attempt. Default 3. */
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  signal?: AbortSignal;
  shouldRetry?: (e: unknown) => boolean;
  onRetry?: (attempt: number, delayMs: number, error: AssistantError) => void;
}

/** Run `fn`, retrying retryable failures with exponential backoff and jitter (honours Retry-After). */
export async function withRetry<T>(fn: (attempt: number) => Promise<T>, opts: RetryOptions = {}): Promise<T> {
  const maxRetries = opts.maxRetries ?? 3;
  const base = opts.baseDelayMs ?? 700;
  const maxDelay = opts.maxDelayMs ?? 8000;
  let attempt = 0;
  for (;;) {
    try {
      return await fn(attempt);
    } catch (e) {
      if (isAbortError(e) || opts.signal?.aborted) throw e;
      const info = classifyError(e);
      const allowed = opts.shouldRetry ? opts.shouldRetry(e) : info.retryable;
      if (!allowed || attempt >= maxRetries) throw e;
      const hinted = e instanceof HttpError ? e.retryAfterMs : undefined;
      const delay = Math.min(maxDelay, hinted ?? base * 2 ** attempt) + Math.floor(Math.random() * 250);
      attempt += 1;
      opts.onRetry?.(attempt, delay, info);
      await sleep(delay, opts.signal);
    }
  }
}
