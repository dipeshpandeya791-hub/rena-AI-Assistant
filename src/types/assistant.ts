export type AssistantState = "IDLE" | "LISTENING" | "THINKING" | "STREAMING" | "EXECUTING" | "ERROR";

export type ModeId = "assistant" | "study" | "creator" | "boss";

export interface StarterPrompt {
  title: string;
  description: string;
  prompt: string;
}

export interface ModeConfig {
  id: ModeId;
  label: string;
  tagline: string;
  /** Hex colour used by the canvas core; the CSS variables mirror it. */
  accent: string;
  glow: string;
  temperature: number;
  systemPrompt: string;
  starters: StarterPrompt[];
}

export type ErrorKind =
  | "network"
  | "timeout"
  | "rate_limit"
  | "invalid_key"
  | "bad_request"
  | "safety"
  | "server"
  | "aborted"
  | "unknown";

export interface AssistantError {
  kind: ErrorKind;
  /** What happened, in plain words. */
  message: string;
  /** What the user can do about it. */
  recovery: string;
  retryable: boolean;
  status?: number;
}

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  /** Base64 payload without the data: prefix. Stripped before persisting. */
  data: string;
  previewUrl?: string;
}

export type MessageStatus = "complete" | "streaming" | "stopped" | "error";
export type MessageKind = "text" | "action";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
  mode: ModeId;
  status: MessageStatus;
  kind?: MessageKind;
  attachments?: Attachment[];
  pinned?: boolean;
  latencyMs?: number;
  model?: string;
  tokens?: number;
  followUps?: string[];
  error?: AssistantError;
}

export interface ChatSession {
  id: string;
  title: string;
  mode: ModeId;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
}

export interface VoiceSettings {
  autoSpeak: boolean;
  rate: number;
  /** BCP-47 tag used for speech recognition and synthesis, e.g. en-US, ne-NP, hi-IN. */
  lang: string;
}

export interface OverlayState {
  compact: boolean;
  collapsed: boolean;
  /** Drag offsets from the default bottom-right anchor, in px (<= 0). */
  dx: number;
  dy: number;
}

export interface PersistedState {
  version: number;
  activeMode: ModeId;
  activeSessionId: string | null;
  sessions: ChatSession[];
  voice: VoiceSettings;
  overlay: OverlayState;
}

export interface Telemetry {
  latencyMs: number | null;
  model: string;
  tokensIn: number;
  tokensOut: number;
  retryAttempt: number;
}

export type MachineEvent =
  | { type: "START_LISTEN" }
  | { type: "STOP_LISTEN" }
  | { type: "SUBMIT" }
  | { type: "EXECUTE" }
  | { type: "FIRST_TOKEN" }
  | { type: "DONE" }
  | { type: "ABORT" }
  | { type: "FAIL" }
  | { type: "RESET" };

export interface DeviceActionResult {
  ok: boolean;
  message: string;
}
