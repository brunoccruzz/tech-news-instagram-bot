// Empresas de IA cujos lançamentos têm prioridade máxima no perfil
export const AI_LABS = [
  "openai", "chatgpt", "gpt-", "sora", "anthropic", "claude", "google deepmind", "deepmind", "gemini",
  "meta ai", "llama", "xai", "grok", "mistral", "deepseek", "qwen", "nvidia", "copilot", "perplexity", "cursor", "notebooklm",
];

const LAUNCH_WORDS = [
  "lança", "lançamento", "anuncia", "apresenta", "novo modelo", "nova versão", "disponível", "chega",
  "launch", "launches", "announces", "introduces", "unveils", "releases", "rolls out", "new model",
];

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** true se a notícia cita um lab de IA. */
export function mentionsAiLab(text: string): boolean {
  const t = norm(text);
  return AI_LABS.some((lab) => t.includes(lab));
}

/** true se parece lançamento de um lab de IA (cita o lab e uma palavra de lançamento). */
export function isAiLabLaunch(text: string): boolean {
  const t = norm(text);
  return mentionsAiLab(t) && LAUNCH_WORDS.some((w) => t.includes(norm(w)));
}

const AI_WORDS = [
  " ia ", " ai ", "inteligencia artificial", "artificial intelligence", "llm", "chatbot", "agente", "agent",
  "modelo de linguagem", "language model", "machine learning", "aprendizado de maquina", "generativa", "generative",
];

/** true se a notícia parece ser de IA (lab citado ou termos de IA). */
export function mentionsAi(text: string): boolean {
  const t = ` ${norm(text).replace(/[^a-z0-9-]+/g, " ")} `;
  return mentionsAiLab(t) || AI_WORDS.some((w) => t.includes(w));
}
