// Temas dos posts. O blog lê o mesmo arquivo: manter a ordem e os slugs.
// Foco: o que dá pra fazer com IA. Fora: política, investimento e pesquisa acadêmica.
export const THEMES = {
  skills: "Skills",
  chatgpt: "ChatGPT",
  claude: "Claude",
  gemini: "Gemini",
  codigo: "Código",
  outras: "Outras",
} as const;

export type Theme = keyof typeof THEMES;

export const THEME_SLUGS = Object.keys(THEMES) as [Theme, ...Theme[]];
