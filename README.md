# Rena AI Assistant

A Gemini-powered assistant with a holographic HUD interface. It runs as a web app (Vite + React + TypeScript) and as an Android APK (Capacitor). The Node/Express version it grew from is kept in `legacy/`.

## Project layout

```
rena-ai-assistant/
├── index.html
├── vite.config.ts · tsconfig.json · capacitor.config.json
├── .env.example                 VITE_GEMINI_API_KEY, VITE_GEMINI_MODEL
├── native/                      Android plugin (RenaDevice) copied in by CI
├── .github/workflows/build-apk.yml
├── legacy/                      Previous Express server + vanilla PWA
└── src/
    ├── main.tsx · App.tsx · index.css
    ├── types/assistant.ts       Shared types
    ├── config/modes.ts          Modes: accent, system prompt, starter cards
    ├── state/assistantMachine.ts  FSM transition table + reducer
    ├── services/
    │   ├── aiService.ts         Gemini streaming, token count, follow-ups, input validation
    │   ├── storageService.ts    Versioned localStorage, API key, IndexedDB response cache
    │   └── deviceActions.ts     Device command registry (flashlight, battery, ...)
    ├── hooks/
    │   ├── useAssistantEngine.ts  Orchestrates FSM, streaming, sessions, abort
    │   ├── useVoice.ts          Speech recognition, mic spectrum, text-to-speech
    │   └── useToast.ts
    ├── utils/
    │   ├── errorHandler.ts      Error classification + retry with backoff
    │   ├── markdown.ts          marked + highlight.js + DOMPurify
    │   └── id.ts
    └── components/
        ├── HolographicCore.tsx  Canvas orb, one animation per state
        ├── HudHeader.tsx        Orb, telemetry pill, mode chips
        ├── MessageStream.tsx    Messages, smart auto-scroll, Jump to Latest
        ├── CommandDock.tsx      Input, attachments, mic, Send/Stop
        ├── SessionDrawer.tsx    History, voice settings, key change
        ├── SetupModal.tsx       API key entry
        └── icons.tsx
```

## Run it

```bash
cp .env.example .env.local     # optional: set VITE_GEMINI_API_KEY for local dev
npm install
npm run dev                    # http://localhost:5173
npm run typecheck
npm run build                  # outputs dist/
```

Without a key in the environment, the app opens a setup modal and stores the key in this browser only.

## Architecture

**State machine.** `assistantMachine.ts` defines every legal move between `IDLE`, `LISTENING`, `THINKING`, `STREAMING`, `EXECUTING` and `ERROR`. Illegal events are ignored, so the UI cannot land in an impossible state. `useAssistantEngine` is the only place that dispatches events.

**Streaming.** `aiService.streamChat` reads Gemini's SSE stream. Chunks go into a buffer and are flushed to React at most every ~60 ms through `requestAnimationFrame`, so long answers never freeze the page. A watchdog aborts a request that fails to connect within 20 s or stalls for 30 s.

**Cancellation.** One `AbortController` per request. The Send button turns into Stop while the machine is busy; Stop aborts the fetch, keeps the partial text and marks the message as stopped.

**Errors.** `classifyError` maps failures (offline, timeout, 429, invalid key, bad payload, safety block) to a user-facing message and a recovery action. `withRetry` retries up to 3 times with exponential backoff and jitter, honours `Retry-After`, and only retries before the first token arrives, so a reply is never duplicated.

**Security.** Model output goes through `marked`, then `DOMPurify` with an allow-list of tags and attributes. Images are removed, links open with `rel="noopener noreferrer"`. Input is validated for empty and oversized prompts and attachments before any request.

**Storage.** `storageService` keeps chat sessions, mode, voice and overlay settings under a versioned key and migrates older shapes. Attachment bytes are never persisted. If the quota is hit, the oldest sessions are dropped. Short identical prompts can be served from an IndexedDB cache (24 h TTL).

## Customization

### Add an AI mode

Edit `src/config/modes.ts`:

1. Add the id to `ModeId` in `src/types/assistant.ts` and to `MODE_ORDER`.
2. Add an entry to `MODES` with `label`, `accent`, `systemPrompt` and four `starters`.
3. Add a rule in `src/index.css`:
   ```css
   [data-mode="research"] { --accent-primary: #f43f5e; --accent-glow: rgba(244, 63, 94, 0.45); }
   .mode-chip[data-mode="research"] { --c: #f43f5e; --g: rgba(244, 63, 94, 0.35); }
   ```

### Add a device or tool action

Actions run before the model is called, for short commands such as "turn on the flashlight".

```ts
import { registerAction } from "./services/deviceActions";

registerAction({
  id: "open-wifi-settings",
  label: "Open Wi-Fi settings",
  match: (text) => text.match(/\b(open|show)\b.*\bwi-?fi\b.*\bsettings\b/i),
  run: async () => ({ ok: true, message: "Opened Wi-Fi settings." })
});
```

For hardware access, add a method to `native/RenaDevicePlugin.java` (annotate it `@PluginMethod`), declare it in the plugin interface in `deviceActions.ts`, and call it from the action. CI copies `native/*.java` into the generated Android project.

### Deploy securely

- `VITE_` variables are compiled into the JavaScript bundle. Anyone who gets the web build or the APK can read that key.
- For personal use, leave `VITE_GEMINI_API_KEY` empty and paste the key in the setup modal. It stays on the device.
- For a public build, put a small proxy in front of Gemini (a Cloudflare Worker, for example) that holds the key and rate-limits per user. Then change `API_BASE` in `aiService.ts` to the proxy URL.
- Restrict any key you do ship in Google AI Studio to your app and set a quota.

## Android APK

Every push to `main` runs `.github/workflows/build-apk.yml`: type-check, `vite build`, `cap add android`, permission patch, plugin copy, `cap sync`, `gradlew assembleDebug`. The APK is attached to the `latest-apk` release.

Known limits: Android WebView has no `SpeechRecognition`, so voice typing may be unavailable (the mic button says so); screen brightness only changes the app window; the APK is debug-signed, so it is for sideloading, not Play Store.
