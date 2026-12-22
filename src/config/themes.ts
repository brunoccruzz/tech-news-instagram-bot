// Temas dos posts. O blog (PR 1) lê o mesmo arquivo: manter a ordem e os slugs.
export const THEMES = {
  skills: "Skills",
  claude: "Claude",
  "claude-code": "Claude Code",
  chatgpt: "ChatGPT",
} as const;

export type Theme = keyof typeof THEMES;
