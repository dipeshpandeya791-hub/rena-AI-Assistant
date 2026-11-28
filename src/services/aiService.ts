import { MODES } from "../config/modes";
import type { Attachment, ChatMessage, ModeId } from "../types/assistant";
import { HttpError, SafetyBlockError, TimeoutError, classifyError, isAbortError, withRetry } from "../utils/errorHandler";

const API_BASE = "https://generativelanguage.googleapis.com/v1beta";

export const DEFAULT_MODEL: string = import.meta.env.VITE_GEMINI_MODEL || "gemini-2.5-flash";
export const FOLLOW_UP_MODEL = "gemini-2.5-flash-lite";

export const LIMITS = {
  maxChars: 8000,
  maxAttachments: 4,
  maxAttachmentBytes: 4 * 1024 * 1024,
  maxTotalBytes: 12 * 1024 * 1024,
  historyMessages: 24,
  historyChars: 28000,
  connectTimeoutMs: 20000,
  stallTimeoutMs: 30000
} as const;

interface GeminiPart {
  text?: string;
  inlineData?: { mimeType: string; data: string };
}

interface GeminiContent {
  role: "user" | "model";
  parts: GeminiPart[];
}

export interface Usage {
  promptTokens: number;
  outputTokens: number;
}

export interface StreamOptions {
  apiKey: string;
  model?: string;
  mode: ModeId;
  /** Conversation up to and including the user message being answered. */
  messages: ChatMessage[];
  signal: AbortSignal;
  onChunk: (text: string) => void;
  onFirstToken?: () => void;
  onRetry?: (attempt: number, delayMs: number) => void;
}

export interface StreamResult {
  text: string;
  usage: Usage;
  model: string;
  finishReason?: string;
}

/** Rough local estimate (about 4 characters per token). Used when the API gives no usage numbers. */
export function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

/** Returns a human-readable problem, or null when the input is fine to send. */
export function validateInput(text: string, attachments: Attachment[]): string | null {
  const trimmed = text.trim();
  if (!trimmed && attachments.length === 0) return "Type a message or attach a file first.";
  if (trimmed.length > LIMITS.maxChars) {
    return `That message is ${trimmed.length.toLocaleString()} characters. The limit is ${LIMITS.maxChars.toLocaleString()}. Split it into smaller parts.`;
  }
  if (attachments.length > LIMITS.maxAttachments) return `Attach at most ${LIMITS.maxAttachments} files per message.`;
  let total = 0;
  for (const a of attachments) {
    if (a.size > LIMITS.maxAttachmentBytes) {
      return `${a.name} is larger than ${Math.round(LIMITS.maxAttachmentBytes / 1024 / 1024)} MB. Choose a smaller file.`;
    }
    total += a.size;
  }
  if (total > LIMITS.maxTotalBytes) return "Those attachments are too large together. Remove one and try again.";
  return null;
}

function messageToParts(m: ChatMessage, withFiles: boolean): GeminiPart[] {
  const parts: GeminiPart[] = [];
  if (withFiles && m.attachments) {
    for (const a of m.attachments) {
      if (a.data) parts.push({ inlineData: { mimeType: a.mimeType, data: a.data } });
    }
  }
  const text = m.content.trim() || (m.attachments?.length ? "Analyze the attached file(s) and summarize the key points." : "");
  if (text) parts.push({ text });
  return parts;
}

/** Build Gemini `contents`: trims old turns to a budget, skips failed turns and merges same-role neighbours. */
export function buildContents(messages: ChatMessage[]): GeminiContent[] {
  const usable = messages.filter((m) => m.status !== "error" && (m.content.trim() || m.attachments?.length));
  const picked: ChatMessage[] = [];
  let chars = 0;
  for (let i = usable.length - 1; i >= 0 && picked.length < LIMITS.historyMessages; i--) {
    const m = usable[i];
    chars += m.content.length;
    if (chars > LIMITS.historyChars && picked.length > 0) break;
    picked.unshift(m);
  }
  while (picked.length > 0 && picked[0].role !== "user") picked.shift();

  const lastIndex = picked.length - 1;
  const contents: GeminiContent[] = [];
  picked.forEach((m, i) => {
    const role: "user" | "model" = m.role === "user" ? "user" : "model";
    const parts = messageToParts(m, i === lastIndex);
    if (parts.length === 0) return;
    const prev = contents[contents.length - 1];
    if (prev && prev.role === role) prev.parts.push(...parts);
    else contents.push({ role, parts });
  });
  return contents;
}

/** Watchdog that aborts a fetch on connect or stall timeout, and when the caller's signal aborts. */
class Watchdog {
  readonly controller = new AbortController();
  timedOut = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly onExternalAbort: () => void;

  constructor(private readonly external: AbortSignal) {
    this.onExternalAbort = () => this.controller.abort();
    if (external.aborted) this.controller.abort();
    else external.addEventListener("abort", this.onExternalAbort, { once: true });
  }

  arm(ms: number) {
    this.clear();
    this.timer = setTimeout(() => {
      this.timedOut = true;
      this.controller.abort();
    }, ms);
  }

  clear() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  dispose() {
    this.clear();
    this.external.removeEventListener("abort", this.onExternalAbort);
  }
}

async function readHttpError(res: Response): Promise<HttpError> {
  let message = `Request failed (${res.status})`;
  try {
    const raw = await res.text();
    try {
      const parsed = JSON.parse(raw) as { error?: { message?: string } };
      if (parsed.error?.message) message = parsed.error.message;
    } catch {
      if (raw) message = raw.slice(0, 300);
    }
  } catch {
    /* keep default message */
  }
  const retryAfter = Number(res.headers.get("retry-after"));
  return new HttpError(res.status, message, Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : undefined);
}

interface StreamChunk {
  candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
}

/**
 * Stream a reply from Gemini. Retries (max 3, exponential backoff) only happen before the first token
 * arrives, so the user never sees duplicated text. Aborting the signal stops the request immediately.
 */
export async function streamChat(o: StreamOptions): Promise<StreamResult> {
  const model = o.model || DEFAULT_MODEL;
  const cfg = MODES[o.mode];
  const body = JSON.stringify({
    contents: buildContents(o.messages),
    systemInstruction: { parts: [{ text: cfg.systemPrompt }] },
    generationConfig: { temperature: cfg.temperature, maxOutputTokens: 4096 }
  });

  let emitted = false;

  return withRetry(
    async () => {
      const dog = new Watchdog(o.signal);
      let text = "";
      let finishReason: string | undefined;
      const usage: Usage = { promptTokens: 0, outputTokens: 0 };
      try {
        dog.arm(LIMITS.connectTimeoutMs);
        const res = await fetch(`${API_BASE}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": o.apiKey },
          body,
          signal: dog.controller.signal
        });
        if (!res.ok) throw await readHttpError(res);
        if (!res.body) throw new HttpError(502, "Empty response body");

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        for (;;) {
          dog.arm(LIMITS.stallTimeoutMs);
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split(/\r?\n\r?\n/);
          buffer = events.pop() ?? "";
          for (const ev of events) {
            const line = ev.split(/\r?\n/).find((l) => l.startsWith("data:"));
            if (!line) continue;
            let chunk: StreamChunk;
            try {
              chunk = JSON.parse(line.slice(5).trim()) as StreamChunk;
            } catch {
              continue; // ignore a malformed event instead of failing the whole reply
            }
            if (chunk.promptFeedback?.blockReason) throw new SafetyBlockError();
            const cand = chunk.candidates?.[0];
            const piece = (cand?.content?.parts ?? []).map((p) => p.text ?? "").join("");
            if (piece) {
              if (!emitted) {
                emitted = true;
                o.onFirstToken?.();
              }
              text += piece;
              o.onChunk(piece);
            }
            if (cand?.finishReason) finishReason = cand.finishReason;
            if (chunk.usageMetadata) {
              usage.promptTokens = chunk.usageMetadata.promptTokenCount ?? usage.promptTokens;
              usage.outputTokens = chunk.usageMetadata.candidatesTokenCount ?? usage.outputTokens;
            }
          }
        }
        if (!text) {
          if (finishReason === "SAFETY" || finishReason === "BLOCKLIST") throw new SafetyBlockError();
          throw new HttpError(502, "Gemini returned an empty reply");
        }
        if (!usage.outputTokens) usage.outputTokens = estimateTokens(text);
        return { text, usage, model, finishReason };
      } catch (e) {
        if (o.signal.aborted) throw new DOMException("Aborted", "AbortError");
        if (dog.timedOut) throw new TimeoutError();
        throw e;
      } finally {
        dog.dispose();
      }
    },
    {
      signal: o.signal,
      shouldRetry: (e) => !emitted && classifyError(e).retryable,
      onRetry: (attempt, delay) => o.onRetry?.(attempt, delay)
    }
  );
}

/** Ask the API for an exact token count; falls back to the local estimate if the call fails. */
export async function countTokens(apiKey: string, messages: ChatMessage[], model = DEFAULT_MODEL, signal?: AbortSignal): Promise<number> {
  const contents = buildContents(messages);
  try {
    const res = await fetch(`${API_BASE}/models/${encodeURIComponent(model)}:countTokens`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({ contents }),
      signal
    });
    if (!res.ok) throw await readHttpError(res);
    const data = (await res.json()) as { totalTokens?: number };
    if (typeof data.totalTokens === "number") return data.totalTokens;
  } catch (e) {
    if (isAbortError(e)) throw e;
  }
  return estimateTokens(contents.flatMap((c) => c.parts.map((p) => p.text ?? "")).join(" "));
}

/** Suggest up to three short follow-up prompts. Never throws; returns [] on any problem. */
export async function generateFollowUps(apiKey: string, userText: string, answer: string, signal?: AbortSignal): Promise<string[]> {
  const watchdog = new AbortController();
  const timer = setTimeout(() => watchdog.abort(), 10000);
  const onAbort = () => watchdog.abort();
  signal?.addEventListener("abort", onAbort, { once: true });
  try {
    const prompt =
      "Given this exchange, return a JSON array of exactly 3 short follow-up prompts the user might send next " +
      "(max 8 words each, same language as the user, no numbering).\n\n" +
      `User: ${userText.slice(0, 600)}\nAssistant: ${answer.slice(0, 1200)}`;
    const res = await fetch(`${API_BASE}/models/${FOLLOW_UP_MODEL}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.8, maxOutputTokens: 200, responseMimeType: "application/json" }
      }),
      signal: watchdog.signal
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "[]";
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
      .map((x) => x.trim().slice(0, 80))
      .slice(0, 3);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}
