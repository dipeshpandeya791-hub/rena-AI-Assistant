import { MODES } from "../config/modes";
import type { ChatMessage, ChatSession, ModeId, OverlayState, PersistedState, VoiceSettings } from "../types/assistant";

export const STORAGE_VERSION = 2;
const STATE_KEY = "rena.state";
const API_KEY_KEY = "rena.apiKey";
const LEGACY_API_KEY = "gemini_api_key"; // used by the pre-React build of this app
const MAX_SESSIONS = 40;
const MAX_MESSAGES = 200;

export const DEFAULT_VOICE: VoiceSettings = { autoSpeak: false, rate: 1, lang: "en-US" };
export const DEFAULT_OVERLAY: OverlayState = { compact: false, collapsed: false, dx: 0, dy: 0 };

function isMode(v: unknown): v is ModeId {
  return typeof v === "string" && v in MODES;
}

export function defaultState(): PersistedState {
  return { version: STORAGE_VERSION, activeMode: "assistant", activeSessionId: null, sessions: [], voice: DEFAULT_VOICE, overlay: DEFAULT_OVERLAY };
}

function cleanMessage(raw: unknown): ChatMessage | null {
  if (!raw || typeof raw !== "object") return null;
  const m = raw as Partial<ChatMessage>;
  if (typeof m.id !== "string" || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string") return null;
  // A message that was mid-stream when the app closed can never finish, so mark it stopped.
  const status = m.status === "streaming" ? "stopped" : m.status ?? "complete";
  return { ...(m as ChatMessage), status, mode: isMode(m.mode) ? m.mode : "assistant", createdAt: typeof m.createdAt === "number" ? m.createdAt : Date.now() };
}

function cleanSession(raw: unknown): ChatSession | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Partial<ChatSession>;
  if (typeof s.id !== "string" || !Array.isArray(s.messages)) return null;
  const messages = s.messages.map(cleanMessage).filter((m): m is ChatMessage => m !== null);
  return {
    id: s.id,
    title: typeof s.title === "string" && s.title ? s.title : "New chat",
    mode: isMode(s.mode) ? s.mode : "assistant",
    createdAt: typeof s.createdAt === "number" ? s.createdAt : Date.now(),
    updatedAt: typeof s.updatedAt === "number" ? s.updatedAt : Date.now(),
    messages
  };
}

/** Bring any older shape up to the current version. Unknown or corrupt data falls back to defaults. */
function migrate(raw: unknown): PersistedState {
  const base = defaultState();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<PersistedState> & { version?: number };
  // v1 stored the same fields without overlay settings; both load through the same sanitisers below.
  const sessions = Array.isArray(r.sessions) ? r.sessions.map(cleanSession).filter((s): s is ChatSession => s !== null) : [];
  const voice = r.voice && typeof r.voice === "object" ? { ...DEFAULT_VOICE, ...r.voice } : DEFAULT_VOICE;
  const overlay = r.overlay && typeof r.overlay === "object" ? { ...DEFAULT_OVERLAY, ...r.overlay } : DEFAULT_OVERLAY;
  return {
    version: STORAGE_VERSION,
    activeMode: isMode(r.activeMode) ? r.activeMode : "assistant",
    activeSessionId: typeof r.activeSessionId === "string" ? r.activeSessionId : null,
    sessions,
    voice,
    overlay
  };
}

export function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return defaultState();
    return migrate(JSON.parse(raw));
  } catch {
    return defaultState();
  }
}

/** Attachment bytes are never persisted: they would blow the ~5 MB localStorage quota. */
function slim(state: PersistedState, sessionLimit: number): PersistedState {
  const sessions = [...state.sessions]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, sessionLimit)
    .map((s) => ({
      ...s,
      messages: s.messages.slice(-MAX_MESSAGES).map((m) => ({
        ...m,
        attachments: m.attachments?.map((a) => ({ ...a, data: "", previewUrl: undefined }))
      }))
    }));
  return { ...state, version: STORAGE_VERSION, sessions };
}

export function saveState(state: PersistedState): void {
  let limit = MAX_SESSIONS;
  for (;;) {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(slim(state, limit)));
      return;
    } catch {
      // Quota exceeded or storage disabled: drop the oldest chats and try again.
      if (limit <= 1) return;
      limit = Math.max(1, Math.floor(limit / 2));
    }
  }
}

export interface DebouncedSaver {
  save: (s: PersistedState) => void;
  flush: () => void;
}

export function createDebouncedSaver(delayMs = 600): DebouncedSaver {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending: PersistedState | null = null;
  const flush = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    if (pending) {
      saveState(pending);
      pending = null;
    }
  };
  return {
    save(s) {
      pending = s;
      if (timer) clearTimeout(timer);
      timer = setTimeout(flush, delayMs);
    },
    flush
  };
}

/** Key priority: build-time env var (dev only), then the key the user saved on this device. */
export function resolveApiKey(): string | null {
  const fromEnv = import.meta.env.VITE_GEMINI_API_KEY;
  if (fromEnv && fromEnv.trim()) return fromEnv.trim();
  try {
    return localStorage.getItem(API_KEY_KEY) || localStorage.getItem(LEGACY_API_KEY) || null;
  } catch {
    return null;
  }
}

export function saveApiKey(key: string): void {
  try {
    localStorage.setItem(API_KEY_KEY, key.trim());
  } catch {
    /* storage disabled: the key lives in memory for this session only */
  }
}

export function clearApiKey(): void {
  try {
    localStorage.removeItem(API_KEY_KEY);
    localStorage.removeItem(LEGACY_API_KEY);
  } catch {
    /* nothing to clear */
  }
}

/* ---------- IndexedDB response cache (single-turn prompts only) ---------- */

const DB_NAME = "rena-cache";
const STORE = "responses";
const TTL_MS = 24 * 60 * 60 * 1000;

interface CacheRow {
  key: string;
  text: string;
  at: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE, { keyPath: "key" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB error"));
  });
}

/** FNV-1a hash: small and stable, good enough for cache keys. */
export function hashKey(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

export async function getCachedResponse(key: string): Promise<string | null> {
  try {
    const db = await openDb();
    return await new Promise<string | null>((resolve) => {
      const req = db.transaction(STORE, "readonly").objectStore(STORE).get(key);
      req.onsuccess = () => {
        const row = req.result as CacheRow | undefined;
        resolve(row && Date.now() - row.at < TTL_MS ? row.text : null);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function setCachedResponse(key: string, text: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put({ key, text, at: Date.now() } satisfies CacheRow);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    /* caching is best-effort */
  }
}
