# AI Assistant — 100% Free Models + Mobile Controls & Automation

A zero-cost-tier AI Assistant built with **Node.js**, **Express**, **`@google/genai`**, **Web Hardware APIs**, and **Android Termux:API** automation.

## Mobile Device Controls Included
1. **Browser Mobile APIs (Works on any Android/iOS browser):**
   - Vibration motor (`navigator.vibrate`)
   - Battery percentage & charging status (`navigator.getBattery`)
   - Screen Wake-Lock (`navigator.wakeLock`)
   - GPS Geolocation (`navigator.geolocation`)
   - Android Native Share Sheet (`navigator.share`)
   - Camera Vision & Speech-to-Text voice control
2. **Native Android Hardware Bridge via Termux:API (`ENABLE_TERMUX_AUTOMATION=true`):**
   - **Flashlight / Torch** ON & OFF (`termux-torch`)
   - **Screen Brightness** (`0–255` via `termux-brightness`)
   - **Media Volume** (`0–15` via `termux-volume`)
   - **System Notifications & Toasts** (`termux-notification`, `termux-toast`)
   - **Clipboard Read/Write** (`termux-clipboard-get`, `termux-clipboard-set`)
   - **Wi-Fi Info & App/URL Launcher** (`termux-wifi-connectioninfo`, `termux-open-url`)
3. **Natural Language Device Commands:**
   Type or speak: *"turn on flashlight"*, *"turn off flashlight"*, *"vibrate phone"*, *"check battery"*, *"set brightness 40"*, *"set volume 10"*, or *"open youtube"*.

## Automation & Routines Engine
- Build multi-step routines combining **Mobile Controls** + **Free-Tier Gemini Prompts** in the **⚡ Auto** modal.
- Trigger any routine or device command externally from **Tasker**, **MacroDroid**, or **Termux:Widget** via `POST /api/webhook/trigger`.

## Quick Setup on Android (Termux)
```bash
bash scripts/termux-setup.sh
# Add your free GEMINI_API_KEY from https://aistudio.google.com/ into .env
npm start
```
