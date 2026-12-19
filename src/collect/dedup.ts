// Deduplicação por URL e por título parecido (mesma notícia em sites diferentes).

const STOPWORDS = new Set([
  // pt
  "a", "o", "as", "os", "de", "da", "do", "das", "dos", "e", "em", "no", "na", "nos", "nas", "um", "uma",
  "para", "por", "com", "que", "se", "ao", "aos", "sua", "seu", "mais", "como", "diz", "apos",
  // en
  "the", "an", "of", "to", "in", "on", "for", "and", "with", "is", "are", "its", "at", "by", "from", "after", "says",
]);

/** Normaliza URL: tira query de rastreio, fragmento e barra final. */
export function normalizeUrl(raw: string): string {
  try {
    const u = new URL(raw.trim());
    u.hash = "";
    for (const key of [...u.searchParams.keys()]) {
      if (/^(utm_|fbclid|gclid|ref$|source$)/i.test(key)) u.searchParams.delete(key);
    }
    u.hostname = u.hostname.replace(/^www\./, "");
    if (u.pathname.length > 1) u.pathname = u.pathname.replace(/\/+$/, "");
    return u.toString().replace(/\/$/, "");
  } catch {
    return raw.trim();
  }
}

/** Minúsculas, sem acento, sem pontuação e sem palavras vazias. */
export function titleTokens(title: string): Set<string> {
  const words = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOPWORDS.has(w));
  return new Set(words);
}

/** Similaridade de Jaccard entre os conjuntos de palavras dos títulos (0 a 1). */
export function titleSimilarity(a: string, b: string): number {
  const ta = titleTokens(a);
  const tb = titleTokens(b);
  if (ta.size === 0 || tb.size === 0) return 0;
  let inter = 0;
  for (const w of ta) if (tb.has(w)) inter++;
  return inter / (ta.size + tb.size - inter);
}

export const SIMILARITY_THRESHOLD = 0.6;

export function isDuplicate(
  candidate: { url: string; title: string },
  known: { url: string; title: string }[],
  threshold = SIMILARITY_THRESHOLD,
): boolean {
  const url = normalizeUrl(candidate.url);
  return known.some(
    (k) => normalizeUrl(k.url) === url || titleSimilarity(k.title, candidate.title) >= threshold,
  );
}

/** Remove duplicadas da própria lista e as que já existem no banco. Mantém a primeira ocorrência. */
export function dedupe<T extends { url: string; title: string }>(items: T[], known: { url: string; title: string }[] = []): T[] {
  const seen = [...known];
  const out: T[] = [];
  for (const item of items) {
    if (isDuplicate(item, seen)) continue;
    out.push(item);
    seen.push(item);
  }
  return out;
}
