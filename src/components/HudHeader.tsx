import type { MutableRefObject } from "react";
import { MODES, MODE_ORDER } from "../config/modes";
import { STATE_LABEL, isBusy } from "../state/assistantMachine";
import type { AssistantState, ModeId } from "../types/assistant";
import { HolographicCore } from "./HolographicCore";
import { IconHistory, IconOverlay, IconPlus } from "./icons";

interface Props {
  state: AssistantState;
  mode: ModeId;
  model: string;
  latencyMs: number | null;
  retryAttempt: number;
  spectrumRef: MutableRefObject<Float32Array>;
  compact: boolean;
  onModeChange: (mode: ModeId) => void;
  onToggleCompact: () => void;
  onNewChat: () => void;
  onOpenHistory: () => void;
}

export function HudHeader({ state, mode, model, latencyMs, retryAttempt, spectrumRef, compact, onModeChange, onToggleCompact, onNewChat, onOpenHistory }: Props) {
  const cfg = MODES[mode];
  const busy = isBusy(state);
  const label = retryAttempt > 0 && state === "THINKING" ? `RETRY ${retryAttempt}/3` : STATE_LABEL[state];

  return (
    <header className={`hud-header glass${compact ? " is-compact" : ""}`}>
      <div className="hud-row">
        <HolographicCore state={state} accent={cfg.accent} spectrumRef={spectrumRef} size={compact ? 44 : 64} className="hud-core" />
        <div className="hud-title">
          <h1>Rena</h1>
          <div className="telemetry" role="status" aria-live="polite" data-state={state}>
            <span className="state-dot" aria-hidden="true" />
            <span className="telemetry-state">{label}</span>
            <span className="telemetry-sep" aria-hidden="true" />
            <span className="model-badge">{model}</span>
            {latencyMs !== null && <span className="telemetry-latency">{latencyMs} ms</span>}
          </div>
        </div>
        <div className="hud-actions">
          <button type="button" className="icon-btn" onClick={onOpenHistory} aria-label="Open chat history and settings">
            <IconHistory />
          </button>
          <button type="button" className="icon-btn" onClick={onNewChat} aria-label="Start a new chat">
            <IconPlus />
          </button>
          <button
            type="button"
            className={`icon-btn${compact ? " is-active" : ""}`}
            onClick={onToggleCompact}
            aria-pressed={compact}
            aria-label={compact ? "Return to full-screen workspace" : "Switch to floating compact card"}
          >
            <IconOverlay />
          </button>
        </div>
      </div>
      <div className="mode-chips" role="radiogroup" aria-label="Assistant mode">
        {MODE_ORDER.map((id) => {
          const active = id === mode;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={active}
              className={`mode-chip${active ? " is-active" : ""}`}
              data-mode={id}
              disabled={busy && !active}
              onClick={() => onModeChange(id)}
              title={MODES[id].tagline}
            >
              {MODES[id].label}
            </button>
          );
        })}
      </div>
    </header>
  );
}
