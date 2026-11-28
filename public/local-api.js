/*
 * Standalone (APK) backend shim.
 * Inside the Android app there is no Node server, so this file answers the
 * app's /api/* calls locally: data lives in localStorage and chat talks to the
 * free Gemini API directly using the user's own key (stored only on the device).
 * In a normal browser served by server.js this shim stays inactive.
 */
(function () {
  const isNative = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  const forced = new URLSearchParams(location.search).has("standalone");
  if (!isNative && !forced) return;

  const realFetch = window.fetch.bind(window);
  const FREE_MODELS = ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash", "gemini-2.0-flash-lite"];
  const KEY_STORE = "gemini_api_key";

  const PERSONAS = {
    assistant: "You are a mobile-aware, 100% free-tier AI Assistant. Automatically detect the user's language (English, Nepali, Hindi, or mixed) and reply naturally in that language.",
    study: "You are a patient tutor and exam study coach. Explain step-by-step, show formulas, worked examples, and practice quiz questions.",
    creator: "You are a viral short-form video director for TikTok, Reels, and YouTube Shorts. Create hooks, scripts, shot lists, and captions.",
    boss: "You are a decisive executive operations assistant. Deliver concise bullet points, action plans, and summaries.",
    coder: "You are a senior full-stack and Android/Termux developer. Write clean, copy-paste-ready code.",
    translator: "You are a native-level multilingual translator across English, Nepali, Hindi, and global languages."
  };

  const DEFAULT_AUTOMATIONS = [
    {
      id: "auto_morning",
      name: "Morning Study & Battery Briefing",
      trigger: "manual",
      steps: [
        { type: "mobile", action: "battery" },
        { type: "ai", prompt: "Give me a 3-bullet morning motivation and study plan for today." },
        { type: "mobile", action: "vibrate", value: "250" }
      ]
    }
  ];

  // ---------- storage helpers ----------
  const load = (k, fb) => {
    try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch { return fb; }
  };
  const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const json = (obj, status = 200) =>
    new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json" } });
  const bodyOf = (init) => { try { return JSON.parse(init?.body || "{}"); } catch { return {}; } };

  // ---------- Gemini (direct, streaming) ----------
  function getKey() {
    let key = localStorage.getItem(KEY_STORE);
    if (!key) {
      key = (window.prompt("Paste your free Gemini API key (from aistudio.google.com). It is stored only on this phone:") || "").trim();
      if (key) localStorage.setItem(KEY_STORE, key);
    }
    return key;
  }

  function sse(stream) {
    const enc = new TextEncoder();
    return new Response(
      new ReadableStream({ start: (c) => stream((p) => c.enqueue(enc.encode(`data: ${JSON.stringify(p)}\n\n`)), () => c.close()) }),
      { headers: { "Content-Type": "text/event-stream" } }
    );
  }

  function chatStream(init) {
    const b = bodyOf(init);
    return sse(async (send, close) => {
      try {
        const key = getKey();
        if (!key) { send({ type: "error", error: "Gemini API key required. Get a free one at aistudio.google.com." }); return close(); }

        const model = FREE_MODELS.includes(b.model) ? b.model : "gemini-2.5-flash";
        const contents = [];
        for (const h of b.history || []) {
          if (h && typeof h.text === "string" && h.text.trim()) {
            contents.push({ role: h.role === "model" ? "model" : "user", parts: [{ text: h.text }] });
          }
        }
        const parts = [];
        for (const a of b.attachments || []) {
          if (a && a.data && a.mimeType) parts.push({ inlineData: { data: a.data, mimeType: a.mimeType } });
        }
        if ((b.message || "").trim()) parts.push({ text: b.message.trim() });
        else if (parts.length) parts.push({ text: "Analyze the attached file(s) and summarize key insights." });
        contents.push({ role: "user", parts });

        const sys = [PERSONAS[b.persona] || PERSONAS.assistant];
        if ((b.memoryFacts || "").trim()) sys.push("User Memory Facts:\n" + b.memoryFacts.trim());
        if ((b.customInstruction || "").trim()) sys.push("Custom Instructions:\n" + b.customInstruction.trim());

        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`;
        const res = await realFetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          signal: init?.signal,
          body: JSON.stringify({
            contents,
            systemInstruction: { parts: [{ text: sys.join("\n\n") }] },
            generationConfig: { temperature: Math.min(2, Math.max(0, Number(b.temperature) || 0.7)), maxOutputTokens: 4096 }
          })
        });

        if (!res.ok) {
          let msg = `Gemini error ${res.status}`;
          try { msg = (await res.json()).error?.message || msg; } catch {}
          if (res.status === 400 || res.status === 401 || res.status === 403) {
            localStorage.removeItem(KEY_STORE); // ask again next time
            msg += " — key cleared, send your message again to enter a new key.";
          }
          send({ type: "error", error: msg });
          return close();
        }

        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          const events = buf.split(/\r?\n\r?\n/);
          buf = events.pop() || "";
          for (const ev of events) {
            const line = ev.split(/\r?\n/).find((l) => l.startsWith("data:"));
            if (!line) continue;
            try {
              const data = JSON.parse(line.slice(5).trim());
              const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("");
              if (text) send({ type: "chunk", text, model });
            } catch {}
          }
        }
        send({ type: "done", model });
      } catch (e) {
        if (e.name !== "AbortError") send({ type: "error", error: e.message });
      }
      close();
    });
  }

  async function oneShot(prompt) {
    const key = getKey();
    if (!key) return "(no API key)";
    const res = await realFetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }] })
    });
    const d = await res.json();
    return d.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") || d.error?.message || "(no reply)";
  }

  // ---------- phone controls ----------
  const Native = window.Capacitor && window.Capacitor.registerPlugin ? window.Capacitor.registerPlugin("RenaDevice") : null;
  async function nativeCall(fn) {
    try { return await fn(); } catch (e) { return { ok: false, error: e.message || String(e) }; }
  }

  async function mobileControl(action, value) {
    if (Native) {
      switch (action) {
        case "flashlight_on":
        case "flashlight_off":
          return nativeCall(async () => { await Native.torch({ on: action === "flashlight_on" }); return { ok: true, message: `🔦 Flashlight ${action === "flashlight_on" ? "ON" : "OFF"}` }; });
        case "brightness":
          return nativeCall(async () => { const l = Math.min(255, Math.max(0, parseInt(value, 10) || 128)); await Native.brightness({ level: l }); return { ok: true, message: `☀️ Brightness set to ${l}/255 (this app's screen)` }; });
        case "volume":
          return nativeCall(async () => { const l = Math.min(15, Math.max(0, parseInt(value, 10) || 7)); await Native.volume({ level: l }); return { ok: true, message: `🔊 Media volume set to ${l}/15` }; });
        case "wifi":
          return nativeCall(async () => ({ ok: true, message: "📶 Wi-Fi info", data: await Native.wifi() }));
        case "toast":
        case "notify":
          return nativeCall(async () => { await Native.notify({ text: String(value || "Task complete") }); return { ok: true, message: `🔔 Notification sent: ${value || "Task complete"}` }; });
      }
    }
    switch (action) {
      case "vibrate":
        if (navigator.vibrate) { navigator.vibrate(Math.min(5000, Math.max(50, parseInt(value, 10) || 300))); return { ok: true, message: "📳 Vibrated device" }; }
        return { ok: false, error: "Vibration not supported on this device." };
      case "battery": {
        if (!navigator.getBattery) return { ok: false, error: "Battery API not available." };
        const b = await navigator.getBattery();
        return { ok: true, message: `🔋 Battery ${Math.round(b.level * 100)}% (${b.charging ? "charging" : "on battery"})` };
      }
      case "clipboard_get":
        try { return { ok: true, message: "📋 Clipboard", data: await navigator.clipboard.readText() }; }
        catch { return { ok: false, error: "Clipboard read was blocked." }; }
      case "clipboard_set":
        try { await navigator.clipboard.writeText(String(value || "")); return { ok: true, message: "📋 Copied to clipboard" }; }
        catch { return { ok: false, error: "Clipboard write was blocked." }; }
      case "open_url":
        if (!/^https?:\/\//i.test(String(value || ""))) return { ok: false, error: "Only http/https URLs allowed." };
        window.open(String(value), "_blank");
        return { ok: true, message: `🌐 Opened ${value}` };
      case "toast":
      case "notify":
        alert(String(value || "AI Assistant"));
        return { ok: true, message: `💬 ${value || "Notification shown"}` };
      case "tts":
        speechSynthesis.speak(new SpeechSynthesisUtterance(String(value || "Hello")));
        return { ok: true, message: "🗣️ Speaking" };
      case "location":
        return new Promise((resolve) =>
          navigator.geolocation.getCurrentPosition(
            (p) => resolve({ ok: true, message: "📍 Location", data: { latitude: p.coords.latitude, longitude: p.coords.longitude } }),
            () => resolve({ ok: false, error: "Location permission denied." })
          )
        );
      case "flashlight_on":
      case "flashlight_off":
      case "brightness":
      case "volume":
      case "wifi":
        return { ok: false, error: `'${action}' needs native control, which the APK doesn't have yet. Use the Termux version of this app for it.` };
      default:
        return { ok: false, error: `Unsupported action: ${action}` };
    }
  }

  // ---------- router ----------
  window.fetch = async function (input, init = {}) {
    const url = typeof input === "string" ? input : input.url;
    const path = url.startsWith("/") ? url : (() => { try { const u = new URL(url); return u.origin === location.origin ? u.pathname : null; } catch { return null; } })();
    if (!path || !path.startsWith("/api/")) return realFetch(input, init);
    const method = (init.method || "GET").toUpperCase();
    const b = bodyOf(init);
    const id = decodeURIComponent(path.split("/")[3] || "");

    if (path === "/api/health") return json({ status: "ok", termuxAutomationEnabled: false, freeModels: FREE_MODELS, hasApiKey: !!localStorage.getItem(KEY_STORE) });
    if (path === "/api/chat/stream") return chatStream(init);

    if (path === "/api/mobile/control") {
      const r = await mobileControl(b.action, b.value);
      return json({ termuxEnabled: false, executedOnOS: false, ...r }, r.ok ? 200 : 400);
    }

    if (path.startsWith("/api/sessions")) {
      const s = load("ai_sessions", {});
      if (method === "GET") return json({ sessions: Object.values(s).sort((a, c) => (c.updatedAt || 0) - (a.updatedAt || 0)) });
      if (method === "DELETE") { delete s[id]; save("ai_sessions", s); return json({ ok: true }); }
      if (!b.id) return json({ error: "Session id required." }, 400);
      s[b.id] = { id: b.id, title: b.title || "Untitled Chat", persona: b.persona || "assistant", messages: b.messages || [], updatedAt: Date.now() };
      save("ai_sessions", s);
      return json({ ok: true });
    }

    if (path.startsWith("/api/notes")) {
      let n = load("ai_notes", []);
      if (method === "GET") return json({ notes: n });
      if (method === "DELETE") { n = n.filter((x) => x.id !== id); save("ai_notes", n); return json({ ok: true, notes: n }); }
      if (!(b.text || "").trim()) return json({ error: "Note text required." }, 400);
      n.unshift({ id: "note_" + Date.now(), text: b.text.trim(), createdAt: Date.now() });
      save("ai_notes", n);
      return json({ ok: true, notes: n });
    }

    if (path.startsWith("/api/automations")) {
      let a = load("ai_automations", DEFAULT_AUTOMATIONS);
      if (method === "GET") return json({ automations: a });
      if (method === "DELETE") { a = a.filter((x) => x.id !== id); save("ai_automations", a); return json({ ok: true, automations: a }); }
      if (!b.name || !Array.isArray(b.steps) || !b.steps.length) return json({ error: "Routine name and at least one step are required." }, 400);
      const item = { id: "auto_" + Date.now(), name: b.name.trim(), trigger: b.trigger || "manual", steps: b.steps };
      a.unshift(item);
      save("ai_automations", a);
      return json({ ok: true, automation: item, automations: a });
    }

    if (path === "/api/webhook/trigger") {
      // Tasker/MacroDroid webhooks need a server; in-app we only run routines on demand.
      const routine = load("ai_automations", DEFAULT_AUTOMATIONS).find((x) => x.id === b.automationId);
      if (!routine) return json({ error: "Webhook triggers need the server version. Pass a valid automationId to run a routine in-app." }, 404);
      const logs = [];
      for (const st of routine.steps) {
        if (st.type === "mobile") { const r = await mobileControl(st.action, st.value || ""); logs.push(r.message || r.error); }
        else if (st.type === "ai") logs.push("AI: " + (await oneShot(st.prompt || "Hello")));
      }
      return json({ ok: true, routine: routine.name, logs });
    }

    return json({ error: "Not available in the app." }, 404);
  };
})();
