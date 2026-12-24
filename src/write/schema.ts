import { z } from "zod";
import { THEME_SLUGS } from "../config/themes";

export const MAX_WORDS_PER_SLIDE = 45;
export const MAX_HEADLINE_WORDS = 12;

/** Corrige hashtag comum de LLM: sem #, com acento, espaço ou maiúscula. */
export function normalizeHashtag(v: unknown): unknown {
  if (typeof v !== "string") return v;
  const body = v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9_]/g, "");
  return body ? `#${body}` : v;
}

const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

export const slideSchema = z.object({
  type: z.enum(["context", "impact", "protect"]),
  text: z
    .string()
    .min(10)
    .refine((t) => wordCount(t) <= MAX_WORDS_PER_SLIDE, `slide com mais de ${MAX_WORDS_PER_SLIDE} palavras`),
});

const para = z.string().min(20).max(900);

/** Matéria completa do site (lida pelo blog em posts.slides.article). */
export const articleSchema = z.object({
  summary: z.string().min(20).max(320),
  quick: z.array(z.string().min(10).max(220)).min(3).max(4),
  sections: z.array(z.object({ title: z.string().min(5).max(90), paragraphs: z.array(para).min(1).max(4) })).min(2).max(4),
  practical: z.array(z.string().min(10).max(260)).max(4),
  unknowns: z.array(z.string().min(10).max(260)).max(3).default([]),
  // Preenchido pelo código: a principal primeiro, depois as outras que deram a mesma notícia
  sources: z.array(z.object({ name: z.string().min(1), url: z.url() })).default([]),
});
export type ArticleBody = z.infer<typeof articleSchema>;

/** Saída do LLM no passo write (formato em prompts/write.md). */
export const postContentSchema = z
  .object({
    category: z.enum(["ia", "cyber", "hardware", "geral"]),
    headline: z
      .string()
      .min(10)
      .max(110)
      .refine((h) => wordCount(h) <= MAX_HEADLINE_WORDS, `manchete com mais de ${MAX_HEADLINE_WORDS} palavras`),
    highlight_words: z.array(z.string().min(1)).min(1).max(3),
    // capa + 2 a 5 slides + slide final = carrossel de 4 a 7
    slides: z.array(slideSchema).min(2).max(5),
    caption: z.string().min(20).max(1200),
    hashtags: z.array(z.preprocess(normalizeHashtag, z.string().regex(/^#[\p{L}\p{N}_]+$/u, "hashtag inválida"))).min(5).max(8),
    image_query: z.string().min(2),
    // Cena conceitual para gerar a foto de fundo por IA (opcional para não quebrar posts antigos)
    image_prompt: z.string().min(10).max(400).optional(),
    source: z.object({ name: z.string().min(1), url: z.url() }),
    article: articleSchema.optional(),
    // Definidos pelo código (nunca pelo LLM): tema do perfil e, em skills, o repositório
    theme: z.enum(THEME_SLUGS).nullish(),
    repo: z.object({ full_name: z.string(), trend_reason: z.string() }).nullish(),
  })
  .superRefine((post, ctx) => {
    const headline = post.headline.toLowerCase();
    for (const w of post.highlight_words) {
      if (!headline.includes(w.toLowerCase())) {
        ctx.addIssue({ code: "custom", path: ["highlight_words"], message: `"${w}" não está na manchete` });
      }
    }
    if (post.category !== "cyber" && post.slides.some((s) => s.type === "protect")) {
      ctx.addIssue({ code: "custom", path: ["slides"], message: 'slide "protect" só em notícia de cyber; aqui use "context" ou "impact"' });
    }
    if (post.category === "cyber" && !post.slides.some((s) => s.type === "protect")) {
      ctx.addIssue({ code: "custom", path: ["slides"], message: 'post de cyber precisa de slide "protect"' });
    }
  });

export type PostContent = z.infer<typeof postContentSchema>;

/** Valida a saída e devolve os erros em texto, pra reaproveitar no retry. */
export function validatePostContent(data: unknown): { ok: true; post: PostContent } | { ok: false; error: string } {
  const r = postContentSchema.safeParse(data);
  return r.success ? { ok: true, post: r.data } : { ok: false, error: z.prettifyError(r.error) };
}
