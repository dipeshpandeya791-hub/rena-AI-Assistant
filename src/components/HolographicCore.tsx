import { useEffect, useRef } from "react";
import type { MutableRefObject } from "react";
import { SPECTRUM_BINS } from "../hooks/useVoice";
import type { AssistantState } from "../types/assistant";

interface Props {
  state: AssistantState;
  /** Mode accent as a hex colour, e.g. #38BDF8. */
  accent: string;
  spectrumRef: MutableRefObject<Float32Array>;
  size?: number;
  className?: string;
}

const ERROR_COLOR = "#F43F5E";

function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/**
 * Canvas-drawn AI core. One animation loop, no React state: the current state and accent are read
 * from refs, so re-renders never restart the animation.
 *   IDLE slow breathing glow, LISTENING mic-reactive bars, THINKING fast orbital arcs,
 *   STREAMING rhythmic ripples, EXECUTING rotating dashed scan ring, ERROR crimson alert pulse.
 */
export function HolographicCore({ state, accent, spectrumRef, size = 64, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef(state);
  const accentRef = useRef(accent);
  stateRef.current = state;
  accentRef.current = accent;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const speed = reduce ? 0.25 : 1;
    const cx = size / 2;
    const R = size / 2;
    let energy = 0.25;
    let raf = 0;
    let last = performance.now();
    let clock = 0;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (document.hidden) {
        last = now;
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      clock += dt * speed;
      const t = clock;
      const s = stateRef.current;
      const color = s === "ERROR" ? ERROR_COLOR : accentRef.current;

      // Target energy per state, eased so transitions morph instead of snapping.
      let target = 0.25;
      if (s === "LISTENING") {
        let sum = 0;
        for (let i = 0; i < SPECTRUM_BINS; i++) sum += spectrumRef.current[i] ?? 0;
        target = 0.35 + Math.min(1, (sum / SPECTRUM_BINS) * 2.4) * 0.6;
      } else if (s === "THINKING") target = 0.65;
      else if (s === "STREAMING") target = 0.6 + 0.2 * Math.sin(t * 6);
      else if (s === "EXECUTING") target = 0.55;
      else if (s === "ERROR") target = 0.7 + 0.3 * Math.sin(t * 8);
      energy += (target - energy) * Math.min(1, dt * 6);

      ctx.clearRect(0, 0, size, size);

      // Outer glow
      const glow = ctx.createRadialGradient(cx, cx, 0, cx, cx, R);
      glow.addColorStop(0, rgba(color, 0.55 * energy + 0.2));
      glow.addColorStop(0.55, rgba(color, 0.14 * energy + 0.04));
      glow.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cx, R, 0, Math.PI * 2);
      ctx.fill();

      // Core sphere, breathing in IDLE and pulsing faster otherwise
      const breathe = s === "IDLE" ? Math.sin(t * 0.8) * 0.06 : Math.sin(t * (s === "STREAMING" ? 5 : 3)) * 0.05;
      const coreR = R * (0.34 + breathe + energy * 0.06);
      const core = ctx.createRadialGradient(cx - coreR * 0.3, cx - coreR * 0.3, coreR * 0.1, cx, cx, coreR);
      core.addColorStop(0, "#ffffff");
      core.addColorStop(0.35, rgba(color, 0.95));
      core.addColorStop(1, rgba(color, 0.55));
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cx, coreR, 0, Math.PI * 2);
      ctx.fill();

      // Base ring
      ctx.lineWidth = Math.max(1, size / 56);
      ctx.strokeStyle = rgba(color, 0.35);
      ctx.beginPath();
      ctx.arc(cx, cx, R * 0.66, 0, Math.PI * 2);
      ctx.stroke();

      if (s === "LISTENING") {
        // Mic-reactive bars. With no analyser available, fall back to a soft travelling ripple.
        ctx.lineCap = "round";
        ctx.lineWidth = Math.max(1.4, size / 28);
        ctx.strokeStyle = rgba(color, 0.95);
        const bars = SPECTRUM_BINS;
        for (let i = 0; i < bars; i++) {
          const a = (i / bars) * Math.PI * 2 - Math.PI / 2;
          const level = spectrumRef.current[i] ?? 0;
          const ripple = 0.1 + 0.08 * Math.sin(t * 5 + i * 0.7);
          const len = R * 0.04 + Math.max(level, ripple) * R * 0.3;
          const r0 = R * 0.7;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * r0, cx + Math.sin(a) * r0);
          ctx.lineTo(cx + Math.cos(a) * (r0 + len), cx + Math.sin(a) * (r0 + len));
          ctx.stroke();
        }
      } else if (s === "THINKING") {
        ctx.lineCap = "round";
        ctx.lineWidth = Math.max(1.5, size / 30);
        for (let i = 0; i < 3; i++) {
          const dir = i % 2 === 0 ? 1 : -1;
          const start = t * 4.2 * dir + i * 2.1;
          ctx.strokeStyle = rgba(color, 0.95 - i * 0.2);
          ctx.beginPath();
          ctx.arc(cx, cx, R * (0.62 + i * 0.12), start, start + 1.5);
          ctx.stroke();
        }
      } else if (s === "STREAMING") {
        for (let i = 0; i < 2; i++) {
          const phase = (t * 1.1 + i * 0.5) % 1;
          ctx.strokeStyle = rgba(color, (1 - phase) * 0.55);
          ctx.lineWidth = Math.max(1, size / 40);
          ctx.beginPath();
          ctx.arc(cx, cx, R * (0.5 + 0.48 * phase), 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (s === "EXECUTING") {
        ctx.setLineDash([size / 14, size / 10]);
        ctx.lineDashOffset = -t * size * 0.6;
        ctx.lineWidth = Math.max(1.5, size / 32);
        ctx.strokeStyle = rgba(color, 0.9);
        ctx.beginPath();
        ctx.arc(cx, cx, R * 0.82, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (s === "ERROR") {
        ctx.lineWidth = Math.max(1.5, size / 30);
        ctx.strokeStyle = rgba(color, 0.4 + 0.5 * Math.abs(Math.sin(t * 4)));
        ctx.beginPath();
        ctx.arc(cx, cx, R * 0.86, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // IDLE: one slow orbiting dot
        const a = t * 0.7;
        ctx.fillStyle = rgba(color, 0.85);
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * R * 0.66, cx + Math.sin(a) * R * 0.66, Math.max(1.5, size / 28), 0, Math.PI * 2);
        ctx.fill();
      }
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [size, spectrumRef]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Assistant core: ${state.toLowerCase()}`}
    />
  );
}
