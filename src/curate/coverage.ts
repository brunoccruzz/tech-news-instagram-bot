// "Repercussão": quantas fontes diferentes falaram do mesmo assunto nas últimas horas.
// Notícia que aparece em vários sites é a que está bombando.
import { titleSimilarity, titleTokens } from "../collect/dedup";

/** Palavras comuns demais em notícia de IA pra indicar que é o mesmo assunto. */
const GENERIC = new Set([
  "inteligencia", "artificial", "intelligence", "modelo", "modelos", "model", "models", "novo", "nova", "novos", "novas",
  "new", "agora", "now", "pode", "can", "will", "vai", "usuarios", "users", "empresa", "company", "sobre", "about",
  "lanca", "launches", "anuncia", "announces", "recurso", "feature", "features", "tech", "tecnologia",
]);

/** Nomes com versão ("GPT-6", "Gemini 3.5", "Claude 5") viram um token só, que vale por dois. */
function versionTokens(title: string): string[] {
  const t = title.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return [...t.matchAll(/\b([a-z]{2,})[\s-]?(\d+(?:\.\d+)?)\b/g)].map((m) => `v:${m[1]}${m[2]}`);
}

function keyTokens(title: string): Set<string> {
  const words = [...titleTokens(title)].filter((w) => w.length >= 3 && !/^\d+$/.test(w) && !GENERIC.has(w));
  return new Set([...words, ...versionTokens(title)]);
}

interface Item { id?: string; title: string; source_name: string }

/** true se os dois títulos parecem o mesmo assunto. */
export function sameStory(a: string, b: string): boolean {
  const ta = keyTokens(a);
  const tb = keyTokens(b);
  let shared = 0;
  for (const w of ta) if (tb.has(w)) shared += w.startsWith("v:") ? 2 : 1;
  return shared >= 2 || titleSimilarity(a, b) >= 0.35;
}

/**
 * Versão rígida, pro que aparece no site ("Saiu em N sites"): 3+ palavras-chave em comum (nome com versão vale 2)
 * ou títulos muito parecidos. A frouxa serve pra não repetir assunto; esta não pode juntar notícias diferentes.
 */
export function sameStoryStrict(a: string, b: string): boolean {
  const ta = keyTokens(a);
  const tb = keyTokens(b);
  let shared = 0;
  for (const w of ta) if (tb.has(w)) shared += w.startsWith("v:") ? 2 : 1;
  return shared >= 3 || titleSimilarity(a, b) >= 0.5;
}

/** Fontes diferentes da principal que deram a mesma notícia, pelo critério rígido. */
export function strictCoverage(article: Item, recent: Item[]): number {
  const sources = new Set<string>();
  for (const other of recent) {
    if (other.source_name === article.source_name || (other.id && other.id === article.id)) continue;
    if (sameStoryStrict(article.title, other.title)) sources.add(other.source_name);
  }
  return sources.size;
}

/** Número de OUTRAS fontes com título parecido (2+ palavras-chave em comum ou similaridade >= 0.35). */
export function coverage(article: Item, recent: Item[]): number {
  const sources = new Set<string>();
  for (const other of recent) {
    if (other.source_name === article.source_name || (other.id && other.id === article.id)) continue;
    if (sameStory(article.title, other.title)) sources.add(other.source_name);
  }
  return sources.size;
}

/** Bônus na nota final: meio ponto por fonte extra, até 2 pontos. */
export function coverageBonus(n: number): number {
  return Math.min(2, n * 0.5);
}
