import { useCallback, useEffect, useRef, useState } from "react";
import type { MutableRefObject } from "react";
import type { VoiceSettings } from "../types/assistant";
import { stripMarkdown } from "../utils/markdown";

export const SPECTRUM_BINS = 32;

interface RecognitionResultItem {
  isFinal: boolean;
  0: { transcript: string };
}
interface RecognitionEventLike {
  resultIndex: number;
  results: { length: number; [index: number]: RecognitionResultItem };
}
interface RecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: RecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => RecognitionLike;

function getRecognitionCtor(): RecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export interface ListenHandlers {
  onFinal: (text: string) => void;
  onEnd: () => void;
  onError: (message: string) => void;
}

export interface VoiceApi {
  recognitionSupported: boolean;
  ttsSupported: boolean;
  interim: string;
  speakingId: string | null;
  /** 32 normalised mic levels, updated every frame without causing React re-renders. */
  spectrumRef: MutableRefObject<Float32Array>;
  startListening: (h: ListenHandlers) => boolean;
  stopListening: () => void;
  speak: (id: string, markdown: string) => void;
  cancelSpeech: () => void;
}

const ERROR_TEXT: Record<string, string> = {
  "not-allowed": "Microphone permission is off. Allow it in Android Settings, then try again.",
  "service-not-allowed": "Speech recognition is blocked on this device.",
  "no-speech": "I didn't hear anything. Tap the mic and speak again.",
  "audio-capture": "No microphone was found.",
  network: "Speech recognition needs an internet connection.",
  "language-not-supported": "That voice language isn't supported on this device."
};

export function useVoice(settings: VoiceSettings): VoiceApi {
  const Ctor = typeof window !== "undefined" ? getRecognitionCtor() : null;
  const ttsSupported = typeof window !== "undefined" && "speechSynthesis" in window;
  const [interim, setInterim] = useState("");
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const spectrumRef = useRef<Float32Array>(new Float32Array(SPECTRUM_BINS));
  const recRef = useRef<RecognitionLike | null>(null);
  const meterCleanup = useRef<(() => void) | null>(null);

  const stopMeter = useCallback(() => {
    meterCleanup.current?.();
    meterCleanup.current = null;
    spectrumRef.current.fill(0);
  }, []);

  /** Best effort: some Android WebViews give the mic to speech recognition only, so failure is silent. */
  const startMeter = useCallback(async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) return;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new AudioContext();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = SPECTRUM_BINS * 2;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      let raf = 0;
      const loop = () => {
        analyser.getByteFrequencyData(data);
        for (let i = 0; i < SPECTRUM_BINS; i++) spectrumRef.current[i] = (data[i] ?? 0) / 255;
        raf = requestAnimationFrame(loop);
      };
      loop();
      meterCleanup.current = () => {
        cancelAnimationFrame(raf);
        stream.getTracks().forEach((t) => t.stop());
        void ctx.close();
      };
    } catch {
      /* no meter, the core falls back to a gentle idle ripple */
    }
  }, []);

  const startListening = useCallback(
    (h: ListenHandlers): boolean => {
      if (!Ctor) return false;
      try {
        const rec = new Ctor();
        rec.lang = settings.lang;
        rec.continuous = false;
        rec.interimResults = true;
        rec.onresult = (e) => {
          let finalText = "";
          let live = "";
          for (let i = e.resultIndex; i < e.results.length; i++) {
            const r = e.results[i];
            if (r.isFinal) finalText += r[0].transcript;
            else live += r[0].transcript;
          }
          setInterim(live);
          if (finalText.trim()) h.onFinal(finalText.trim());
        };
        rec.onerror = (e) => {
          if (e.error !== "aborted") h.onError(ERROR_TEXT[e.error] ?? `Voice input failed (${e.error}).`);
        };
        rec.onend = () => {
          setInterim("");
          stopMeter();
          recRef.current = null;
          h.onEnd();
        };
        recRef.current = rec;
        rec.start();
        void startMeter();
        return true;
      } catch {
        recRef.current = null;
        return false;
      }
    },
    [Ctor, settings.lang, startMeter, stopMeter]
  );

  const stopListening = useCallback(() => {
    try {
      recRef.current?.stop();
    } catch {
      /* already stopped */
    }
    stopMeter();
    setInterim("");
  }, [stopMeter]);

  const cancelSpeech = useCallback(() => {
    if (ttsSupported) window.speechSynthesis.cancel();
    setSpeakingId(null);
  }, [ttsSupported]);

  const speak = useCallback(
    (id: string, markdown: string) => {
      if (!ttsSupported) return;
      window.speechSynthesis.cancel();
      const text = stripMarkdown(markdown);
      if (!text) return;
      const u = new SpeechSynthesisUtterance(text);
      u.lang = settings.lang;
      u.rate = settings.rate;
      u.onend = () => setSpeakingId((cur) => (cur === id ? null : cur));
      u.onerror = () => setSpeakingId((cur) => (cur === id ? null : cur));
      setSpeakingId(id);
      window.speechSynthesis.speak(u);
    },
    [settings.lang, settings.rate, ttsSupported]
  );

  useEffect(
    () => () => {
      try {
        recRef.current?.abort();
      } catch {
        /* ignore */
      }
      stopMeter();
      if (ttsSupported) window.speechSynthesis.cancel();
    },
    [stopMeter, ttsSupported]
  );

  return { recognitionSupported: Ctor !== null, ttsSupported, interim, speakingId, spectrumRef, startListening, stopListening, speak, cancelSpeech };
}
