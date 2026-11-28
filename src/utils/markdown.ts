import { Marked } from "marked";
import type { MarkedExtension } from "marked";
import DOMPurify from "dompurify";
import hljs from "highlight.js/lib/core";
import bash from "highlight.js/lib/languages/bash";
import cpp from "highlight.js/lib/languages/cpp";
import css from "highlight.js/lib/languages/css";
import java from "highlight.js/lib/languages/java";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import kotlin from "highlight.js/lib/languages/kotlin";
import markdownLang from "highlight.js/lib/languages/markdown";
import python from "highlight.js/lib/languages/python";
import sql from "highlight.js/lib/languages/sql";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";
import yaml from "highlight.js/lib/languages/yaml";

const LANGS: Record<string, Parameters<typeof hljs.registerLanguage>[1]> = {
  bash, cpp, css, java, javascript, json, kotlin, markdown: markdownLang, python, sql, typescript, xml, yaml
};
for (const [name, def] of Object.entries(LANGS)) hljs.registerLanguage(name, def);
const ALIASES: Record<string, string> = { js: "javascript", ts: "typescript", py: "python", sh: "bash", shell: "bash", html: "xml", yml: "yaml", md: "markdown", "c++": "cpp", kt: "kotlin", tsx: "typescript", jsx: "javascript" };

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const CALLOUT_RE = /^\s*<p>\[!(NOTE|TIP|WARNING|IMPORTANT|CAUTION)\]\s*(?:<br\s*\/?>)?\s*/i;

const extension: MarkedExtension = {
  gfm: true,
  breaks: false,
  renderer: {
    code(code: string, infostring: string | undefined) {
      const raw = (infostring ?? "").trim().split(/\s+/)[0].toLowerCase();
      const lang = ALIASES[raw] ?? raw;
      const known = lang !== "" && hljs.getLanguage(lang) !== undefined;
      const body = known ? hljs.highlight(code, { language: lang, ignoreIllegals: true }).value : escapeHtml(code);
      const label = escapeHtml(raw || "text");
      return `<div class="code-block"><div class="code-head"><span class="code-lang">${label}</span><button type="button" class="copy-btn" aria-label="Copy ${label} code">Copy code</button></div><pre><code class="hljs">${body}</code></pre></div>`;
    },
    blockquote(quote: string) {
      const m = CALLOUT_RE.exec(quote);
      if (!m) return `<blockquote>${quote}</blockquote>`;
      const kind = m[1].toLowerCase();
      const title = kind === "warning" || kind === "caution" ? "Warning" : kind === "tip" ? "Tip" : kind === "important" ? "Important" : "Note";
      return `<div class="callout callout-${kind}"><div class="callout-title">${title}</div>${quote.replace(CALLOUT_RE, "<p>")}</div>`;
    },
    table(header: string, body: string) {
      return `<div class="table-wrap"><table><thead>${header}</thead><tbody>${body}</tbody></table></div>`;
    }
  } as unknown as NonNullable<MarkedExtension["renderer"]>
};

const parser = new Marked(extension);

let hookInstalled = false;
function installHook() {
  if (hookInstalled) return;
  hookInstalled = true;
  DOMPurify.addHook("afterSanitizeAttributes", (node) => {
    if (node.tagName === "A") {
      node.setAttribute("target", "_blank");
      node.setAttribute("rel", "noopener noreferrer");
    }
  });
}

const ALLOWED_TAGS = [
  "p", "br", "hr", "strong", "em", "del", "code", "pre", "blockquote", "ul", "ol", "li", "a", "span", "div",
  "h1", "h2", "h3", "h4", "h5", "h6", "table", "thead", "tbody", "tr", "th", "td", "button", "sup", "sub"
];
const ALLOWED_ATTR = ["class", "href", "title", "type", "aria-label", "align", "colspan", "rowspan"];

/** Markdown in, sanitised HTML out. Scripts, inline handlers, images and unsafe URLs are all stripped. */
export function renderMarkdown(source: string): string {
  installHook();
  const html = parser.parse(source, { async: false }) as string;
  return DOMPurify.sanitize(html, { ALLOWED_TAGS, ALLOWED_ATTR, ALLOW_DATA_ATTR: false });
}

/** Plain text for speech: no code blocks, no markup symbols. */
export function stripMarkdown(source: string): string {
  return source
    .replace(/```[\s\S]*?```/g, " code block omitted. ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, "")
    .replace(/[*_~|]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
