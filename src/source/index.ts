// Lê a matéria original (não só o resumo do feed): o texto vira a base da escrita e da checagem.
// Sem texto suficiente, a notícia não é publicada.
import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";
import { fetchWithRetry } from "../lib/http";
import { logger } from "../lib/log";

const log = logger("source");
/** Menos que isso não dá pra conferir fato nenhum. */
export const MIN_SOURCE_CHARS = 600;
export const MAX_SOURCE_CHARS = 14_000;

export interface SourceText {
  url: string;
  title: string;
  text: string;
  /** og:image da página, quando houver. */
  image?: string;
  ok: boolean;
  reason?: string;
}

/** Extrai o texto principal de um HTML (exportada pra teste). */
export function extractText(html: string, url: string): { title: string; text: string; image?: string } {
  const { document } = parseHTML(html);
  const og = document.querySelector('meta[property="og:image"]')?.getAttribute("content") ?? undefined;
  const article = new Readability(document as unknown as ConstructorParameters<typeof Readability>[0], { charThreshold: 300 }).parse();
  const text = (article?.textContent ?? "").replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
  const image = og && /^https:\/\//.test(og) ? og : og?.startsWith("/") ? new URL(og, url).href : undefined;
  return { title: article?.title ?? "", text: text.slice(0, MAX_SOURCE_CHARS), image };
}

export async function fetchSource(url: string): Promise<SourceText> {
  try {
    const res = await fetchWithRetry(
      url,
      { headers: { "User-Agent": "Mozilla/5.0 (compatible; cruznews-bot/1.0; +https://cruznews.com.br)", Accept: "text/html" } },
      { label: "fonte", retries: 1, timeoutMs: 20_000 },
    );
    if (!res.ok) return { url, title: "", text: "", ok: false, reason: `fonte respondeu HTTP ${res.status}` };
    const type = res.headers.get("content-type") ?? "";
    if (!type.includes("html")) return { url, title: "", text: "", ok: false, reason: `fonte não é HTML (${type})` };
    const { title, text, image } = extractText(await res.text(), res.url || url);
    if (text.length < MIN_SOURCE_CHARS) {
      return { url, title, text, image, ok: false, reason: `texto da fonte curto demais (${text.length} caracteres), provável paywall ou bloqueio` };
    }
    return { url, title, text, image, ok: true };
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    log.warn(`não deu pra ler ${url}: ${reason}`);
    return { url, title: "", text: "", ok: false, reason };
  }
}
