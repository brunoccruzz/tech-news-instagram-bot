export const THEMES = {
  skills: "Skills",
  claude: "Claude",
  "claude-code": "Claude Code",
  chatgpt: "ChatGPT",
} as const;

export type Theme = keyof typeof THEMES;
