import { z } from "zod";
import { POST_CATEGORIES } from "../curate";
import type { PostWithArticle } from "../db/types";
import { findTopics } from "./topics";

const webUrl = z.url({ protocol: /^https?$/ });

/** Só o que o blog usa do JSON do post. Mais tolerante que o schema do LLM, pra aceitar posts antigos. */
const storedSchema = z.object({
  headline: z.string().min(1),
  highlight_words: z.array(z.string()).default([]),
  slides: z.array(z.object({ type: z.enum(["context", "impact", "protect"]), text: z.string().min(1) })).min(1),
  source: z.object({ name: z.string().min(1), url: webUrl }),
  source_count: z.number().int().min(1).optional().catch(undefined),
  photo: z.object({ url: webUrl, credit: z.string() }).optional().catch(undefined),
});

export interface BlogPost {
  id: string;
  slug: string;
  headline: string;
  highlightWords: string[];
  /** Resumo curto: abre a matéria e aparece nos cards e no Google. */
  summary: string;
  context: string[];
  impact: string[];
  protect: string[];
  source: { name: string; url: string };
  /** Quantos sites deram o assunto, contando a própria fonte. Posts antigos não têm. */
  sourceCount?: number;
  topics: string[];
  photo?: { url: string; credit: string };
  date: Date;
}

export function slugify(text: string, max = 70): string {
  const slug = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  if (slug.length <= max) return slug;
  return slug.slice(0, max + 1).replace(/-[^-]*$/, "").slice(0, max);
}

/** Tira da legenda do Instagram o gancho, a linha de fonte e as hashtags: sobra só o resumo. */
export function summaryFromCaption(caption: string): string {
  const paragraphs = caption
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter((p) => p && !/^fonte\s*:/i.test(p) && !/^(#\S+\s*)+$/.test(p));
  return (paragraphs.length > 1 ? paragraphs.slice(1) : paragraphs).join(" ");
}

/** Converte um post aprovado em página do blog. Devolve undefined se não servir (outra editoria ou dado inválido). */
export function toBlogPost(post: PostWithArticle): BlogPost | undefined {
  const parsed = storedSchema.safeParse(post.slides);
  if (!parsed.success || !post.id || !post.created_at) return undefined;
  if (!POST_CATEGORIES.includes(post.article.category)) return undefined;
  const { headline, highlight_words, slides, source, photo, source_count } = parsed.data;
  const texts = (type: string) => slides.filter((s) => s.type === type).map((s) => s.text);
  const summary = summaryFromCaption(post.caption) || slides[0]!.text;
  return {
    id: post.id,
    // O pedaço do id evita colisão entre manchetes iguais
    slug: `${slugify(headline)}-${post.id.slice(0, 6)}`,
    headline,
    highlightWords: highlight_words,
    summary,
    context: texts("context"),
    impact: texts("impact"),
    protect: texts("protect"),
    source,
    sourceCount: source_count,
    topics: findTopics(`${headline} ${summary}`),
    photo,
    date: new Date(post.created_at),
  };
}

/** Pede ao banco de fotos o corte no tamanho certo. Outros endereços voltam como estão. */
export function photoUrl(url: string, width: number, height: number): string {
  const u = new URL(url);
  if (u.hostname !== "images.unsplash.com" && u.hostname !== "images.pexels.com") return url;
  u.searchParams.delete("dpr");
  u.searchParams.set("w", String(width));
  u.searchParams.set("h", String(height));
  u.searchParams.set("fit", "crop");
  return u.toString();
}

/** Notícias pra ler em seguida: primeiro as que têm tema em comum, depois as mais novas. */
export function relatedPosts(post: BlogPost, posts: BlogPost[], max = 3): BlogPost[] {
  const shares = (p: BlogPost) => p.topics.some((t) => post.topics.includes(t));
  const others = posts.filter((p) => p !== post);
  return [...others.filter(shares), ...others.filter((p) => !shares(p))].slice(0, max);
}

/** Capa: entre as notícias das últimas 48h (contando da mais nova), a que saiu em mais sites. */
export function pickLead(posts: BlogPost[]): BlogPost | undefined {
  const newest = posts[0];
  if (!newest) return undefined;
  const fresh = posts.filter((p) => newest.date.getTime() - p.date.getTime() <= 48 * 3600_000);
  return fresh.reduce((best, p) => ((p.sourceCount ?? 1) > (best.sourceCount ?? 1) ? p : best));
}
