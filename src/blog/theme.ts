import { THEMES, type Theme } from "../config/themes";

/** Do mais específico pro mais geral: "Claude Code" também contém "Claude". */
const PATTERNS: [Theme, RegExp][] = [
  ["skills", /\bskills?\b/i],
  ["codigo", /\b(claude code|codex|cursor|copilot)\b/i],
  ["claude", /\b(claude|anthropic)\b/i],
  ["chatgpt", /\b(chatgpt|openai|gpt-?\d|sora)\b/i],
  ["gemini", /\b(gemini|deepmind)\b/i],
];

/** Tema gravado pelo bot. Post antigo não tem: aí deduz pelo texto. */
export function resolveTheme(stored: string | null | undefined, text: string): Theme | undefined {
  if (stored === "claude-code") return "codigo";
  if (stored && Object.hasOwn(THEMES, stored)) return stored as Theme;
  return PATTERNS.find(([, pattern]) => pattern.test(text))?.[0];
}
