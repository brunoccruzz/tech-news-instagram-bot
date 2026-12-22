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
  const words = clean.split(" ");
  const fallback = [...(FALLBACK_QUERIES[category] ?? FALLBACK_QUERIES.ia!)];
  // Gira as reservas pra não repetir sempre a mesma foto
  const start = Math.abs(seed) % fallback.length;
  const rotated = [...fallback.slice(start), ...fallback.slice(0, start)];
  const own = copied || !clean ? [] : [clean, words.length > 2 ? words.slice(0, 2).join(" ") : ""];
  return [...new Set([...own, ...rotated.slice(0, 2)].filter(Boolean))];
}
