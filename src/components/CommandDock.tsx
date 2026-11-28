import { useCallback, useEffect, useRef, useState } from "react";
import type { ChangeEvent, ClipboardEvent, KeyboardEvent } from "react";
import { LIMITS, validateInput } from "../services/aiService";
import { isBusy } from "../state/assistantMachine";
import type { AssistantState, Attachment } from "../types/assistant";
import { uid } from "../utils/id";
import { IconClipboard, IconFile, IconMic, IconPaperclip, IconSend, IconStop, IconX } from "./icons";

interface Props {
  state: AssistantState;
  interim: string;
  voiceSupported: boolean;
  /** Returns true when the message was accepted, so the dock can clear itself. */
  onSend: (text: string, attachments: Attachment[]) => boolean;
  onStop: () => void;
  onToggleMic: (onFinal: (text: string) => void) => void;
  onNotify: (message: string) => void;
  /** Text pushed in from outside (e.g. a starter card). Changing `id` re-applies it. */
  draft: { id: number; text: string } | null;
}

function readFile(file: File): Promise<Attachment> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Couldn't read ${file.name}.`));
    reader.onload = () => {
      const url = String(reader.result);
      const comma = url.indexOf(",");
      resolve({
        id: uid(),
        name: file.name || "pasted-image",
        mimeType: file.type || "application/octet-stream",
        size: file.size,
        data: comma >= 0 ? url.slice(comma + 1) : "",
        previewUrl: file.type.startsWith("image/") ? url : undefined
      });
    };
    reader.readAsDataURL(file);
  });
}

export function CommandDock({ state, interim, voiceSupported, onSend, onStop, onToggleMic, onNotify, draft }: Props) {
  const [text, setText] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const busy = isBusy(state);
  const listening = state === "LISTENING";
  const canSend = text.trim().length > 0 || attachments.length > 0;

  const resize = useCallback(() => {
    const el = areaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, []);
  useEffect(resize, [text, resize]);

  useEffect(() => {
    if (draft) {
      setText(draft.text);
      areaRef.current?.focus();
    }
  }, [draft]);

  const addFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      try {
        const next = await Promise.all(files.map(readFile));
        setAttachments((prev) => {
          const merged = [...prev, ...next];
          const err = validateInput("x", merged);
          if (err) {
            setProblem(err);
            return prev;
          }
          setProblem(null);
          return merged;
        });
      } catch (e) {
        setProblem(e instanceof Error ? e.message : "Couldn't read that file.");
      }
    },
    []
  );

  const onFiles = (e: ChangeEvent<HTMLInputElement>) => {
    void addFiles(Array.from(e.target.files ?? []));
    e.target.value = "";
  };

  const onPaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const files = Array.from(e.clipboardData.files);
    if (files.length > 0) {
      e.preventDefault();
      void addFiles(files);
    }
  };

  const pasteSnippet = async () => {
    try {
      const clip = (await navigator.clipboard.readText()).trim();
      if (!clip) {
        onNotify("Your clipboard is empty.");
        return;
      }
      const quoted = clip.split("\n").map((l) => `> ${l}`).join("\n");
      setText((t) => `${t}${t ? "\n\n" : ""}Context:\n${quoted}\n\n`);
      areaRef.current?.focus();
    } catch {
      onNotify("Allow clipboard access, or paste into the box directly.");
    }
  };

  const submit = () => {
    if (busy) return;
    const err = validateInput(text, attachments);
    if (err) {
      setProblem(err);
      return;
    }
    if (onSend(text, attachments)) {
      setText("");
      setAttachments([]);
      setProblem(null);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  const mic = () => onToggleMic((finalText) => setText((t) => `${t}${t && !t.endsWith(" ") ? " " : ""}${finalText}`));

  return (
    <div className="dock glass">
      {listening && (
        <div className="interim" role="status" aria-live="polite">
          <span className="interim-dot" aria-hidden="true" />
          {interim || "Listening… start speaking"}
        </div>
      )}
      {attachments.length > 0 && (
        <ul className="attach-row" aria-label="Attachments">
          {attachments.map((a) => (
            <li key={a.id} className="attach-thumb">
              {a.previewUrl ? <img src={a.previewUrl} alt={a.name} /> : <IconFile size={22} />}
              <span className="attach-name">{a.name}</span>
              <button type="button" className="attach-remove" onClick={() => setAttachments((p) => p.filter((x) => x.id !== a.id))} aria-label={`Remove ${a.name}`}>
                <IconX size={12} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {problem && (
        <p className="dock-problem" role="alert">
          {problem}
        </p>
      )}
      <div className="dock-row">
        <div className="dock-tools">
          <button type="button" className="icon-btn" onClick={() => fileRef.current?.click()} aria-label="Attach an image or file" disabled={busy}>
            <IconPaperclip />
          </button>
          <button type="button" className="icon-btn" onClick={() => void pasteSnippet()} aria-label="Paste clipboard as context" disabled={busy}>
            <IconClipboard />
          </button>
          <input ref={fileRef} type="file" accept="image/*,application/pdf,text/*" multiple hidden onChange={onFiles} />
        </div>
        <textarea
          ref={areaRef}
          className="dock-input"
          rows={1}
          value={text}
          placeholder="Message Rena…"
          aria-label="Message"
          maxLength={LIMITS.maxChars + 500}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
        />
        <button
          type="button"
          className={`icon-btn mic-btn${listening ? " is-listening" : ""}`}
          onClick={mic}
          disabled={busy || !voiceSupported}
          aria-pressed={listening}
          aria-label={voiceSupported ? (listening ? "Stop voice input" : "Start voice input") : "Voice input isn't supported here"}
          title={voiceSupported ? "Voice input" : "Voice input isn't supported in this view"}
        >
          <IconMic />
        </button>
        <button
          type="button"
          className={`send-btn${busy ? " is-stop" : ""}`}
          onClick={busy ? onStop : submit}
          disabled={!busy && !canSend}
          aria-label={busy ? "Stop generating" : "Send message"}
        >
          <span className="send-icon send-icon-go">
            <IconSend size={22} />
          </span>
          <span className="send-icon send-icon-stop">
            <IconStop size={22} />
          </span>
        </button>
      </div>
    </div>
  );
}
