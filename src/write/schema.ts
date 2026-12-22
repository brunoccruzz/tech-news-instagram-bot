import { z } from "zod";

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

/** Saída do LLM no passo write (seção 8 do CLAUDE.md). */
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
    // Definidos pelo código (nunca pelo LLM): tema do perfil e, em skills, o repositório
    theme: z.enum(["skills", "claude", "claude-code", "chatgpt"]).nullish(),
    repo: z.object({ full_name: z.string(), trend_reason: z.string() }).nullish(),
  })
  .superRefine((post, ctx) => {
    const headline = post.headline.toLowerCase();
    for (const w of post.highlight_words) {
      if (!headline.includes(w.toLowerCase())) {
        ctx.addIssue({ code: "custom", path: ["highlight_words"], message: `"${w}" não está na manchete` });
      }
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
