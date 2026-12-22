// Temas do filtro do blog, achados por palavra-chave no título e no resumo.
const TOPICS: [name: string, pattern: RegExp][] = [
  ["OpenAI", /\b(openai|chatgpt|gpt-?\d|sora)\b/i],
  ["Google", /\b(google|gemini|deepmind)\b/i],
  ["Anthropic", /\b(anthropic|claude)\b/i],
  ["Meta", /\b(meta ai|llama|whatsapp|instagram|facebook)\b|\bMeta\b/],
  ["Microsoft", /\b(microsoft|copilot|windows)\b/i],
  ["Apple", /\b(apple|iphone|siri)\b/i],
  ["Chips", /\b(nvidia|chips?|gpus?|processador(es)?)\b/i],
  ["Brasil", /\b(brasil|brasileir[oa]s?)\b/i],
  ["Celular", /\b(celular(es)?|smartphones?|android|iphone)\b/i],
  ["Robôs", /(?<!\p{L})rob(ô|ôs|ótica)(?!\p{L})/iu],
  ["Educação", /\b(escolas?|alunos?|professor(es|as?)?)\b|educação|estudantes/i],
  ["Trabalho", /\b(empregos?|trabalho|demiss(ão|ões)|vagas?|reuni(ão|ões))(?!\p{L})/iu],
];

export function findTopics(text: string): string[] {
  return TOPICS.filter(([, pattern]) => pattern.test(text)).map(([name]) => name);
}

/** Temas com pelo menos duas notícias, do mais usado pro menos. */
export function popularTopics(posts: { topics: string[] }[], max = 8): string[] {
  const count = new Map<string, number>();
  for (const topic of posts.flatMap((p) => p.topics)) count.set(topic, (count.get(topic) ?? 0) + 1);
  return [...count].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, max).map(([topic]) => topic);
}
