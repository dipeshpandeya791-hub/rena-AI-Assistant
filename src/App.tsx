import { useCallback, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { CommandDock } from "./components/CommandDock";
import { HolographicCore } from "./components/HolographicCore";
import { HudHeader } from "./components/HudHeader";
import { IconExpand, IconMinus } from "./components/icons";
import { MessageStream } from "./components/MessageStream";
import { SessionDrawer } from "./components/SessionDrawer";
import { SetupModal } from "./components/SetupModal";
import { MODES } from "./config/modes";
import { useAssistantEngine } from "./hooks/useAssistantEngine";
import { useToast } from "./hooks/useToast";
import { STATE_LABEL } from "./state/assistantMachine";

interface DragStart {
  startX: number;
  startY: number;
  dx: number;
  dy: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export default function App() {
  const { toast, notify } = useToast();
  const engine = useAssistantEngine({ notify });
  const [historyOpen, setHistoryOpen] = useState(false);
  const [keyDialog, setKeyDialog] = useState(false);
  const [drag, setDrag] = useState<DragStart | null>(null);
  const cfg = MODES[engine.mode];
  const { overlay, setOverlay } = engine;

  const copy = useCallback(
    async (text: string, label: string) => {
      try {
        await navigator.clipboard.writeText(text);
        notify(label);
      } catch {
        notify("Couldn't copy. Select the text and copy it by hand.");
      }
    },
    [notify]
  );

  const send = useCallback((prompt: string) => void engine.send(prompt), [engine]);

  const keyDialogOpen = engine.needsKey || keyDialog;

  /* ---------- floating card dragging ---------- */
  const cardSize = () => {
    const w = Math.min(380, window.innerWidth - 24);
    const h = overlay.collapsed ? 76 : Math.min(640, window.innerHeight - 24);
    return { w, h };
  };
  const onDragStart = (e: ReactPointerEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ startX: e.clientX, startY: e.clientY, dx: overlay.dx, dy: overlay.dy });
  };
  const onDragMove = (e: ReactPointerEvent<HTMLElement>) => {
    if (!drag) return;
    const { w, h } = cardSize();
    const minX = -(window.innerWidth - w - 24);
    const minY = -(window.innerHeight - h - 24);
    setOverlay({
      ...overlay,
      dx: clamp(drag.dx + (e.clientX - drag.startX), minX, 0),
      dy: clamp(drag.dy + (e.clientY - drag.startY), minY, 0)
    });
  };
  const onDragEnd = () => setDrag(null);

  const panel = (compact: boolean) => (
    <div className={`assistant-panel${compact ? " is-compact" : ""}`}>
      <HudHeader
        state={engine.state}
        mode={engine.mode}
        model={engine.telemetry.model}
        latencyMs={engine.telemetry.latencyMs}
        retryAttempt={engine.telemetry.retryAttempt}
        spectrumRef={engine.voice.spectrumRef}
        compact={compact}
        onModeChange={engine.setMode}
        onToggleCompact={() => setOverlay({ ...overlay, compact: !overlay.compact, collapsed: false })}
        onNewChat={engine.newChat}
        onOpenHistory={() => setHistoryOpen(true)}
      />
      <MessageStream
        messages={engine.messages}
        mode={engine.mode}
        state={engine.state}
        speakingId={engine.voice.speakingId}
        onRegenerate={engine.regenerate}
        onSpeak={engine.speak}
        onPin={engine.togglePin}
        onCopy={(t, l) => void copy(t, l)}
        onFollowUp={send}
        onRetry={engine.retryLast}
        onStarter={send}
      />
      <CommandDock
        state={engine.state}
        interim={engine.voice.interim}
        voiceSupported={engine.voice.recognitionSupported}
        onSend={engine.send}
        onStop={engine.stop}
        onToggleMic={engine.toggleListening}
        onNotify={notify}
        draft={null}
      />
    </div>
  );

  return (
    <div className="app" data-mode={engine.mode} data-state={engine.state}>
      <div className="bg-grid" aria-hidden="true" />
      <div className="bg-glow" aria-hidden="true" />

      {!overlay.compact ? (
        <main className="workspace">{panel(false)}</main>
      ) : (
        <>
          <main className="workspace workspace-idle">
            <div className="idle-card glass">
              <h2>Rena is floating</h2>
              <p>Drag the card anywhere, or bring the full workspace back.</p>
              <button type="button" className="btn btn-primary" onClick={() => setOverlay({ ...overlay, compact: false })}>
                Open full workspace
              </button>
            </div>
          </main>

          {overlay.collapsed ? (
            <div
              className="float-bubble"
              style={{ transform: `translate(${overlay.dx}px, ${overlay.dy}px)` }}
              onPointerDown={onDragStart}
              onPointerMove={onDragMove}
              onPointerUp={onDragEnd}
              onPointerCancel={onDragEnd}
            >
              <button type="button" className="bubble-btn" onClick={() => setOverlay({ ...overlay, collapsed: false })} aria-label={`Open assistant, ${STATE_LABEL[engine.state].toLowerCase()}`}>
                <HolographicCore state={engine.state} accent={cfg.accent} spectrumRef={engine.voice.spectrumRef} size={64} />
              </button>
            </div>
          ) : (
            <section className="float-card glass" style={{ transform: `translate(${overlay.dx}px, ${overlay.dy}px)` }} aria-label="Floating assistant">
              <div className="float-handle" onPointerDown={onDragStart} onPointerMove={onDragMove} onPointerUp={onDragEnd} onPointerCancel={onDragEnd}>
                <span className="grip" aria-hidden="true" />
                <span className="float-title">Rena · {STATE_LABEL[engine.state].toLowerCase()}</span>
                <button type="button" className="icon-btn" onClick={() => setOverlay({ ...overlay, collapsed: true })} aria-label="Collapse to bubble">
                  <IconMinus size={18} />
                </button>
                <button type="button" className="icon-btn" onClick={() => setOverlay({ ...overlay, compact: false })} aria-label="Open full workspace">
                  <IconExpand size={18} />
                </button>
              </div>
              {panel(true)}
            </section>
          )}
        </>
      )}

      <SessionDrawer
        open={historyOpen}
        sessions={engine.sessions}
        activeId={engine.activeId}
        voice={engine.voiceSettings}
        hasKey={engine.hasKey}
        onClose={() => setHistoryOpen(false)}
        onSelect={engine.selectSession}
        onDelete={engine.deleteSession}
        onNew={engine.newChat}
        onVoiceChange={engine.setVoiceSettings}
        onChangeKey={() => setKeyDialog(true)}
      />

      <SetupModal
        open={keyDialogOpen}
        rejected={engine.hasKey && engine.needsKey}
        canClose={engine.hasKey}
        onSave={(k) => {
          engine.saveKey(k);
          setKeyDialog(false);
          notify("Key saved on this phone.");
        }}
        onClose={() => {
          setKeyDialog(false);
          engine.closeKeyDialog();
        }}
      />

      <div className="toast-region" aria-live="polite">
        {toast && (
          <div key={toast.id} className="toast">
            {toast.text}
          </div>
        )}
      </div>
    </div>
  );
}
