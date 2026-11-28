import { useCallback, useEffect, useRef, useState } from "react";

export interface ToastState {
  id: number;
  text: string;
}

export function useToast(durationMs = 2400) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const counter = useRef(0);

  const notify = useCallback(
    (text: string) => {
      counter.current += 1;
      setToast({ id: counter.current, text });
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setToast(null), durationMs);
    },
    [durationMs]
  );

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );

  return { toast, notify };
}
