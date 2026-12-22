// Temas dos posts e da aba Notícias do site, nesta ordem.
export const THEMES = {
  skills: "Skills",
  chatgpt: "ChatGPT",
  claude: "Claude",
  gemini: "Gemini",
  /** Claude Code, Codex, Cursor e Copilot. */
  codigo: "Código",
  /** Novidade grande de outra ferramenta de IA. */
  outras: "Outras",
} as const;

export type Theme = keyof typeof THEMES;
