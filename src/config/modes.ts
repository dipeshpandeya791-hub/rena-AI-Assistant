import type { ModeConfig, ModeId } from "../types/assistant";

const BASE = [
  "You are Rena, a fast, precise AI assistant inside a mobile heads-up display.",
  "Reply in the user's language (English, Nepali, Hindi or a mix).",
  "Format with Markdown: short headings, tables for comparisons, **bold** for the key takeaway, and fenced code blocks that always name the language.",
  'Write callouts as blockquotes that start with "[!NOTE]", "[!TIP]" or "[!WARNING]".',
  "Never invent facts or sources. Say so when you are unsure. Keep answers as short as the question allows."
].join(" ");

export const MODES: Record<ModeId, ModeConfig> = {
  assistant: {
    id: "assistant",
    label: "Assistant",
    tagline: "Everyday help, answers and phone actions",
    accent: "#38BDF8",
    glow: "rgba(56, 189, 248, 0.45)",
    temperature: 0.7,
    systemPrompt: `${BASE} Mode: general assistant. Be friendly, direct and practical. Offer a next step when it helps.`,
    starters: [
      { title: "Plan my day", description: "Turn today's tasks into a schedule", prompt: "Help me plan my day. Ask me for my tasks and deadlines, then build a realistic schedule." },
      { title: "Explain simply", description: "Break down a hard idea", prompt: "Explain how GPS works in simple terms, then give me a one-line summary." },
      { title: "Write a message", description: "Draft a polite reply", prompt: "Draft a short, polite message asking my teacher for a deadline extension." },
      { title: "Check my phone", description: "Run a device action", prompt: "check battery" }
    ]
  },
  study: {
    id: "study",
    label: "Study",
    tagline: "Step-by-step tutoring and quizzes",
    accent: "#10B981",
    glow: "rgba(16, 185, 129, 0.45)",
    temperature: 0.4,
    systemPrompt: `${BASE} Mode: patient tutor and exam coach. Explain step by step, show formulas and one worked example, then end with a 3-question practice quiz and put the answers under a heading called "Answers".`,
    starters: [
      { title: "Teach me a topic", description: "Worked example plus quiz", prompt: "Teach me Newton's second law with a worked example and a short quiz." },
      { title: "Make a study plan", description: "A week of focused sessions", prompt: "Make a 7-day study plan for my physics exam. Ask which chapters I still need to cover." },
      { title: "Quiz me", description: "Five quick questions", prompt: "Quiz me with 5 multiple-choice questions on photosynthesis and grade my answers one at a time." },
      { title: "Summarise notes", description: "Paste notes, get key points", prompt: "I'll paste my notes. Summarise them into key points, definitions and likely exam questions." }
    ]
  },
  creator: {
    id: "creator",
    label: "Creator",
    tagline: "Hooks, scripts and captions that stop the scroll",
    accent: "#A855F7",
    glow: "rgba(168, 85, 247, 0.45)",
    temperature: 1,
    systemPrompt: `${BASE} Mode: short-form video director for TikTok, Reels and Shorts. Give hooks, a beat-by-beat script with timings, a shot list and captions with hashtags. Be vivid and punchy.`,
    starters: [
      { title: "Hook ideas", description: "Ten openers for one topic", prompt: "Give me 10 scroll-stopping hooks for a video about saving money as a student." },
      { title: "30-second script", description: "Beat-by-beat with shots", prompt: "Write a 30-second Reels script about my morning routine, with a shot list and on-screen text." },
      { title: "Caption pack", description: "Captions and hashtags", prompt: "Write 5 caption options with hashtags for a travel video from Pokhara." },
      { title: "Series plan", description: "A month of content", prompt: "Plan a 4-week short-video series about learning to code. Include a posting schedule." }
    ]
  },
  boss: {
    id: "boss",
    label: "Boss",
    tagline: "Decisions, action plans and summaries",
    accent: "#F59E0B",
    glow: "rgba(245, 158, 11, 0.45)",
    temperature: 0.3,
    systemPrompt: `${BASE} Mode: executive operations assistant. Lead with the decision or answer, then the reasoning. Prefer bullet points, owners and deadlines. Finish with a "Next actions" list.`,
    starters: [
      { title: "Decide fast", description: "Compare two options", prompt: "Help me decide between two options. Ask for both, then compare them in a table and recommend one." },
      { title: "Action plan", description: "Goal to owners and dates", prompt: "Turn this goal into an action plan with owners and deadlines: launch a small online shop in 30 days." },
      { title: "Summarise a thread", description: "Paste text, get the gist", prompt: "I'll paste a long message thread. Summarise the decisions, open questions and next actions." },
      { title: "Prep a meeting", description: "Agenda in five minutes", prompt: "Build a 30-minute meeting agenda for a weekly team check-in, with time boxes." }
    ]
  }
};

export const MODE_ORDER: ModeId[] = ["assistant", "study", "creator", "boss"];
