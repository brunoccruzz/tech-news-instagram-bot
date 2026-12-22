// Estilo visual das fotos de fundo: still life conceitual, luz quente, tons claros com laranja
export const IMAGE_STYLE =
  "editorial still life photography, conceptual, objects resting on a clean desk, soft warm window light, " +
  "orange and peach glow in the background, shallow depth of field, blurred background, light neutral tones, " +
  "photorealistic, minimal composition, vertical 4:5, no text, no letters, no logos, no brand names, no people";

export function buildImagePrompt(scene: string): string {
  return `${scene.trim().replace(/\.$/, "")}. ${IMAGE_STYLE}`;
}

/** Termos copiados dos exemplos do prompt: o LLM às vezes repete o exemplo em vez de pensar na notícia. */
const PROMPT_EXAMPLES = ["microchip scale coins", "padlock circuit board", "camera desk", "laptop desk cursor", "padlock resume paper"];

/** Buscas reserva por editoria, que sempre trazem foto boa no Unsplash. */
export const FALLBACK_QUERIES: Record<string, string[]> = {
  ia: ["artificial intelligence abstract", "circuit board macro", "laptop dark desk", "neural network abstract", "robot hand", "smartphone dark desk"],
  cyber: ["padlock keyboard", "cyber security dark", "laptop code dark"],
  hardware: ["microchip macro", "computer hardware dark", "server room"],
  geral: ["smartphone desk", "laptop dark desk", "technology abstract"],
};

/**
 * Lista de buscas em ordem: a do LLM, a versão curta dela (2 primeiras palavras) e as reservas da editoria.
 * Sem o sufixo "still life", que zerava os resultados do Unsplash.
 */
export function stockQueries(query: string, category = "ia", seed = Date.now()): string[] {
  const clean = query.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").replace(/\s+/g, " ").trim();
  const copied = PROMPT_EXAMPLES.some((e) => clean.startsWith(e));
  const fallback = [...(FALLBACK_QUERIES[category] ?? FALLBACK_QUERIES.ia!)];
  // Gira as reservas pra não repetir sempre a mesma foto
  const start = Math.abs(seed) % fallback.length;
  const rotated = [...fallback.slice(start), ...fallback.slice(0, start)];
  // Sem encurtar a busca do LLM: "ai vision 3d model" virou "ai vision" e trouxe placa de ótica
  const own = copied || !clean ? [] : [clean];
  return [...new Set([...own, ...rotated.slice(0, 2)].filter(Boolean))];
}

const TECH_WORDS = [
  "computer", "laptop", "macbook", "phone", "smartphone", "iphone", "screen", "monitor", "display", "keyboard",
  "circuit", "chip", "microchip", "processor", "cpu", "gpu", "hardware", "electronic", "robot", "robotic", "android",
  "technology", "tech", "digital", "code", "coding", "programming", "data", "server", "network", "neural", "ai",
  "artificial", "intelligence", "virtual", "3d render", "abstract", "neon", "led", "glow", "futuristic",
  "device", "tablet", "camera", "lens", "drone", "headset", "vr", "cable", "desk", "workspace", "office", "money", "coin",
  "chart", "graph", "math", "equation", "chalkboard", "book", "paper", "padlock", "lock", "security",
];

/** true se a descrição da foto parece de tecnologia (evita resultados literais fora de contexto). */
export function looksTech(description: string): boolean {
  const t = ` ${description.toLowerCase().replace(/[^a-z0-9 ]+/g, " ")} `;
  return TECH_WORDS.some((w) => t.includes(` ${w}`));
}
