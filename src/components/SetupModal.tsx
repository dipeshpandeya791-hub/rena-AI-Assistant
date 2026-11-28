import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { IconKey } from "./icons";

interface Props {
  open: boolean;
  /** True when the key was rejected by Google, so the dialog explains what to fix. */
  rejected: boolean;
  onSave: (key: string) => void;
  onClose: () => void;
  canClose: boolean;
}

export function SetupModal({ open, rejected, onSave, onClose, canClose }: Props) {
  const [value, setValue] = useState("");
  const [touched, setTouched] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setValue("");
      setTouched(false);
      window.setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !canClose) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, canClose, onClose]);

  if (!open) return null;

  const trimmed = value.trim();
  const invalid = trimmed.length < 20 || /\s/.test(trimmed);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!invalid) onSave(trimmed);
  };

  return (
    <div className="modal-backdrop" role="presentation">
      <form className="modal glass" role="dialog" aria-modal="true" aria-labelledby="setup-title" onSubmit={submit}>
        <div className="modal-icon" aria-hidden="true">
          <IconKey size={22} />
        </div>
        <h2 id="setup-title">Connect Rena to Gemini</h2>
        <p className="modal-copy">Rena uses your own free Gemini key. It stays on this phone and is sent only to Google when you chat.</p>
        <label htmlFor="api-key" className="field-label">
          Gemini API key
        </label>
        <input
          id="api-key"
          ref={inputRef}
          className={`field${(touched && invalid) || rejected ? " has-error" : ""}`}
          type="password"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder="Paste your key here"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-invalid={(touched && invalid) || rejected}
          aria-describedby="key-help"
        />
        <p id="key-help" className={`field-help${(touched && invalid) || rejected ? " is-error" : ""}`} role={touched && invalid ? "alert" : undefined}>
          {rejected && !touched
            ? "Google rejected the saved key. Paste a new one to continue."
            : touched && invalid
              ? "That doesn't look like a full key. Copy the whole value, with no spaces."
              : "Get a free key at aistudio.google.com/apikey."}
        </p>
        <div className="modal-actions">
          {canClose && (
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
          )}
          <button type="submit" className="btn btn-primary">
            Save key and start
          </button>
        </div>
      </form>
    </div>
  );
}
