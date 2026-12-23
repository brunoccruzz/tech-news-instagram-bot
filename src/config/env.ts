import { z } from "zod";

// Tira espaços/quebras de linha coladas sem querer; vazias ("") viram undefined
const clean = (v: unknown) => (typeof v === "string" ? v.trim() || undefined : v);
const optional = z.preprocess(clean, z.string().optional());
const bool = (def: boolean) =>
  z.preprocess((v) => (v === "" || v === undefined ? def : String(v).toLowerCase() === "true"), z.boolean());

const schema = z.object({
  OPENROUTER_API_KEY: optional,
  LLM_MODEL: z.preprocess(clean, z.string().default("nvidia/nemotron-3.5-super-vl:free,prime-intellect/intellect-4:free,z-ai/glm-5.3:free")),
  SUPABASE_URL: optional,
  SUPABASE_SERVICE_ROLE_KEY: optional,
  SUPABASE_BUCKET: z.preprocess(clean, z.string().default("posts")),
  IG_USER_ID: optional,
  IG_ACCESS_TOKEN: optional,
  TELEGRAM_BOT_TOKEN: optional,
  TELEGRAM_CHAT_ID: optional,
  UNSPLASH_ACCESS_KEY: optional,
  PEXELS_API_KEY: optional,
  GH_DISPATCH_TOKEN: optional,
  // Marca (provisória até escolher nome e @)
  PROFILE_NAME: z.preprocess(clean, z.string().default("cruznews.ai")),
  PROFILE_HANDLE: z.preprocess(clean, z.string().default("@cruznews.ai")),
  // Endereço público do blog, sem barra no fim (aceita subpasta)
  BLOG_URL: z.preprocess(clean, z.url().default("https://cruznews.com.br")),
  // Caminho de um Chrome já instalado (dev local); vazio = Chromium do Playwright
  CHROME_PATH: optional,
  // Modelo de imagem do OpenRouter para gerar o fundo (vazio = não gera, usa banco de fotos)
  IMAGE_MODEL: optional,
  IG_API_VERSION: z.preprocess(clean, z.string().default("v25.0")),
  // Token do GitHub Actions: aumenta o limite da busca de skills
  GITHUB_TOKEN: z.preprocess(clean, z.string().optional()),
  GH_REPO: z.preprocess(clean, z.string().default("brunoccruzz/tech-news-instagram-bot")),
  TELEGRAM_WEBHOOK_SECRET: optional,
  AUTO_PUBLISH: bool(false),
  /** Manda prévia e botões de aprovação no Telegram (desligado: as notícias vão pro blog). */
  TELEGRAM_POSTS: bool(false),
  /** Publica no site sozinho quando a notícia passa nas checagens. Começa desligado até o teste de qualidade. */
  SITE_AUTOPUBLISH: bool(false),
  /** Quantas notícias o site recebe sozinho por dia (começa baixo e sobe quando a qualidade se firmar). */
  SITE_MAX_PER_DAY: z.preprocess(clean, z.coerce.number().int().min(0).max(20).default(6)),
  DRY_RUN: bool(true),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

export function env(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Variáveis de ambiente inválidas: ${z.prettifyError(parsed.error)}`);
  }
  cached = parsed.data;
  return cached;
}

/** Garante que uma variável opcional está preenchida antes de um passo que depende dela. */
export function requireEnv<K extends keyof Env>(key: K): NonNullable<Env[K]> {
  const value = env()[key];
  if (value === undefined || value === "") {
    throw new Error(`Variável ${String(key)} não configurada (veja o .env.example)`);
  }
  return value as NonNullable<Env[K]>;
}
