// Quem publicou, pro texto: feed "Claude Changelog" vira "Anthropic", e "segundo a Tecnoblog" vira "segundo o Tecnoblog".
const PUBLISHER: Record<string, string> = {
  Claude: "Anthropic",
  "Claude Changelog": "Anthropic",
  "Claude Code": "Anthropic",
  Codex: "OpenAI",
  "Google Gemini": "Google",
  "Google AI": "Google",
  "Google Labs": "Google",
  "Google DeepMind": "Google DeepMind",
  "GitHub Copilot": "GitHub",
  "Olhar Digital IA": "Olhar Digital",
  "InfoMoney IA": "InfoMoney",
  "g1 Tecnologia": "g1",
  "TechCrunch IA": "TechCrunch",
  "The Verge IA": "The Verge",
  "MIT Technology Review IA": "MIT Technology Review",
  "9to5Google Gemini": "9to5Google",
};

// Artigo certo antes do nome (o padrão é "o", de "o site")
const FEMININE = new Set(["Anthropic", "OpenAI", "Google DeepMind", "Cursor", "InfoMoney", "MIT Technology Review", "Reuters"]);

export function publisherName(sourceName: string): string {
  return PUBLISHER[sourceName] ?? sourceName;
}

/** "segundo o Tecnoblog", "segundo a Anthropic". */
export function accordingTo(sourceName: string): string {
  const name = publisherName(sourceName);
  return `segundo ${FEMININE.has(name) ? "a" : "o"} ${name}`;
}
