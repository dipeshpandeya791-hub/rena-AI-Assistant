import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { DEFAULT_MODEL, estimateTokens, generateFollowUps, streamChat, validateInput } from "../services/aiService";
import { matchAction } from "../services/deviceActions";
import {
  clearApiKey,
  createDebouncedSaver,
  getCachedResponse,
  hashKey,
  loadState,
  resolveApiKey,
  saveApiKey,
  setCachedResponse
} from "../services/storageService";
import { isBusy, machineReducer } from "../state/assistantMachine";
import type {
  AssistantError,
  AssistantState,
  Attachment,
  ChatMessage,
  ChatSession,
  ModeId,
  OverlayState,
  Telemetry,
  VoiceSettings
} from "../types/assistant";
import { classifyError, isAbortError } from "../utils/errorHandler";
import { sleep, uid } from "../utils/id";
import { useVoice } from "./useVoice";

function newSession(mode: ModeId): ChatSession {
  const now = Date.now();
  return { id: uid(), title: "New chat", mode, createdAt: now, updatedAt: now, messages: [] };
}

function bootstrap() {
  const persisted = loadState();
  const sessions = persisted.sessions.length > 0 ? persisted.sessions : [newSession(persisted.activeMode)];
  const activeId = sessions.some((s) => s.id === persisted.activeSessionId) ? (persisted.activeSessionId as string) : sessions[0].id;
  return { persisted, sessions, activeId };
}

function titleFrom(text: string): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > 42 ? `${t.slice(0, 41)}…` : t || "New chat";
}

export interface EngineOptions {
  notify: (message: string) => void;
}

export function useAssistantEngine({ notify }: EngineOptions) {
  const boot = useRef(bootstrap()).current;

  const [state, dispatch] = useReducer(machineReducer, "IDLE" as AssistantState);
  const [mode, setModeState] = useState<ModeId>(boot.persisted.activeMode);
  const [sessions, setSessions] = useState<ChatSession[]>(boot.sessions);
  const [activeId, setActiveId] = useState<string>(boot.activeId);
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>(boot.persisted.voice);
  const [overlay, setOverlay] = useState<OverlayState>(boot.persisted.overlay);
  const [apiKey, setApiKeyState] = useState<string | null>(() => resolveApiKey());
  const [keyProblem, setKeyProblem] = useState(false);
  const [error, setError] = useState<AssistantError | null>(null);
  const [telemetry, setTelemetry] = useState<Telemetry>({ latencyMs: null, model: DEFAULT_MODEL, tokensIn: 0, tokensOut: 0, retryAttempt: 0 });

  const voice = useVoice(voiceSettings);

  // Refs let async callbacks read the latest values without re-creating them on every render.
  const stateRef = useRef(state);
  const modeRef = useRef(mode);
  const apiKeyRef = useRef(apiKey);
  const sessionsRef = useRef(sessions);
  const activeIdRef = useRef(activeId);
  const voiceSettingsRef = useRef(voiceSettings);
  const abortRef = useRef<AbortController | null>(null);
  stateRef.current = state;
  modeRef.current = mode;
  apiKeyRef.current = apiKey;
  sessionsRef.current = sessions;
  activeIdRef.current = activeId;
  voiceSettingsRef.current = voiceSettings;

  const activeSession = useMemo(() => sessions.find((s) => s.id === activeId) ?? sessions[0], [sessions, activeId]);
  const messages = activeSession.messages;

  /* ---------- persistence ---------- */
  const saver = useRef(createDebouncedSaver(600)).current;
  useEffect(() => {
    saver.save({ version: 2, activeMode: mode, activeSessionId: activeId, sessions, voice: voiceSettings, overlay });
  }, [saver, mode, activeId, sessions, voiceSettings, overlay]);
  useEffect(() => {
    const flush = () => saver.flush();
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", flush);
    };
  }, [saver]);

  /* ---------- message helpers ---------- */
  const commit = useCallback((sid: string, next: ChatMessage[]) => {
    setSessions((prev) =>
      prev.map((s) => {
        if (s.id !== sid) return s;
        const firstUser = next.find((m) => m.role === "user");
        const title = s.title === "New chat" && firstUser ? titleFrom(firstUser.content || firstUser.attachments?.[0]?.name || "") : s.title;
        return { ...s, messages: next, title, updatedAt: Date.now() };
      })
    );
  }, []);

  const patchMessage = useCallback((sid: string, mid: string, patch: Partial<ChatMessage>) => {
    setSessions((prev) => prev.map((s) => (s.id === sid ? { ...s, messages: s.messages.map((m) => (m.id === mid ? { ...m, ...patch } : m)) } : s)));
  }, []);

  /* ---------- generation ---------- */
  const generate = useCallback(
    async (sid: string, base: ChatMessage[], allowCache: boolean) => {
      const key = apiKeyRef.current;
      if (!key) {
        setKeyProblem(true);
        return;
      }
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const currentMode = modeRef.current;
      const started = performance.now();
      const aid = uid();
      const placeholder: ChatMessage = { id: aid, role: "assistant", content: "", createdAt: Date.now(), mode: currentMode, status: "streaming" };
      commit(sid, [...base, placeholder]);
      setError(null);
      dispatch({ type: "SUBMIT" });
      setTelemetry((t) => ({ ...t, latencyMs: null, retryAttempt: 0 }));

      const lastUser = base[base.length - 1];
      const cacheKey =
        allowCache && base.length === 1 && !lastUser.attachments?.length ? hashKey(`${currentMode}|${DEFAULT_MODEL}|${lastUser.content.trim()}`) : null;

      // Throttled rendering: chunks go into a buffer and reach React at most every ~60 ms, on an animation frame.
      let pending = "";
      let shown = "";
      let raf = 0;
      let lastFlush = 0;
      const flush = () => {
        raf = 0;
        if (!pending) return;
        shown += pending;
        pending = "";
        lastFlush = performance.now();
        patchMessage(sid, aid, { content: shown });
      };
      const schedule = () => {
        if (raf) return;
        raf = requestAnimationFrame(() => {
          if (performance.now() - lastFlush < 60) {
            raf = 0;
            schedule();
            return;
          }
          flush();
        });
      };
      const stopFlushing = () => {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
      };

      try {
        if (cacheKey) {
          const hit = await getCachedResponse(cacheKey);
          if (hit && !controller.signal.aborted) {
            dispatch({ type: "FIRST_TOKEN" });
            patchMessage(sid, aid, { content: hit, status: "complete", latencyMs: 0, model: "cache", tokens: estimateTokens(hit) });
            setTelemetry({ latencyMs: 0, model: "cache", tokensIn: estimateTokens(lastUser.content), tokensOut: estimateTokens(hit), retryAttempt: 0 });
            dispatch({ type: "DONE" });
            return;
          }
        }

        let latency: number | null = null;
        const result = await streamChat({
          apiKey: key,
          model: DEFAULT_MODEL,
          mode: currentMode,
          messages: base,
          signal: controller.signal,
          onFirstToken: () => {
            latency = Math.round(performance.now() - started);
            dispatch({ type: "FIRST_TOKEN" });
            setTelemetry((t) => ({ ...t, latencyMs: latency, model: DEFAULT_MODEL, retryAttempt: 0 }));
          },
          onChunk: (piece) => {
            pending += piece;
            schedule();
          },
          onRetry: (attempt) => setTelemetry((t) => ({ ...t, retryAttempt: attempt }))
        });

        stopFlushing();
        patchMessage(sid, aid, {
          content: result.text,
          status: "complete",
          latencyMs: latency ?? Math.round(performance.now() - started),
          model: result.model,
          tokens: result.usage.outputTokens
        });
        setTelemetry({
          latencyMs: latency,
          model: result.model,
          tokensIn: result.usage.promptTokens || estimateTokens(lastUser.content),
          tokensOut: result.usage.outputTokens,
          retryAttempt: 0
        });
        dispatch({ type: "DONE" });

        if (cacheKey) void setCachedResponse(cacheKey, result.text);
        if (voiceSettingsRef.current.autoSpeak) voice.speak(aid, result.text);

        // Follow-up chips are a bonus: generated after the answer, never blocking, ignored if the user moved on.
        void generateFollowUps(key, lastUser.content, result.text, controller.signal).then((followUps) => {
          if (followUps.length > 0 && abortRef.current === controller) patchMessage(sid, aid, { followUps });
        });
      } catch (e) {
        stopFlushing();
        if (isAbortError(e) || controller.signal.aborted) {
          if (shown || pending) patchMessage(sid, aid, { content: shown + pending, status: "stopped" });
          else commit(sid, base); // nothing was produced, so remove the empty placeholder
          dispatch({ type: "ABORT" });
          return;
        }
        const info = classifyError(e);
        patchMessage(sid, aid, { content: shown + pending, status: "error", error: info });
        setError(info);
        if (info.kind === "invalid_key") setKeyProblem(true);
        dispatch({ type: "FAIL" });
      } finally {
        if (abortRef.current === controller && controller.signal.aborted) abortRef.current = null;
      }
    },
    [commit, patchMessage, voice]
  );

  const runDeviceAction = useCallback(
    async (sid: string, base: ChatMessage[], hit: NonNullable<ReturnType<typeof matchAction>>) => {
      const aid = uid();
      const placeholder: ChatMessage = { id: aid, role: "assistant", content: `Running ${hit.action.label.toLowerCase()}…`, createdAt: Date.now(), mode: modeRef.current, status: "streaming", kind: "action" };
      commit(sid, [...base, placeholder]);
      setError(null);
      dispatch({ type: "EXECUTE" });
      try {
        await sleep(350); // short pause so the EXECUTING state is visible
        const res = await hit.action.run(hit.match);
        patchMessage(sid, aid, { content: res.message, status: "complete" });
        dispatch({ type: "DONE" });
      } catch (e) {
        const info = classifyError(e);
        patchMessage(sid, aid, { content: `Couldn't run ${hit.action.label.toLowerCase()}: ${info.message}`, status: "error", error: { ...info, retryable: false } });
        setError(info);
        dispatch({ type: "FAIL" });
      }
    },
    [commit, patchMessage]
  );

  /* ---------- public actions ---------- */
  const send = useCallback(
    (text: string, attachments: Attachment[] = []): boolean => {
      if (isBusy(stateRef.current)) return false;
      const problem = validateInput(text, attachments);
      if (problem) {
        notify(problem);
        return false;
      }
      const sid = activeIdRef.current;
      const session = sessionsRef.current.find((s) => s.id === sid);
      if (!session) return false;
      if (voice.recognitionSupported && stateRef.current === "LISTENING") voice.stopListening();
      voice.cancelSpeech();

      const userMsg: ChatMessage = {
        id: uid(),
        role: "user",
        content: text.trim(),
        createdAt: Date.now(),
        mode: modeRef.current,
        status: "complete",
        attachments: attachments.length ? attachments : undefined
      };
      const base = [...session.messages, userMsg];

      const hit = attachments.length === 0 ? matchAction(text) : null;
      if (hit) {
        void runDeviceAction(sid, base, hit);
        return true;
      }
      void generate(sid, base, true);
      return true;
    },
    [generate, notify, runDeviceAction, voice]
  );

  const stop = useCallback(() => {
    abortRef.current?.abort();
    voice.cancelSpeech();
    if (stateRef.current === "LISTENING") {
      voice.stopListening();
      dispatch({ type: "STOP_LISTEN" });
    }
  }, [voice]);

  const regenerate = useCallback(
    (assistantId: string) => {
      if (isBusy(stateRef.current)) return;
      const sid = activeIdRef.current;
      const session = sessionsRef.current.find((s) => s.id === sid);
      if (!session) return;
      const idx = session.messages.findIndex((m) => m.id === assistantId);
      if (idx < 1) return;
      const base = session.messages.slice(0, idx);
      if (base[base.length - 1]?.role !== "user") return;
      void generate(sid, base, false);
    },
    [generate]
  );

  const retryLast = useCallback(() => {
    if (isBusy(stateRef.current)) return;
    const sid = activeIdRef.current;
    const session = sessionsRef.current.find((s) => s.id === sid);
    if (!session) return;
    let i = session.messages.length - 1;
    while (i >= 0 && session.messages[i].role !== "user") i--;
    if (i < 0) return;
    void generate(sid, session.messages.slice(0, i + 1), false);
  }, [generate]);

  const togglePin = useCallback(
    (id: string) => {
      const m = messages.find((x) => x.id === id);
      if (m) patchMessage(activeIdRef.current, id, { pinned: !m.pinned });
    },
    [messages, patchMessage]
  );

  const speak = useCallback(
    (id: string) => {
      const m = messages.find((x) => x.id === id);
      if (!m) return;
      if (!voice.ttsSupported) {
        notify("Read aloud isn't available on this device.");
        return;
      }
      if (voice.speakingId === id) voice.cancelSpeech();
      else voice.speak(id, m.content);
    },
    [messages, notify, voice]
  );

  const toggleListening = useCallback(
    (onFinal: (text: string) => void) => {
      if (stateRef.current === "LISTENING") {
        voice.stopListening();
        dispatch({ type: "STOP_LISTEN" });
        return;
      }
      if (isBusy(stateRef.current)) return;
      voice.cancelSpeech();
      const ok = voice.startListening({
        onFinal,
        onEnd: () => dispatch({ type: "STOP_LISTEN" }),
        onError: (msg) => {
          notify(msg);
          dispatch({ type: "STOP_LISTEN" });
        }
      });
      if (ok) dispatch({ type: "START_LISTEN" });
      else notify("Voice typing isn't supported in this view. Type your message instead.");
    },
    [notify, voice]
  );

  const setMode = useCallback((m: ModeId) => {
    setModeState(m);
    setSessions((prev) => prev.map((s) => (s.id === activeIdRef.current ? { ...s, mode: m } : s)));
  }, []);

  const newChat = useCallback(() => {
    abortRef.current?.abort();
    voice.cancelSpeech();
    const current = sessionsRef.current.find((s) => s.id === activeIdRef.current);
    if (current && current.messages.length === 0) return;
    const s = newSession(modeRef.current);
    setSessions((prev) => [s, ...prev]);
    setActiveId(s.id);
    setError(null);
    dispatch({ type: "RESET" });
  }, [voice]);

  const selectSession = useCallback(
    (id: string) => {
      const target = sessionsRef.current.find((s) => s.id === id);
      if (!target) return;
      abortRef.current?.abort();
      voice.cancelSpeech();
      setActiveId(id);
      setModeState(target.mode);
      setError(null);
      dispatch({ type: "RESET" });
    },
    [voice]
  );

  const deleteSession = useCallback(
    (id: string) => {
      const remaining = sessionsRef.current.filter((s) => s.id !== id);
      if (remaining.length === 0) {
        const s = newSession(modeRef.current);
        setSessions([s]);
        setActiveId(s.id);
      } else {
        setSessions(remaining);
        if (id === activeIdRef.current) setActiveId(remaining[0].id);
      }
      if (id === activeIdRef.current) {
        abortRef.current?.abort();
        dispatch({ type: "RESET" });
      }
    },
    []
  );

  const saveKey = useCallback((key: string) => {
    const trimmed = key.trim();
    saveApiKey(trimmed);
    setApiKeyState(trimmed);
    setKeyProblem(false);
    setError(null);
    dispatch({ type: "RESET" });
  }, []);

  const removeKey = useCallback(() => {
    clearApiKey();
    setApiKeyState(null);
    setKeyProblem(true);
  }, []);

  const dismissError = useCallback(() => {
    setError(null);
    dispatch({ type: "RESET" });
  }, []);

  return {
    state,
    mode,
    setMode,
    sessions,
    activeId,
    messages,
    telemetry,
    error,
    dismissError,
    voice,
    voiceSettings,
    setVoiceSettings,
    overlay,
    setOverlay,
    needsKey: !apiKey || keyProblem,
    hasKey: Boolean(apiKey),
    saveKey,
    removeKey,
    closeKeyDialog: () => setKeyProblem(false),
    send,
    stop,
    regenerate,
    retryLast,
    togglePin,
    speak,
    toggleListening,
    newChat,
    selectSession,
    deleteSession
  };
}

export type AssistantEngine = ReturnType<typeof useAssistantEngine>;
