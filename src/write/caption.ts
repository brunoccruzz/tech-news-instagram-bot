import type { PostContent } from "./schema";

export const IG_CAPTION_LIMIT = 2200;

/**
 * Monta a legenda final: texto do LLM + "Fonte: X (link na bio)" + hashtags.
 * Tira do texto do LLM qualquer linha de fonte ou hashtag, pra não duplicar.
 */
export function buildCaption(post: Pick<PostContent, "caption" | "hashtags" | "source">): string {
  const body = post.caption
    .split("\n")
    .filter((line) => !/^\s*fonte\s*:/i.test(line) && !/^\s*(#\S+\s*)+$/.test(line))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  const hashtags = [...new Set(post.hashtags.map((h) => h.trim().toLowerCase()))].join(" ");
  const caption = `${body}\n\nFonte: ${post.source.name}. Matéria completa em cruznews.com.br (link na bio)\n\n${hashtags}`;
  if (caption.length > IG_CAPTION_LIMIT) {
    throw new Error(`legenda com ${caption.length} caracteres (limite ${IG_CAPTION_LIMIT})`);
  }
  return caption;
}
