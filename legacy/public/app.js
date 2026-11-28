const SIXTY_PLUS_FEATURES = [
  { name: "1. Flashlight ON (Mobile)", desc: "Turn on Android torch via Termux/Camera", action: () => triggerMobileControl("flashlight_on") },
  { name: "2. Flashlight OFF (Mobile)", desc: "Turn off Android torch", action: () => triggerMobileControl("flashlight_off") },
  { name: "3. Haptic Vibration Control", desc: "Vibrate phone motor on command", action: () => triggerMobileControl("vibrate", "400") },
  { name: "4. Screen Wake-Lock", desc: "Prevent mobile screen from sleeping", action: () => triggerClientMobile("wakelock") },
  { name: "5. Live Battery Monitor", desc: "Check battery % & charging state", action: () => triggerClientMobile("battery") },
  { name: "6. GPS Geolocation", desc: "Fetch live latitude & longitude", action: () => triggerClientMobile("location") },
  { name: "7. Android Native Share Sheet", desc: "Share latest AI reply to WhatsApp/Telegram", action: () => triggerClientMobile("share") },
  { name: "8. Screen Brightness Control", desc: "Set Android brightness (0-255)", action: () => openMobileBtn.click() },
  { name: "9. Media Volume Control", desc: "Set Android volume (0-15)", action: () => openMobileBtn.click() },
  { name: "10. Android Push Notifications", desc: "Send system notification via Termux:API", action: () => triggerMobileControl("notify", "Hello from AI Assistant!") },
  { name: "11. Android Toast Popup", desc: "Display native toast message", action: () => triggerMobileControl("toast", "AI Assistant Active") },
  { name: "12. Clipboard Sync", desc: "Read/write Android system clipboard", action: () => triggerMobileControl("clipboard_get") },
  { name: "13. App & Deep-Link Launcher", desc: "Open YouTube, GitHub, WhatsApp, or URLs", action: () => triggerMobileControl("open_url", "https://www.youtube.com") },
  { name: "14. Natural Language Device Control", desc: "Say 'turn on flashlight' or 'open youtube'", action: () => fillPrompt("Turn on flashlight") },
  { name: "15. Multi-Step Automation Builder", desc: "Chain mobile actions + AI prompts", action: () => openAutoBtn.click() },
  { name: "16. Morning Study Routine", desc: "1-tap battery + AI study plan + vibrate", action: () => runAutomationById("auto_morning") },
  { name: "17. Night Focus Routine", desc: "Dim screen + mute volume + toast", action: () => runAutomationById("auto_night") },
  { name: "18. Tasker & MacroDroid Webhook", desc: "Trigger routines from Android shortcuts", action: () => openAutoBtn.click() },
  { name: "19. Gemini 2.5 Flash (Free)", desc: "Balanced free-tier multimodal model", action: () => setModel("gemini-2.5-flash") },
  { name: "20. Gemini 2.5 Flash-Lite", desc: "Ultra-fast low-latency free model", action: () => setModel("gemini-2.5-flash-lite") },
  { name: "21. Gemini 2.0 Flash (Free)", desc: "Free multimodal vision & text model", action: () => setModel("gemini-2.0-flash") },
  { name: "22. Gemini 2.0 Flash-Lite", desc: "Lightweight high-throughput free model", action: () => setModel("gemini-2.0-flash-lite") },
  { name: "23. Offline Local Mode", desc: "Run tools & mobile commands with 0 API calls", action: () => { offlineModeToggle.checked = true; setStatus("Offline Mode ON"); } },
  { name: "24. Real-Time SSE Streaming", desc: "Live token-by-token streaming", action: () => fillPrompt("Explain operating systems simply") },
  { name: "25. General Assistant Persona", desc: "Balanced everyday helper", action: () => setPersona("assistant") },
  { name: "26. Study & Exam Mode", desc: "Step-by-step tutor & quiz coach", action: () => setPersona("study") },
  { name: "27. Creator & Shorts Mode", desc: "TikTok, Reels & YouTube Shorts hooks", action: () => setPersona("creator") },
  { name: "28. Boss & Business Mode", desc: "Executive action plans & summaries", action: () => setPersona("boss") },
  { name: "29. Developer & Code Mode", desc: "Clean code & Android/Termux scripts", action: () => setPersona("coder") },
  { name: "30. Multilingual Translator", desc: "English, Nepali & Hindi translation", action: () => setPersona("translator") },
  { name: "31. Auto Language Detection", desc: "Replies in English, Nepali, or Hindi", action: () => fillPrompt("नमस्ते! मेरो फोनको ब्याट्री जाँच गर्नुहोस्।") },
  { name: "32. Image Vision Upload", desc: "Analyze photos & screenshots", action: () => fileInput.click() },
  { name: "33. PDF & Text Reader", desc: "Ask questions about uploaded files", action: () => fileInput.click() },
  { name: "34. Live Camera Vision", desc: "Capture photo directly into chat", action: () => cameraBtn.click() },
  { name: "35. Speech-to-Text Mic", desc: "Voice commands & dictation", action: () => micBtn.click() },
  { name: "36. Nepali Voice Input (ne-NP)", desc: "Speak commands in Nepali", action: () => { sttLangSelect.value = "ne-NP"; setStatus("Mic set to Nepali"); } },
  { name: "37. Hindi Voice Input (hi-IN)", desc: "Speak commands in Hindi", action: () => { sttLangSelect.value = "hi-IN"; setStatus("Mic set to Hindi"); } },
  { name: "38. Free Text-to-Speech (TTS)", desc: "Speak responses aloud", action: () => { voiceOutputToggle.checked = true; setStatus("Auto-TTS ON"); } },
  { name: "39. Hands-Free Voice Loop", desc: "Continuous talk & listen mode", action: () => { continuousVoiceToggle.checked = true; voiceOutputToggle.checked = true; } },
  { name: "40. Persistent Chat History", desc: "Auto-saves conversations", action: () => refreshSessions() },
  { name: "41. Search Saved Chats", desc: "Filter chat history", action: () => sessionSearchInput.focus() },
  { name: "42. Export to Markdown (.MD)", desc: "Download conversation notes", action: () => exportMdBtn.click() },
  { name: "43. Export to JSON (.JSON)", desc: "Download structured backup", action: () => exportJsonBtn.click() },
  { name: "44. Saved Memory Facts", desc: "Persistent context across sessions", action: () => memoryInput.focus() },
  { name: "45. Custom System Prompt", desc: "Custom instructions", action: () => customPromptInput.focus() },
  { name: "46. Notes & Task Vault", desc: "Save quick tasks & notes", action: () => openNotesBtn.click() },
  { name: "47. Pomodoro Focus Timer", desc: "25-minute study timer", action: () => focusTimerBtn.click() },
  { name: "48. /calc Math Evaluator", desc: "Offline calculator command", action: () => runSlash("/calc (1500 * 0.13) + 250") },
  { name: "49. /time Clock", desc: "Local & UTC time", action: () => runSlash("/time") },
  { name: "50. /pass Password Generator", desc: "Strong random passwords", action: () => runSlash("/pass 16") },
  { name: "51. /uuid Generator", desc: "Generate UUID v4", action: () => runSlash("/uuid") },
  { name: "52. /base64 Encoder", desc: "Base64 encode/decode", action: () => runSlash("/base64 Hello Mobile AI") },
  { name: "53. /json Formatter", desc: "Format & validate JSON", action: () => runSlash('/json {"mobile":true,"free":true}') },
  { name: "54. /count Word Stats", desc: "Word & reading time counter", action: () => runSlash("/count Count these words right now") },
  { name: "55. /slug URL Generator", desc: "SEO slug generator", action: () => runSlash("/slug Mobile AI Assistant 2026") },
  { name: "56. /flip & /dice", desc: "Coin flip & dice roller", action: () => runSlash("/dice 6") },
  { name: "57. /todo Quick Task", desc: "Save task from chat", action: () => runSlash("/todo Practice Termux automation") },
  { name: "58. Holo Cyber Dark Theme", desc: "Default cyan dark theme", action: () => setTheme("cyber") },
  { name: "59. Matrix Emerald Theme", desc: "Green terminal theme", action: () => setTheme("emerald") },
  { name: "60. Solar Amber & Daylight Themes", desc: "Switch visual themes", action: () => setTheme("sunset") }
];

const sidebar = document.getElementById("sidebar");
const openSidebarBtn = document.getElementById("openSidebarBtn");
const closeSidebarBtn = document.getElementById("closeSidebarBtn");
const newChatBtn = document.getElementById("newChatBtn");
const openMobileBtn = document.getElementById("openMobileBtn");
const quickMobileHeaderBtn = document.getElementById("quickMobileHeaderBtn");
const mobileModal = document.getElementById("mobileModal");
const closeMobileBtn = document.getElementById("closeMobileBtn");
const openAutoBtn = document.getElementById("openAutoBtn");
const quickAutoHeaderBtn = document.getElementById("quickAutoHeaderBtn");
const autoModal = document.getElementById("autoModal");
const closeAutoBtn = document.getElementById("closeAutoBtn");
const openToolsBtn = document.getElementById("openToolsBtn");
const toolsModal = document.getElementById("toolsModal");
const closeToolsBtn = document.getElementById("closeToolsBtn");
const featureFilterInput = document.getElementById("featureFilterInput");
const featureCatalog = document.getElementById("featureCatalog");
const sessionSearchInput = document.getElementById("sessionSearchInput");
const sessionList = document.getElementById("sessionList");
const modelSelect = document.getElementById("modelSelect");
const personaSelect = document.getElementById("personaSelect");
const themeSelect = document.getElementById("themeSelect");
const offlineModeToggle = document.getElementById("offlineModeToggle");
const voiceOutputToggle = document.getElementById("voiceOutputToggle");
const continuousVoiceToggle = document.getElementById("continuousVoiceToggle");
const sttLangSelect = document.getElementById("sttLangSelect");
const voiceSelect = document.getElementById("voiceSelect");
const rateRange = document.getElementById("rateRange");
const rateVal = document.getElementById("rateVal");
const memoryInput = document.getElementById("memoryInput");
const customPromptInput = document.getElementById("customPromptInput");
const exportMdBtn = document.getElementById("exportMdBtn");
const exportJsonBtn = document.getElementById("exportJsonBtn");
const clearChatBtn = document.getElementById("clearChatBtn");
const activePersonaTitle = document.getElementById("activePersonaTitle");
const statusSubtitle = document.getElementById("statusSubtitle");
const statusOrb = document.getElementById("statusOrb");
const stopSpeakBtn = document.getElementById("stopSpeakBtn");
const chatMessages = document.getElementById("chatMessages");
const attachmentBar = document.getElementById("attachmentBar");
const chatForm = document.getElementById("chatForm");
const fileInput = document.getElementById("fileInput");
const cameraBtn = document.getElementById("cameraBtn");
const micBtn = document.getElementById("micBtn");
const promptInput = document.getElementById("promptInput");
const stopGenBtn = document.getElementById("stopGenBtn");
const sendBtn = document.getElementById("sendBtn");
const charCount = document.getElementById("charCount");
const deviceBadge = document.getElementById("deviceBadge");

// Mobile Modal Elements
const brightRange = document.getElementById("brightRange");
const brightVal = document.getElementById("brightVal");
const volRange = document.getElementById("volRange");
const volVal = document.getElementById("volVal");
const quickUrlInput = document.getElementById("quickUrlInput");
const launchAppUrlBtn = document.getElementById("launchAppUrlBtn");
const mobileBridgeInfo = document.getElementById("mobileBridgeInfo");

// Automation Modal Elements
const routineNameInput = document.getElementById("routineNameInput");
const stepTypeSelect = document.getElementById("stepTypeSelect");
const stepActionSelect = document.getElementById("stepActionSelect");
const stepValueInput = document.getElementById("stepValueInput");
const addStepBtn = document.getElementById("addStepBtn");
const saveRoutineBtn = document.getElementById("saveRoutineBtn");
const draftStepsList = document.getElementById("draftStepsList");
const automationList = document.getElementById("automationList");

// Notes & Timer & Camera
const openNotesBtn = document.getElementById("openNotesBtn");
const notesModal = document.getElementById("notesModal");
const closeNotesBtn = document.getElementById("closeNotesBtn");
const newNoteInput = document.getElementById("newNoteInput");
const addNoteBtn = document.getElementById("addNoteBtn");
const notesList = document.getElementById("notesList");
const focusTimerBtn = document.getElementById("focusTimerBtn");
const timerBadge = document.getElementById("timerBadge");
const cameraModal = document.getElementById("cameraModal");
const cameraVideo = document.getElementById("cameraVideo");
const cameraCanvas = document.getElementById("cameraCanvas");
const capturePhotoBtn = document.getElementById("capturePhotoBtn");
const closeCameraBtn = document.getElementById("closeCameraBtn");

let currentSessionId = `session_${Date.now()}`;
let history = [];
let allSessions = [];
let pendingAttachments = [];
let draftSteps = [];
let wakeLockSentinel = null;
let abortController = null;
let cameraStream = null;
let timerInterval = null;
let timerSeconds = 25 * 60;

// Check backend health & Termux bridge status
fetch("/api/health")
  .then((r) => r.json())
  .then((d) => {
    deviceBadge.textContent = d.termuxAutomationEnabled
      ? "Mobile Bridge: Android Termux:API Active"
      : "Mobile Bridge: Web APIs Ready";
    if (d.termuxAutomationEnabled) {
      mobileBridgeInfo.textContent = "Connected to native Android Termux:API hardware bridge!";
    }
  })
  .catch(() => (deviceBadge.textContent = "Mobile Bridge: Offline"));

memoryInput.value = localStorage.getItem("ai_memory_facts") || "";
customPromptInput.value = localStorage.getItem("ai_custom_prompt") || "";
setTheme(localStorage.getItem("ai_theme") || "cyber");

memoryInput.addEventListener("input", () => localStorage.setItem("ai_memory_facts", memoryInput.value));
customPromptInput.addEventListener("input", () => localStorage.setItem("ai_custom_prompt", customPromptInput.value));

function setTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  themeSelect.value = theme;
  localStorage.setItem("ai_theme", theme);
}
themeSelect.addEventListener("change", () => setTheme(themeSelect.value));
function setModel(m) { modelSelect.value = m; setStatus(`Model: ${m}`); }
function setPersona(p) {
  personaSelect.value = p;
  activePersonaTitle.textContent = personaSelect.options[personaSelect.selectedIndex].text;
}
function setStatus(t) { statusSubtitle.textContent = t; }
function fillPrompt(t) { promptInput.value = t; updateCharCount(); promptInput.focus(); }

openSidebarBtn?.addEventListener("click", () => sidebar.classList.add("open"));
closeSidebarBtn?.addEventListener("click", () => sidebar.classList.remove("open"));
personaSelect.addEventListener("change", () => setPersona(personaSelect.value));
rateRange.addEventListener("input", () => (rateVal.textContent = Number(rateRange.value).toFixed(1)));

// Mobile Controls & Browser Hardware APIs
async function triggerMobileControl(action, value = "") {
  if (action === "vibrate" && "vibrate" in navigator) {
    navigator.vibrate(Number(value) || 300);
  }
  try {
    const res = await fetch("/api/mobile/control", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, value })
    });
    const data = await res.json();
    const msg = data.ok
      ? `${data.message}${data.data ? "\n" + JSON.stringify(data.data, null, 2) : ""}`
      : `Mobile Control Error: ${data.error}`;
    appendMessage("assistant", msg);
    return msg;
  } catch (err) {
    const msg = `Mobile bridge error: ${err.message}`;
    appendMessage("assistant", msg);
    return msg;
  }
}

async function triggerClientMobile(type) {
  if (type === "battery") {
    if ("getBattery" in navigator) {
      const b = await navigator.getBattery();
      const pct = Math.round(b.level * 100);
      const msg = `🔋 Device Battery: ${pct}% (${b.charging ? "Charging ⚡" : "On Battery"})`;
      appendMessage("assistant", msg);
      return msg;
    }
    return triggerMobileControl("battery");
  }
  if (type === "wakelock") {
    if ("wakeLock" in navigator) {
      try {
        if (wakeLockSentinel) {
          await wakeLockSentinel.release();
          wakeLockSentinel = null;
          appendMessage("assistant", "🌙 Screen Wake-Lock released (normal sleep restored).");
        } else {
          wakeLockSentinel = await navigator.wakeLock.request("screen");
          appendMessage("assistant", "☀️ Screen Wake-Lock active (screen will stay awake).");
        }
        return;
      } catch (e) {
        appendMessage("assistant", `Wake-Lock error: ${e.message}`);
        return;
      }
    }
    appendMessage("assistant", "Wake-Lock API not supported in this browser.");
  }
  if (type === "location") {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude, accuracy } = pos.coords;
          appendMessage("assistant", `📍 GPS Location: ${latitude.toFixed(5)}, ${longitude.toFixed(5)} (±${Math.round(accuracy)}m)`);
        },
        () => triggerMobileControl("location")
      );
      return;
    }
    return triggerMobileControl("location");
  }
  if (type === "share") {
    const lastAi = [...history].reverse().find((m) => m.role === "model")?.text || "AI Assistant";
    if (navigator.share) {
      await navigator.share({ title: "AI Assistant", text: lastAi });
      appendMessage("assistant", "📤 Opened Android/Mobile Share Sheet.");
    } else {
      await navigator.clipboard?.writeText(lastAi);
      appendMessage("assistant", "📋 Copied latest reply to clipboard (Web Share not supported on desktop).");
    }
  }
}

// Natural Language Device Intent Parser (Voice & Text Commands)
async function handleNaturalMobileIntent(text) {
  const q = text.trim().toLowerCase();
  if (/^(turn on|enable|switch on)\s+(the\s+)?(flashlight|torch)$/.test(q) || q === "torch on" || q === "flashlight on") {
    return triggerMobileControl("flashlight_on");
  }
  if (/^(turn off|disable|switch off)\s+(the\s+)?(flashlight|torch)$/.test(q) || q === "torch off" || q === "flashlight off") {
    return triggerMobileControl("flashlight_off");
  }
  if (/^vibrate(\s+phone|\s+device)?$/.test(q)) {
    return triggerMobileControl("vibrate", "400");
  }
  if (/^(check\s+)?battery(\s+status|\s+level)?$/.test(q)) {
    return triggerClientMobile("battery");
  }
  if (/^(check\s+)?(my\s+)?(gps|location)$/.test(q)) {
    return triggerClientMobile("location");
  }
  if (/^(keep\s+screen\s+awake|wake\s*lock)$/.test(q)) {
    return triggerClientMobile("wakelock");
  }
  const brightMatch = q.match(/^(?:set\s+)?brightness\s+(?:to\s+)?(\d{1,3})$/);
  if (brightMatch) {
    return triggerMobileControl("brightness", brightMatch[1]);
  }
  const volMatch = q.match(/^(?:set\s+)?volume\s+(?:to\s+)?(\d{1,2})$/);
  if (volMatch) {
    return triggerMobileControl("volume", volMatch[1]);
  }
  const openMatch = q.match(/^open\s+(youtube|github|google|whatsapp|telegram)$/);
  if (openMatch) {
    const map = {
      youtube: "https://www.youtube.com",
      github: "https://github.com",
      google: "https://www.google.com",
      whatsapp: "https://wa.me/",
      telegram: "https://t.me/"
    };
    window.open(map[openMatch[1]], "_blank");
    return triggerMobileControl("open_url", map[openMatch[1]]);
  }
  return null;
}

// Bind Mobile Deck & Quick Chips
[openMobileBtn, quickMobileHeaderBtn].forEach((b) => b?.addEventListener("click", () => mobileModal.classList.remove("hidden")));
closeMobileBtn.addEventListener("click", () => mobileModal.classList.add("hidden"));

document.querySelectorAll("[data-mobile]").forEach((btn) => {
  btn.addEventListener("click", () => {
    mobileModal.classList.add("hidden");
    triggerMobileControl(btn.getAttribute("data-mobile"), btn.getAttribute("data-val") || "");
  });
});

document.querySelectorAll("[data-client]").forEach((btn) => {
  btn.addEventListener("click", () => {
    mobileModal.classList.add("hidden");
    triggerClientMobile(btn.getAttribute("data-client"));
  });
});

document.querySelectorAll("[data-prompt]").forEach((btn) => {
  btn.addEventListener("click", () => fillPrompt(btn.getAttribute("data-prompt")));
});

brightRange.addEventListener("input", () => (brightVal.textContent = brightRange.value));
brightRange.addEventListener("change", () => triggerMobileControl("brightness", brightRange.value));

volRange.addEventListener("input", () => (volVal.textContent = volRange.value));
volRange.addEventListener("change", () => triggerMobileControl("volume", volRange.value));

launchAppUrlBtn.addEventListener("click", () => {
  const url = quickUrlInput.value.trim();
  if (!url) return;
  window.open(url, "_blank");
  triggerMobileControl("open_url", url);
});

// Automation Engine
async function loadAutomations() {
  try {
    const res = await fetch("/api/automations");
    const data = await res.json();
    automationList.innerHTML = "";
    (data.automations || []).forEach((auto) => {
      const row = document.createElement("div");
      row.className = "note-item";
      row.innerHTML = `<div><strong>${auto.name}</strong><div class="subtitle">${auto.steps.length} step(s)</div></div>`;
      const btns = document.createElement("div");
      btns.className = "header-right";

      const runBtn = document.createElement("button");
      runBtn.type = "button";
      runBtn.className = "primary-btn";
      runBtn.textContent = "▶ Run";
      runBtn.onclick = () => {
        autoModal.classList.add("hidden");
        runAutomation(auto);
      };

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "tiny-btn";
      delBtn.textContent = "✕";
      delBtn.onclick = async () => {
        await fetch(`/api/automations/${encodeURIComponent(auto.id)}`, { method: "DELETE" });
        loadAutomations();
      };

      btns.appendChild(runBtn);
      btns.appendChild(delBtn);
      row.appendChild(btns);
      automationList.appendChild(row);
    });
  } catch {}
}

async function runAutomationById(id) {
  const res = await fetch("/api/automations");
  const data = await res.json();
  const found = (data.automations || []).find((a) => a.id === id);
  if (found) runAutomation(found);
}

async function runAutomation(auto) {
  appendMessage("assistant", `⚡ Running Automation: "${auto.name}"...`);
  for (const step of auto.steps) {
    if (step.type === "mobile") {
      if (step.action === "battery") {
        await triggerClientMobile("battery");
      } else {
        await triggerMobileControl(step.action, step.value || "");
      }
    } else if (step.type === "ai" && step.prompt) {
      promptInput.value = step.prompt;
      await new Promise((r) => setTimeout(r, 200));
      chatForm.requestSubmit();
    }
  }
}

[openAutoBtn, quickAutoHeaderBtn].forEach((b) =>
  b?.addEventListener("click", () => {
    loadAutomations();
    autoModal.classList.remove("hidden");
  })
);
closeAutoBtn.addEventListener("click", () => autoModal.classList.add("hidden"));

addStepBtn.addEventListener("click", () => {
  const type = stepTypeSelect.value;
  const action = stepActionSelect.value;
  const value = stepValueInput.value.trim();
  if (type === "ai") {
    if (!value) return alert("Enter an AI prompt for this step.");
    draftSteps.push({ type: "ai", prompt: value });
  } else {
    draftSteps.push({ type: "mobile", action, value });
  }
  stepValueInput.value = "";
  draftStepsList.textContent = `Draft steps (${draftSteps.length}): ` + draftSteps.map((s) => (s.type === "ai" ? `AI("${s.prompt}")` : `${s.action}(${s.value})`)).join(" → ");
});

saveRoutineBtn.addEventListener("click", async () => {
  const name = routineNameInput.value.trim();
  if (!name || draftSteps.length === 0) return alert("Enter a routine name and add at least 1 step.");
  await fetch("/api/automations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, steps: draftSteps })
  });
  routineNameInput.value = "";
  draftSteps = [];
  draftStepsList.textContent = "Draft steps: None yet";
  loadAutomations();
});

// 60+ Tools Modal
function renderFeatureCatalog(filter = "") {
  const q = filter.trim().toLowerCase();
  featureCatalog.innerHTML = "";
  SIXTY_PLUS_FEATURES.filter((f) => !q || f.name.toLowerCase().includes(q) || f.desc.toLowerCase().includes(q)).forEach((f) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "feature-card";
    btn.innerHTML = `<strong>${f.name}</strong><span>${f.desc}</span>`;
    btn.onclick = () => {
      toolsModal.classList.add("hidden");
      sidebar.classList.remove("open");
      f.action();
    };
    featureCatalog.appendChild(btn);
  });
}
openToolsBtn.addEventListener("click", () => {
  renderFeatureCatalog();
  toolsModal.classList.remove("hidden");
});
closeToolsBtn.addEventListener("click", () => toolsModal.classList.add("hidden"));
featureFilterInput.addEventListener("input", () => renderFeatureCatalog(featureFilterInput.value));

// Char counter & Pomodoro
function updateCharCount() {
  const len = promptInput.value.length;
  charCount.textContent = `${len} chars • ~${Math.ceil(len / 4)} tokens`;
}
promptInput.addEventListener("input", updateCharCount);

focusTimerBtn.addEventListener("click", () => {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
    timerSeconds = 25 * 60;
    timerBadge.textContent = "25:00";
    return;
  }
  timerInterval = setInterval(() => {
    timerSeconds--;
    timerBadge.textContent = `${String(Math.floor(timerSeconds / 60)).padStart(2, "0")}:${String(timerSeconds % 60).padStart(2, "0")}`;
    if (timerSeconds <= 0) {
      clearInterval(timerInterval);
      timerInterval = null;
      timerSeconds = 25 * 60;
      timerBadge.textContent = "25:00";
      triggerMobileControl("vibrate", "600");
      appendMessage("assistant", "⏱️ Pomodoro timer finished!");
    }
  }, 1000);
});

// Notes Vault
async function loadNotes() {
  const res = await fetch("/api/notes");
  const data = await res.json();
  notesList.innerHTML = "";
  (data.notes || []).forEach((n) => {
    const row = document.createElement("div");
    row.className = "note-item";
    row.innerHTML = `<span>${n.text}</span><button type="button" class="tiny-btn">✕</button>`;
    row.querySelector("button").onclick = async () => {
      await fetch(`/api/notes/${encodeURIComponent(n.id)}`, { method: "DELETE" });
      loadNotes();
    };
    notesList.appendChild(row);
  });
}
openNotesBtn.addEventListener("click", () => { loadNotes(); notesModal.classList.remove("hidden"); });
closeNotesBtn.addEventListener("click", () => notesModal.classList.add("hidden"));
addNoteBtn.addEventListener("click", async () => {
  const text = newNoteInput.value.trim();
  if (!text) return;
  await fetch("/api/notes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
  newNoteInput.value = "";
  loadNotes();
});

// Voice TTS & STT
function loadVoices() {
  if (!("speechSynthesis" in window)) return;
  const voices = window.speechSynthesis.getVoices();
  voiceSelect.innerHTML = '<option value="">System Default</option>';
  voices.forEach((v, i) => {
    const opt = document.createElement("option");
    opt.value = String(i);
    opt.textContent = `${v.name} (${v.lang})`;
    voiceSelect.appendChild(opt);
  });
}
if ("speechSynthesis" in window) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = loadVoices;
}
function speakText(text, onDone) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = Number(rateRange.value) || 1.0;
  const voices = window.speechSynthesis.getVoices();
  if (voiceSelect.value !== "" && voices[Number(voiceSelect.value)]) u.voice = voices[Number(voiceSelect.value)];
  if (onDone) u.onend = onDone;
  window.speechSynthesis.speak(u);
}
stopSpeakBtn.addEventListener("click", () => window.speechSynthesis?.cancel());

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
if (SpeechRecognition && micBtn) {
  recognition = new SpeechRecognition();
  recognition.interimResults = false;
  micBtn.addEventListener("click", () => {
    try {
      recognition.lang = sttLangSelect.value || "en-US";
      recognition.start();
      micBtn.classList.add("listening");
      setStatus(`Listening (${recognition.lang})...`);
    } catch { micBtn.classList.remove("listening"); }
  });
  recognition.onresult = (e) => {
    const transcript = e.results[0][0].transcript;
    promptInput.value = promptInput.value ? `${promptInput.value} ${transcript}` : transcript;
    updateCharCount();
    chatForm.requestSubmit();
  };
  recognition.onend = () => { micBtn.classList.remove("listening"); setStatus("Ready"); };
  recognition.onerror = () => micBtn.classList.remove("listening");
}

// File & Camera Attachments
function renderAttachments() {
  if (!pendingAttachments.length) { attachmentBar.classList.add("hidden"); attachmentBar.innerHTML = ""; return; }
  attachmentBar.classList.remove("hidden");
  attachmentBar.innerHTML = "";
  pendingAttachments.forEach((att, idx) => {
    const chip = document.createElement("span");
    chip.className = "attachment-chip";
    chip.innerHTML = `${att.name} <button type="button" class="tiny-btn">✕</button>`;
    chip.querySelector("button").onclick = () => { pendingAttachments.splice(idx, 1); renderAttachments(); };
    attachmentBar.appendChild(chip);
  });
}
fileInput.addEventListener("change", async (e) => {
  for (const file of Array.from(e.target.files || [])) {
    const base64 = await new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result).split(",")[1]);
      r.onerror = rej;
      r.readAsDataURL(file);
    });
    pendingAttachments.push({ name: file.name, mimeType: file.type || "application/octet-stream", data: base64 });
  }
  fileInput.value = "";
  renderAttachments();
});
cameraBtn.addEventListener("click", async () => {
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    cameraVideo.srcObject = cameraStream;
    cameraModal.classList.remove("hidden");
  } catch (e) { alert("Camera unavailable: " + e.message); }
});
closeCameraBtn.addEventListener("click", () => {
  if (cameraStream) cameraStream.getTracks().forEach((t) => t.stop());
  cameraModal.classList.add("hidden");
});
capturePhotoBtn.addEventListener("click", () => {
  if (!cameraVideo.videoWidth) return;
  cameraCanvas.width = cameraVideo.videoWidth;
  cameraCanvas.height = cameraVideo.videoHeight;
  cameraCanvas.getContext("2d").drawImage(cameraVideo, 0, 0);
  const url = cameraCanvas.toDataURL("image/jpeg", 0.85);
  pendingAttachments.push({ name: `cam_${Date.now()}.jpg`, mimeType: "image/jpeg", data: url.split(",")[1] });
  renderAttachments();
  if (cameraStream) cameraStream.getTracks().forEach((t) => t.stop());
  cameraModal.classList.add("hidden");
});

// Offline Slash Commands
async function handleSlashCommand(raw) {
  const parts = raw.trim().split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const arg = raw.trim().slice(cmd.length).trim();

  if (cmd === "/help") {
    return [
      "Free Slash Commands & Mobile Voice Commands:",
      "• Mobile: 'turn on flashlight', 'turn off flashlight', 'vibrate phone', 'check battery', 'set brightness 80', 'set volume 10', 'open youtube'",
      "• Utilities: /calc <math>, /time, /pass [len], /uuid, /base64 <txt>, /json <str>, /count <txt>, /slug <txt>, /flip, /dice, /todo <task>"
    ].join("\n");
  }
  if (cmd === "/calc") {
    if (!/^[0-9+\-*/().%\s]+$/.test(arg)) return "Invalid math expression.";
    return `🧮 ${arg} = ${Function(`"use strict"; return (${arg});`)()}`;
  }
  if (cmd === "/time") return `🕒 ${new Date().toLocaleString()}`;
  if (cmd === "/pass") {
    const len = Math.min(64, Math.max(8, parseInt(arg, 10) || 16));
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*";
    const arr = new Uint32Array(len);
    crypto.getRandomValues(arr);
    return `🔐 ${Array.from(arr, (n) => chars[n % chars.length]).join("")}`;
  }
  if (cmd === "/uuid") return `🆔 ${crypto.randomUUID()}`;
  if (cmd === "/base64") return btoa(unescape(encodeURIComponent(arg)));
  if (cmd === "/json") { try { return JSON.stringify(JSON.parse(arg), null, 2); } catch (e) { return e.message; } }
  if (cmd === "/count") return `📊 Words: ${arg ? arg.split(/\s+/).length : 0} | Chars: ${arg.length}`;
  if (cmd === "/slug") return arg.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (cmd === "/flip") return Math.random() < 0.5 ? "🪙 Heads" : "🪙 Tails";
  if (cmd === "/dice") return `🎲 ${Math.floor(Math.random() * (parseInt(arg, 10) || 6)) + 1}`;
  if (cmd === "/todo" && arg) {
    await fetch("/api/notes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: arg }) });
    return `✅ Saved task: "${arg}"`;
  }
  return null;
}
function runSlash(c) { promptInput.value = c; chatForm.requestSubmit(); }

function appendMessage(role, text) {
  const wrapper = document.createElement("div");
  wrapper.className = `message ${role}`;
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = text;
  wrapper.appendChild(bubble);

  if (role === "assistant") {
    const actions = document.createElement("div");
    actions.className = "msg-actions";
    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "tiny-btn";
    copyBtn.textContent = "Copy";
    copyBtn.onclick = () => { navigator.clipboard?.writeText(bubble.textContent); copyBtn.textContent = "Copied!"; };
    const speakBtn = document.createElement("button");
    speakBtn.type = "button";
    speakBtn.className = "tiny-btn";
    speakBtn.textContent = "Speak";
    speakBtn.onclick = () => speakText(bubble.textContent);
    actions.appendChild(copyBtn);
    actions.appendChild(speakBtn);
    wrapper.appendChild(actions);
  }
  chatMessages.appendChild(wrapper);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return bubble;
}

// Sessions
async function refreshSessions() {
  try {
    const res = await fetch("/api/sessions");
    const data = await res.json();
    allSessions = data.sessions || [];
    renderSessionList();
  } catch {}
}
function renderSessionList() {
  const q = sessionSearchInput.value.trim().toLowerCase();
  sessionList.innerHTML = "";
  allSessions.filter((s) => !q || (s.title || "").toLowerCase().includes(q)).forEach((s) => {
    const row = document.createElement("div");
    row.className = `session-item ${s.id === currentSessionId ? "active" : ""}`;
    row.innerHTML = `<span class="session-title">${s.title || "Chat"}</span><button type="button" class="tiny-btn">✕</button>`;
    row.querySelector("span").onclick = () => {
      currentSessionId = s.id;
      history = [...(s.messages || [])];
      chatMessages.innerHTML = "";
      history.forEach((m) => appendMessage(m.role === "model" ? "assistant" : "user", m.text));
      renderSessionList();
    };
    row.querySelector("button").onclick = async (e) => {
      e.stopPropagation();
      await fetch(`/api/sessions/${encodeURIComponent(s.id)}`, { method: "DELETE" });
      refreshSessions();
    };
    sessionList.appendChild(row);
  });
}
sessionSearchInput.addEventListener("input", renderSessionList);

async function saveCurrentSession() {
  if (!history.length) return;
  const title = (history.find((m) => m.role === "user")?.text || "Chat").slice(0, 40);
  await fetch("/api/sessions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: currentSessionId, title, persona: personaSelect.value, messages: history })
  });
  refreshSessions();
}

newChatBtn.addEventListener("click", () => {
  currentSessionId = `session_${Date.now()}`;
  history = [];
  chatMessages.innerHTML = "";
  appendMessage("assistant", "New session ready.");
  renderSessionList();
});
clearChatBtn.addEventListener("click", () => { history = []; chatMessages.innerHTML = ""; });
exportMdBtn.addEventListener("click", () => {
  const md = history.map((m) => `### ${m.role}\n\n${m.text}`).join("\n\n---\n\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
  a.download = `${currentSessionId}.md`;
  a.click();
});
exportJsonBtn.addEventListener("click", () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(history, null, 2)], { type: "application/json" }));
  a.download = `${currentSessionId}.json`;
  a.click();
});

stopGenBtn.addEventListener("click", () => abortController?.abort());
promptInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); chatForm.requestSubmit(); }
});

// Submit Handler
chatForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const message = promptInput.value.trim();
  if (!message && !pendingAttachments.length) return;

  const displayUser = pendingAttachments.length ? `${message}\n📎 ${pendingAttachments.map((a) => a.name).join(", ")}` : message;
  appendMessage("user", displayUser);
  const atts = [...pendingAttachments];
  promptInput.value = "";
  updateCharCount();
  pendingAttachments = [];
  renderAttachments();

  // 1. Check natural-language Mobile Device Controls first
  if (message && !atts.length) {
    const mobileHandled = await handleNaturalMobileIntent(message);
    if (mobileHandled !== null) {
      history.push({ role: "user", text: displayUser }, { role: "model", text: mobileHandled });
      await saveCurrentSession();
      if (voiceOutputToggle.checked) speakText(mobileHandled);
      return;
    }
  }

  // 2. Check Slash Commands
  if (message.startsWith("/")) {
    const slashOut = await handleSlashCommand(message);
    if (slashOut !== null) {
      appendMessage("assistant", slashOut);
      history.push({ role: "user", text: displayUser }, { role: "model", text: slashOut });
      await saveCurrentSession();
      return;
    }
  }

  // 3. Offline Local Mode
  if (offlineModeToggle.checked) {
    const off = `[Offline Mode] "${message}" — Use mobile controls (e.g. "turn on flashlight", "check battery") or /help offline.`;
    appendMessage("assistant", off);
    history.push({ role: "user", text: displayUser }, { role: "model", text: off });
    await saveCurrentSession();
    return;
  }

  // 4. Free-Tier Gemini Streaming
  const bubble = appendMessage("assistant", "...");
  statusOrb.classList.add("active");
  setStatus(`Streaming (${modelSelect.value})...`);
  sendBtn.classList.add("hidden");
  stopGenBtn.classList.remove("hidden");
  abortController = new AbortController();
  let fullReply = "";

  try {
    const response = await fetch("/api/chat/stream", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: abortController.signal,
      body: JSON.stringify({
        message,
        history,
        persona: personaSelect.value,
        customInstruction: customPromptInput.value,
        memoryFacts: memoryInput.value,
        model: modelSelect.value,
        attachments: atts
      })
    });

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n\n");
      buffer = lines.pop() || "";
      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        const p = JSON.parse(line.slice(6));
        if (p.type === "chunk") {
          fullReply += p.text;
          bubble.textContent = fullReply;
          chatMessages.scrollTop = chatMessages.scrollHeight;
        } else if (p.type === "error") {
          bubble.textContent = `Error: ${p.error}`;
        }
      }
    }

    if (fullReply) {
      history.push({ role: "user", text: displayUser }, { role: "model", text: fullReply });
      await saveCurrentSession();
      if (voiceOutputToggle.checked) {
        speakText(fullReply, () => {
          if (continuousVoiceToggle.checked && recognition) micBtn.click();
        });
      }
    }
  } catch (err) {
    bubble.textContent = err.name === "AbortError" ? fullReply || "[Stopped]" : `Error: ${err.message}`;
  } finally {
    statusOrb.classList.remove("active");
    setStatus("Ready");
    stopGenBtn.classList.add("hidden");
    sendBtn.classList.remove("hidden");
  }
});

refreshSessions();
