import { useEffect } from "react";
import { MODES } from "../config/modes";
import type { ChatSession, VoiceSettings } from "../types/assistant";
import { IconKey, IconPlus, IconTrash, IconX } from "./icons";

interface Props {
  open: boolean;
  sessions: ChatSession[];
  activeId: string;
  voice: VoiceSettings;
  hasKey: boolean;
  onClose: () => void;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onNew: () => void;
  onVoiceChange: (v: VoiceSettings) => void;
  onChangeKey: () => void;
}

const LANGS: { tag: string; label: string }[] = [
  { tag: "en-US", label: "English" },
  { tag: "ne-NP", label: "Nepali" },
  { tag: "hi-IN", label: "Hindi" }
];

function ago(ts: number): string {
  const s = Math.max(1, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
}

export function SessionDrawer({ open, sessions, activeId, voice, hasKey, onClose, onSelect, onDelete, onNew, onVoiceChange, onChangeKey }: Props) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const sorted = [...sessions].sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <>
      <div className={`drawer-scrim${open ? " is-open" : ""}`} onClick={onClose} aria-hidden="true" />
      <aside className={`drawer glass${open ? " is-open" : ""}`} aria-label="Chat history and settings" aria-hidden={!open} {...(open ? {} : { inert: "" as unknown as undefined })}>
        <div className="drawer-head">
          <h2>History</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close history">
            <IconX />
          </button>
        </div>
        <button type="button" className="btn btn-primary drawer-new" onClick={() => { onNew(); onClose(); }}>
          <IconPlus size={18} />
          New chat
        </button>
        <ul className="session-list">
          {sorted.map((s) => (
            <li key={s.id} className={s.id === activeId ? "is-active" : ""}>
              <button type="button" className="session-main" onClick={() => { onSelect(s.id); onClose(); }} data-mode={s.mode}>
                <strong>{s.title}</strong>
                <span>
                  {MODES[s.mode].label} · {s.messages.length} messages · {ago(s.updatedAt)}
                </span>
              </button>
              <button type="button" className="icon-btn" onClick={() => onDelete(s.id)} aria-label={`Delete chat ${s.title}`}>
                <IconTrash size={18} />
              </button>
            </li>
          ))}
        </ul>
        <section className="drawer-settings" aria-label="Voice and key settings">
          <h3>Voice</h3>
          <label className="setting-row">
            <span>Language</span>
            <select value={voice.lang} onChange={(e) => onVoiceChange({ ...voice, lang: e.target.value })}>
              {LANGS.map((l) => (
                <option key={l.tag} value={l.tag}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
          <label className="setting-row">
            <span>Read replies aloud</span>
            <input type="checkbox" checked={voice.autoSpeak} onChange={(e) => onVoiceChange({ ...voice, autoSpeak: e.target.checked })} />
          </label>
          <button type="button" className="btn btn-ghost" onClick={() => { onChangeKey(); onClose(); }}>
            <IconKey size={18} />
            {hasKey ? "Change Gemini key" : "Add Gemini key"}
          </button>
        </section>
      </aside>
    </>
  );
}
