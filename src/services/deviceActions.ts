import { Capacitor, registerPlugin } from "@capacitor/core";
import type { DeviceActionResult } from "../types/assistant";

/** Native bridge implemented in native/RenaDevicePlugin.java (copied into the Android project by CI). */
interface RenaDevicePlugin {
  torch(options: { on: boolean }): Promise<void>;
  brightness(options: { level: number }): Promise<void>;
  volume(options: { level: number }): Promise<{ level: number }>;
}

const Native = registerPlugin<RenaDevicePlugin>("RenaDevice");

export interface DeviceAction {
  id: string;
  label: string;
  /** Return the regex match when this action should handle the text, otherwise null. */
  match: (text: string) => RegExpMatchArray | null;
  run: (m: RegExpMatchArray) => Promise<DeviceActionResult>;
}

const isNative = () => Capacitor.isNativePlatform();
const needsApp = (what: string): DeviceActionResult => ({ ok: false, message: `${what} needs the Android app. Install the APK to use it.` });
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const rx = (re: RegExp) => (t: string) => t.match(re);

const registry: DeviceAction[] = [
  {
    id: "flashlight",
    label: "Flashlight",
    match: rx(/^(?:please\s+)?turn\s+(on|off)\s+(?:the\s+)?(?:flash\s?light|torch)\b/i),
    run: async (m) => {
      if (!isNative()) return needsApp("The flashlight");
      const on = m[1].toLowerCase() === "on";
      await Native.torch({ on });
      return { ok: true, message: `Flashlight turned ${on ? "on" : "off"}.` };
    }
  },
  {
    id: "battery",
    label: "Battery",
    match: rx(/^(?:please\s+)?(?:check|show|what(?:'s| is))\s+(?:my\s+|the\s+)?battery\b/i),
    run: async () => {
      const nav = navigator as Navigator & { getBattery?: () => Promise<{ level: number; charging: boolean }> };
      if (!nav.getBattery) return { ok: false, message: "This device doesn't report battery status to apps." };
      const b = await nav.getBattery();
      return { ok: true, message: `Battery is at ${Math.round(b.level * 100)}% and ${b.charging ? "charging" : "not charging"}.` };
    }
  },
  {
    id: "vibrate",
    label: "Vibrate",
    match: rx(/^(?:please\s+)?vibrate\b/i),
    run: async () => {
      if (!navigator.vibrate) return { ok: false, message: "This device can't vibrate from the app." };
      navigator.vibrate(300);
      return { ok: true, message: "Vibrated the phone." };
    }
  },
  {
    id: "brightness",
    label: "Brightness",
    match: rx(/^(?:please\s+)?set\s+(?:the\s+)?brightness\s+(?:to\s+)?(\d{1,3})\s*%?/i),
    run: async (m) => {
      if (!isNative()) return needsApp("Brightness");
      const pct = clamp(parseInt(m[1], 10), 0, 100);
      await Native.brightness({ level: Math.round((pct / 100) * 255) });
      return { ok: true, message: `Brightness set to ${pct}% for this app's screen.` };
    }
  },
  {
    id: "volume",
    label: "Volume",
    match: rx(/^(?:please\s+)?set\s+(?:the\s+)?(?:media\s+)?volume\s+(?:to\s+)?(\d{1,3})\s*%?/i),
    run: async (m) => {
      if (!isNative()) return needsApp("Volume");
      const pct = clamp(parseInt(m[1], 10), 0, 100);
      await Native.volume({ level: Math.round((pct / 100) * 15) });
      return { ok: true, message: `Media volume set to ${pct}%.` };
    }
  }
];

/** Add your own action at startup. See the architecture guide in README.md. */
export function registerAction(action: DeviceAction): void {
  registry.unshift(action);
}

export function listActions(): DeviceAction[] {
  return [...registry];
}

/** Only short, command-like messages are treated as actions so normal questions never get hijacked. */
export function matchAction(text: string): { action: DeviceAction; match: RegExpMatchArray } | null {
  const t = text.trim();
  if (t.length === 0 || t.length > 70) return null;
  for (const action of registry) {
    const match = action.match(t);
    if (match) return { action, match };
  }
  return null;
}
