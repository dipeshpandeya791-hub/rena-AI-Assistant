import express from "express";
import dotenv from "dotenv";
import path from "path";
import fs from "fs";
import { execFile } from "child_process";
import { promisify } from "util";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const ENABLE_TERMUX = String(process.env.ENABLE_TERMUX_AUTOMATION || "false").toLowerCase() === "true";

app.use(express.json({ limit: "25mb" }));
app.use(express.static(path.join(__dirname, "public")));

const DATA_DIR = path.join(__dirname, "data");
const SESSIONS_FILE = path.join(DATA_DIR, "sessions.json");
const NOTES_FILE = path.join(DATA_DIR, "notes.json");
const AUTOMATIONS_FILE = path.join(DATA_DIR, "automations.json");

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(SESSIONS_FILE)) fs.writeFileSync(SESSIONS_FILE, JSON.stringify({}), "utf-8");
if (!fs.existsSync(NOTES_FILE)) fs.writeFileSync(NOTES_FILE, JSON.stringify([]), "utf-8");
if (!fs.existsSync(AUTOMATIONS_FILE)) {
  fs.writeFileSync(
    AUTOMATIONS_FILE,
    JSON.stringify(
      [
        {
          id: "auto_morning",
          name: "Morning Study & Battery Briefing",
          trigger: "manual",
          steps: [
            { type: "mobile", action: "battery" },
            { type: "ai", prompt: "Give me a 3-bullet morning motivation and study plan for today." },
            { type: "mobile", action: "vibrate", value: "250" }
          ]
        },
        {
          id: "auto_night",
          name: "Night Focus Mode (Dim + DND + Timer)",
          trigger: "manual",
          steps: [
            { type: "mobile", action: "brightness", value: "20" },
            { type: "mobile", action: "volume", value: "0" },
            { type: "mobile", action: "toast", value: "Night Focus Mode Activated" }
          ]
        }
      ],
      null,
      2
    ),
    "utf-8"
  );
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf-8"));
  } catch {
    return fallback;
  }
}

function writeJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), "utf-8");
}

// Strict Free-Tier Gemini Models Allowlist
const FREE_MODELS = new Set([
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
  "gemini-2.0-flash-lite"
]);

function resolveFreeModel(requested) {
  return FREE_MODELS.has(requested) ? requested : "gemini-2.5-flash";
}

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const PERSONA_INSTRUCTIONS = {
  assistant:
    "You are a mobile-aware, 100% free-tier AI Assistant. Automatically detect the user's language (English, Nepali, Hindi, or mixed) and reply naturally in that language. When the user asks to control phone settings or automate tasks, explain or confirm the mobile action clearly.",
  study:
    "You are a patient tutor and exam study coach. Explain step-by-step, show formulas, worked examples, and practice quiz questions.",
  creator:
    "You are a viral short-form video director for TikTok, Reels, and YouTube Shorts. Create hooks, scripts, shot lists, and captions.",
  boss:
    "You are a decisive executive operations assistant. Deliver concise bullet points, action plans, and summaries.",
  coder:
    "You are a senior full-stack and Android/Termux developer. Write clean, copy-paste-ready code.",
  translator:
    "You are a native-level multilingual translator across English, Nepali, Hindi, and global languages."
};

function buildContents(history = [], message = "", attachments = []) {
  const contents = [];
  for (const item of history) {
    if (!item || typeof item.text !== "string" || !item.text.trim()) continue;
    contents.push({
      role: item.role === "model" ? "model" : "user",
      parts: [{ text: item.text }]
    });
  }
  const currentParts = [];
  if (Array.isArray(attachments)) {
    for (const att of attachments) {
      if (att && att.data && att.mimeType) {
        currentParts.push({ inlineData: { data: att.data, mimeType: att.mimeType } });
      }
    }
  }
  if (message && message.trim()) {
    currentParts.push({ text: message.trim() });
  } else if (currentParts.length > 0) {
    currentParts.push({ text: "Analyze the attached file(s) and summarize key insights." });
  }
  contents.push({ role: "user", parts: currentParts });
  return contents;
}

// SSE Streaming Endpoint (Free-tier models only)
app.post("/api/chat/stream", async (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  const sendEvent = (payload) => res.write(`data: ${JSON.stringify(payload)}\n\n`);

  try {
    const {
      message = "",
      history = [],
      persona = "assistant",
      customInstruction = "",
      memoryFacts = "",
      model = "gemini-2.5-flash",
      temperature = 0.7,
      maxOutputTokens = 2048,
      attachments = []
    } = req.body;

    if (!process.env.GEMINI_API_KEY) {
      sendEvent({
        type: "error",
        error: "GEMINI_API_KEY missing in .env. Get a free key at https://aistudio.google.com/ (or use Offline / Mobile Controls)."
      });
      return res.end();
    }

    if (!message.trim() && (!attachments || attachments.length === 0)) {
      sendEvent({ type: "error", error: "Message or attachment is required." });
      return res.end();
    }

    const safeModel = resolveFreeModel(model);
    const baseInstruction = PERSONA_INSTRUCTIONS[persona] || PERSONA_INSTRUCTIONS.assistant;
    const blocks = [baseInstruction];
    if (memoryFacts.trim()) blocks.push(`User Memory Facts:\n${memoryFacts.trim()}`);
    if (customInstruction.trim()) blocks.push(`Custom Instructions:\n${customInstruction.trim()}`);

    const stream = await ai.models.generateContentStream({
      model: safeModel,
      contents: buildContents(history, message, attachments),
      config: {
        systemInstruction: blocks.join("\n\n"),
        temperature: Math.min(2, Math.max(0, Number(temperature) || 0.7)),
        maxOutputTokens: Math.min(8192, Math.max(128, Number(maxOutputTokens) || 2048))
      }
    });

    for await (const chunk of stream) {
      if (chunk.text) sendEvent({ type: "chunk", text: chunk.text, model: safeModel });
    }
    sendEvent({ type: "done", model: safeModel });
    res.end();
  } catch (error) {
    sendEvent({ type: "error", error: error?.message || "Free-tier API error." });
    res.end();
  }
});

// Safe Allowlisted Termux:API Hardware & OS Bridge (Zero Shell Injection)
async function runSafeTermuxAction(action, value = "") {
  if (!ENABLE_TERMUX) {
    return {
      executedOnOS: false,
      message: `Browser/Web simulation mode active for '${action}'. Set ENABLE_TERMUX_AUTOMATION=true in .env on Android Termux for native hardware control.`
    };
  }

  switch (action) {
    case "flashlight_on":
      await execFileAsync("termux-torch", ["on"]);
      return { executedOnOS: true, message: "🔦 Android Flashlight turned ON" };
    case "flashlight_off":
      await execFileAsync("termux-torch", ["off"]);
      return { executedOnOS: true, message: "🔦 Android Flashlight turned OFF" };
    case "vibrate": {
      const ms = String(Math.min(5000, Math.max(50, parseInt(value, 10) || 300)));
      await execFileAsync("termux-vibrate", ["-d", ms]);
      return { executedOnOS: true, message: `📳 Vibrated device for ${ms}ms` };
    }
    case "brightness": {
      const lvl = String(Math.min(255, Math.max(0, parseInt(value, 10) || 128)));
      await execFileAsync("termux-brightness", [lvl]);
      return { executedOnOS: true, message: `☀️ Screen brightness set to ${lvl}/255` };
    }
    case "volume": {
      const vol = String(Math.min(15, Math.max(0, parseInt(value, 10) || 7)));
      await execFileAsync("termux-volume", ["music", vol]);
      return { executedOnOS: true, message: `🔊 Media volume set to ${vol}/15` };
    }
    case "battery": {
      const { stdout } = await execFileAsync("termux-battery-status", []);
      return { executedOnOS: true, data: JSON.parse(stdout), message: "🔋 Fetched Android battery status" };
    }
    case "wifi": {
      const { stdout } = await execFileAsync("termux-wifi-connectioninfo", []);
      return { executedOnOS: true, data: JSON.parse(stdout), message: "📶 Fetched Wi-Fi connection info" };
    }
    case "clipboard_get": {
      const { stdout } = await execFileAsync("termux-clipboard-get", []);
      return { executedOnOS: true, data: stdout, message: "📋 Read Android clipboard" };
    }
    case "clipboard_set": {
      await execFileAsync("termux-clipboard-set", [String(value || "")]);
      return { executedOnOS: true, message: "📋 Copied text to Android clipboard" };
    }
    case "toast": {
      await execFileAsync("termux-toast", [String(value || "AI Assistant")]);
      return { executedOnOS: true, message: `💬 Showed Android toast: ${value}` };
    }
    case "notify": {
      await execFileAsync("termux-notification", ["--title", "AI Assistant", "--content", String(value || "Task complete")]);
      return { executedOnOS: true, message: `🔔 Sent Android notification: ${value}` };
    }
    case "tts": {
      await execFileAsync("termux-tts-speak", [String(value || "Hello")]);
      return { executedOnOS: true, message: "🗣️ Spoke via Android native TTS engine" };
    }
    case "open_url": {
      const safeUrl = String(value || "").trim();
      if (!/^https?:\/\//i.test(safeUrl)) throw new Error("Only http/https URLs allowed");
      await execFileAsync("termux-open-url", [safeUrl]);
      return { executedOnOS: true, message: `🌐 Opened URL on Android: ${safeUrl}` };
    }
    case "location": {
      const { stdout } = await execFileAsync("termux-location", ["-p", "network"]);
      return { executedOnOS: true, data: JSON.parse(stdout), message: "📍 Fetched GPS/Network location" };
    }
    default:
      throw new Error(`Unsupported mobile action: ${action}`);
  }
}

app.post("/api/mobile/control", async (req, res) => {
  try {
    const { action, value = "" } = req.body;
    if (!action) return res.status(400).json({ error: "Action is required." });
    const result = await runSafeTermuxAction(action, value);
    res.json({ ok: true, termuxEnabled: ENABLE_TERMUX, ...result });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

// Automations & Routines CRUD + MacroDroid/Tasker Incoming Webhook
app.get("/api/automations", (_req, res) => {
  res.json({ automations: readJson(AUTOMATIONS_FILE, []) });
});

app.post("/api/automations", (req, res) => {
  const { name, trigger = "manual", steps = [] } = req.body;
  if (!name || !Array.isArray(steps) || steps.length === 0) {
    return res.status(400).json({ error: "Routine name and at least one step are required." });
  }
  const list = readJson(AUTOMATIONS_FILE, []);
  const item = { id: `auto_${Date.now()}`, name: name.trim(), trigger, steps };
  list.unshift(item);
  writeJson(AUTOMATIONS_FILE, list);
  res.json({ ok: true, automation: item, automations: list });
});

app.delete("/api/automations/:id", (req, res) => {
  const list = readJson(AUTOMATIONS_FILE, []).filter((a) => a.id !== req.params.id);
  writeJson(AUTOMATIONS_FILE, list);
  res.json({ ok: true, automations: list });
});

// Incoming Webhook for Tasker / MacroDroid / Termux Widget / Home Screen Shortcut
app.post("/api/webhook/trigger", async (req, res) => {
  try {
    const { automationId, command, prompt } = req.body;
    if (automationId) {
      const routine = readJson(AUTOMATIONS_FILE, []).find((a) => a.id === automationId);
      if (!routine) return res.status(404).json({ error: "Automation not found." });
      const logs = [];
      for (const step of routine.steps) {
        if (step.type === "mobile") {
          const out = await runSafeTermuxAction(step.action, step.value || "");
          logs.push(out.message);
        } else if (step.type === "ai" && process.env.GEMINI_API_KEY) {
          const r = await ai.models.generateContent({
            model: "gemini-2.5-flash-lite",
            contents: [{ role: "user", parts: [{ text: step.prompt || "Hello" }] }]
          });
          logs.push(`AI: ${r.text}`);
        }
      }
      return res.json({ ok: true, routine: routine.name, logs });
    }
    if (command) {
      const out = await runSafeTermuxAction(command, req.body.value || "");
      return res.json({ ok: true, ...out });
    }
    if (prompt && process.env.GEMINI_API_KEY) {
      const r = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [{ role: "user", parts: [{ text: String(prompt) }] }]
      });
      return res.json({ ok: true, reply: r.text });
    }
    res.status(400).json({ error: "Provide automationId, command, or prompt." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Sessions CRUD
app.get("/api/sessions", (_req, res) => {
  const sessions = readJson(SESSIONS_FILE, {});
  const list = Object.values(sessions).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  res.json({ sessions: list });
});

app.post("/api/sessions", (req, res) => {
  const { id, title, persona, messages = [] } = req.body;
  if (!id) return res.status(400).json({ error: "Session id required." });
  const sessions = readJson(SESSIONS_FILE, {});
  sessions[id] = {
    id,
    title: title || "Untitled Chat",
    persona: persona || "assistant",
    messages: Array.isArray(messages) ? messages : [],
    updatedAt: Date.now()
  };
  writeJson(SESSIONS_FILE, sessions);
  res.json({ ok: true });
});

app.delete("/api/sessions/:id", (req, res) => {
  const sessions = readJson(SESSIONS_FILE, {});
  delete sessions[req.params.id];
  writeJson(SESSIONS_FILE, sessions);
  res.json({ ok: true });
});

// Notes CRUD
app.get("/api/notes", (_req, res) => {
  res.json({ notes: readJson(NOTES_FILE, []) });
});

app.post("/api/notes", (req, res) => {
  const { text = "" } = req.body;
  if (!text.trim()) return res.status(400).json({ error: "Note text required." });
  const notes = readJson(NOTES_FILE, []);
  notes.unshift({ id: `note_${Date.now()}`, text: text.trim(), createdAt: Date.now() });
  writeJson(NOTES_FILE, notes);
  res.json({ ok: true, notes });
});

app.delete("/api/notes/:id", (req, res) => {
  const notes = readJson(NOTES_FILE, []).filter((n) => n.id !== req.params.id);
  writeJson(NOTES_FILE, notes);
  res.json({ ok: true, notes });
});

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    termuxAutomationEnabled: ENABLE_TERMUX,
    freeModels: Array.from(FREE_MODELS),
    hasApiKey: Boolean(process.env.GEMINI_API_KEY)
  });
});

app.listen(PORT, () => {
  console.log(`Free AI Assistant + Mobile Controls & Automation running at http://localhost:${PORT}`);
});
