import { THEMES, type Theme } from "../config/themes";

/** Do mais específico pro mais geral: "Claude Code" também contém "Claude". */
const PATTERNS: [Theme, RegExp][] = [
  ["skills", /\bskills?\b/i],
  ["codigo", /\b([Cc]laude [Cc]ode|[Cc]odex|Cursor|GitHub Copilot)\b/],
  ["claude", /\b(claude|anthropic)\b/i],
  ["chatgpt", /\b(chatgpt|openai|gpt-?\d|sora)\b/i],
  ["gemini", /\b(gemini|google deepmind)\b/i],
];

/** Nome antigo de tema que ainda está gravado no banco. */
const RENAMED: Record<string, Theme> = { "claude-code": "codigo" };

/** Tema gravado pelo bot. Post antigo não tem: aí deduz pelo texto. */
export function resolveTheme(stored: string | null | undefined, text: string): Theme {
  if (stored && Object.hasOwn(THEMES, stored)) return stored as Theme;
  if (stored && Object.hasOwn(RENAMED, stored)) return RENAMED[stored]!;
  return PATTERNS.find(([, pattern]) => pattern.test(text))?.[0] ?? "outras";
}
