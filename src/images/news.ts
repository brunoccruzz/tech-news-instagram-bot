// Foto das notícias: nunca imagem gerada por IA (notícia de fato ou pessoa real).
// Ordem: imagem oficial do próprio anúncio (fonte oficial da empresa) → banco de fotos com licença
// (Unsplash/Pexels, filtro de tema) → sem foto, a arte da marca.
import { SOURCES } from "../config/sources";
import type { Article } from "../db/types";
import { findBackground, type BackgroundPhoto } from ".";

const OFFICIAL = new Set(SOURCES.filter((s) => s.official).map((s) => s.name));
/** Domínios das empresas cujas imagens de anúncio usamos com crédito de divulgação. */
const OFFICIAL_IMAGE_HOSTS = /(^|\.)(anthropic\.com|claude\.com|claude\.ai|openai\.com|chatgpt\.com|blog\.google|deepmind\.google|github\.blog|cursor\.com)$/i;

/** Empresa dona da imagem de divulgação, pelo endereço da imagem ou do anúncio. */
export function photoOwner(urls: string): string | undefined {
  if (/openai|chatgpt/i.test(urls)) return "OpenAI";
  if (/blog\.google|deepmind|gweb-uniblog/i.test(urls)) return "Google";
  if (/anthropic|claude/i.test(urls)) return "Anthropic";
  if (/github\.blog|blog\.github/i.test(urls)) return "GitHub";
  if (/cursor\.com/i.test(urls)) return "Cursor";
  return undefined;
}

export interface NewsPhoto extends BackgroundPhoto {
  kind: "oficial" | "banco" | "marca";
}

export async function newsPhoto(article: Article, ogImage: string | undefined, imageQuery: string, category: string): Promise<NewsPhoto> {
  if (ogImage && OFFICIAL.has(article.source_name)) {
    const host = new URL(ogImage).hostname;
    if (OFFICIAL_IMAGE_HOSTS.test(host) || OFFICIAL_IMAGE_HOSTS.test(new URL(article.url).hostname)) {
      const company = photoOwner(`${host} ${article.url}`) ?? article.source_name;
      return { url: ogImage, credit: `Imagem: divulgação/${company}`, kind: "oficial" };
    }
  }
  // Banco de fotos sem o gerador por IA, mesmo que IMAGE_MODEL esteja definido
  const stock = await findBackground(imageQuery, { category, noAi: true });
  if (stock) return { ...stock, kind: "banco" };
  return { url: "", credit: "", kind: "marca" };
}
