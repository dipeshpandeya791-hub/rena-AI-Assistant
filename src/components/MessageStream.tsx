import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent } from "react";
import { MODES } from "../config/modes";
import { isBusy } from "../state/assistantMachine";
import type { AssistantState, ChatMessage, ModeId } from "../types/assistant";
import { renderMarkdown } from "../utils/markdown";
import { IconAlert, IconArrowDown, IconCopy, IconFile, IconPin, IconRefresh, IconSpeaker } from "./icons";

interface Props {
  messages: ChatMessage[];
  mode: ModeId;
  state: AssistantState;
  speakingId: string | null;
  onRegenerate: (id: string) => void;
  onSpeak: (id: string) => void;
  onPin: (id: string) => void;
  onCopy: (text: string, label: string) => void;
  onFollowUp: (prompt: string) => void;
  onRetry: () => void;
  onStarter: (prompt: string) => void;
}

interface ItemProps {
  message: ChatMessage;
  isLast: boolean;
  speaking: boolean;
  busy: boolean;
  onRegenerate: (id: string) => void;
  onSpeak: (id: string) => void;
  onPin: (id: string) => void;
  onCopy: (text: string, label: string) => void;
  onFollowUp: (prompt: string) => void;
  onRetry: () => void;
}

const MessageItem = memo(function MessageItem({ message: m, isLast, speaking, busy, onRegenerate, onSpeak, onPin, onCopy, onFollowUp, onRetry }: ItemProps) {
  // Markdown is parsed and sanitised only when this message's text changes.
  const html = useMemo(() => (m.role === "assistant" ? renderMarkdown(m.content) : ""), [m.role, m.content]);

  const onBodyClick = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>(".copy-btn");
      if (!btn) return;
      const code = btn.closest(".code-block")?.querySelector("code")?.textContent ?? "";
      if (!code) return;
      onCopy(code, "Code copied");
      btn.textContent = "Copied";
      btn.classList.add("is-done");
      window.setTimeout(() => {
        btn.textContent = "Copy code";
        btn.classList.remove("is-done");
      }, 1600);
    },
    [onCopy]
  );

  if (m.role === "user") {
    return (
      <article className="msg msg-user" aria-label="You said">
        <div className="user-bubble">
          {m.attachments && m.attachments.length > 0 && (
            <div className="bubble-attachments">
              {m.attachments.map((a) => (
                <span className="attach-chip" key={a.id}>
                  <IconFile size={14} />
                  {a.name}
                </span>
              ))}
            </div>
          )}
          {m.content && <p>{m.content}</p>}
        </div>
      </article>
    );
  }

  const streaming = m.status === "streaming";
  const showToolbar = (m.status === "complete" || m.status === "stopped") && m.content.length > 0 && m.kind !== "action";

  return (
    <article className={`msg msg-ai${streaming ? " is-streaming" : ""}${m.kind === "action" ? " is-action" : ""}${m.status === "error" ? " is-error" : ""}`} aria-label="Rena replied" aria-busy={streaming}>
      <span className="ai-bar" aria-hidden="true" />
      <div className="ai-body">
        {m.kind === "action" && <div className="action-tag">Phone action</div>}
        {streaming && m.content === "" ? (
          <div className="thinking-dots" role="status" aria-label="Rena is thinking">
            <span />
            <span />
            <span />
          </div>
        ) : (
          <div className="md" onClick={onBodyClick} dangerouslySetInnerHTML={{ __html: html }} />
        )}
        {m.status === "stopped" && <p className="stopped-note">Stopped. This is a partial answer.</p>}
        {m.status === "error" && m.error && (
          <div className="error-card" role="alert">
            <div className="error-head">
              <IconAlert size={18} />
              <strong>{m.error.message}</strong>
            </div>
            <p>{m.error.recovery}</p>
            {m.error.retryable && isLast && (
              <button type="button" className="btn btn-ghost" onClick={onRetry} disabled={busy}>
                Retry
              </button>
            )}
          </div>
        )}
        {showToolbar && (
          <div className="msg-toolbar" role="toolbar" aria-label="Message actions">
            <button type="button" className="tool-btn" onClick={() => onCopy(m.content, "Reply copied")} aria-label="Copy reply">
              <IconCopy size={16} />
            </button>
            <button type="button" className="tool-btn" onClick={() => onRegenerate(m.id)} disabled={busy} aria-label="Regenerate reply">
              <IconRefresh size={16} />
            </button>
            <button type="button" className={`tool-btn${speaking ? " is-active" : ""}`} onClick={() => onSpeak(m.id)} aria-pressed={speaking} aria-label={speaking ? "Stop reading aloud" : "Read aloud"}>
              <IconSpeaker size={16} />
            </button>
            <button type="button" className={`tool-btn${m.pinned ? " is-active" : ""}`} onClick={() => onPin(m.id)} aria-pressed={Boolean(m.pinned)} aria-label={m.pinned ? "Unpin reply" : "Pin reply"}>
              <IconPin size={16} />
            </button>
            {m.latencyMs !== undefined && m.model && (
              <span className="msg-meta">
                {m.model === "cache" ? "cached" : `${(m.latencyMs / 1000).toFixed(1)}s`}
                {m.tokens ? ` · ${m.tokens} tok` : ""}
              </span>
            )}
          </div>
        )}
        {isLast && showToolbar && m.followUps && m.followUps.length > 0 && (
          <div className="followups" aria-label="Suggested follow-ups">
            {m.followUps.map((f) => (
              <button key={f} type="button" className="chip" onClick={() => onFollowUp(f)} disabled={busy}>
                {f}
              </button>
            ))}
          </div>
        )}
      </div>
    </article>
  );
});

export function MessageStream({ messages, mode, state, speakingId, onRegenerate, onSpeak, onPin, onCopy, onFollowUp, onRetry, onStarter }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const [showJump, setShowJump] = useState(false);
  const busy = isBusy(state);
  const cfg = MODES[mode];

  const scrollToBottom = useCallback((smooth: boolean) => {
    const el = scroller.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  }, []);

  const onScroll = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    const atBottom = distance < 80;
    stick.current = atBottom;
    setShowJump((prev) => (prev === !atBottom ? prev : !atBottom));
  }, []);

  // A manual upward gesture pauses auto-scroll immediately, before the scroll event even fires.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let touchY = 0;
    const onWheel = (e: WheelEvent) => {
      if (e.deltaY < 0) stick.current = false;
    };
    const onTouchStart = (e: TouchEvent) => {
      touchY = e.touches[0]?.clientY ?? 0;
    };
    const onTouchMove = (e: TouchEvent) => {
      const y = e.touches[0]?.clientY ?? 0;
      if (y > touchY + 4) stick.current = false; // finger moving down = content scrolling up
      touchY = y;
    };
    el.addEventListener("wheel", onWheel, { passive: true });
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: true });
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
    };
  }, []);

  const last = messages[messages.length - 1];
  const signature = `${messages.length}:${last?.content.length ?? 0}:${last?.status ?? ""}`;
  useLayoutEffect(() => {
    if (stick.current) {
      const id = requestAnimationFrame(() => scrollToBottom(false));
      return () => cancelAnimationFrame(id);
    }
    return undefined;
  }, [signature, scrollToBottom]);

  // Sending a message always jumps back to the live edge.
  const lastUserId = [...messages].reverse().find((m) => m.role === "user")?.id;
  useEffect(() => {
    stick.current = true;
    scrollToBottom(true);
  }, [lastUserId, scrollToBottom]);

  const jump = () => {
    stick.current = true;
    setShowJump(false);
    scrollToBottom(true);
  };

  return (
    <div className="stream-wrap">
      <div className="stream" ref={scroller} onScroll={onScroll} role="log" aria-live="off" aria-label="Conversation">
        {messages.length === 0 ? (
          <section className="empty-state" aria-label="Quick start">
            <h2>What should we work on?</h2>
            <p>{cfg.tagline}.</p>
            <div className="starter-grid">
              {cfg.starters.map((s) => (
                <button key={s.title} type="button" className="starter-card" onClick={() => onStarter(s.prompt)}>
                  <strong>{s.title}</strong>
                  <span>{s.description}</span>
                </button>
              ))}
            </div>
          </section>
        ) : (
          messages.map((m, i) => (
            <MessageItem
              key={m.id}
              message={m}
              isLast={i === messages.length - 1}
              speaking={speakingId === m.id}
              busy={busy}
              onRegenerate={onRegenerate}
              onSpeak={onSpeak}
              onPin={onPin}
              onCopy={onCopy}
              onFollowUp={onFollowUp}
              onRetry={onRetry}
            />
          ))
        )}
      </div>
      {showJump && (
        <button type="button" className="jump-pill" onClick={jump}>
          <IconArrowDown size={16} />
          Jump to latest
        </button>
      )}
    </div>
  );
}
