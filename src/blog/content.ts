import { z } from "zod";
import { POST_CATEGORIES } from "../curate";
import type { PostWithArticle, SkillRow } from "../db/types";
import { isDenied } from "../collect/skills";
import { toArea, type Area } from "../config/areas";
import type { Theme } from "../config/themes";
import { photoOwner } from "../images/news";
import { resolveTheme } from "./theme";

const webUrl = z.url({ protocol: /^https?$/ });

/** Só o que o blog usa do JSON do post. Mais tolerante que o schema do LLM, pra aceitar posts antigos. */
const storedSchema = z.object({
  category: z.string().optional().catch(undefined),
  headline: z.string().min(1),
  highlight_words: z.array(z.string()).default([]),
  slides: z.array(z.object({ type: z.enum(["context", "impact", "protect"]), text: z.string().min(1) })).min(1),
  source: z.object({ name: z.string().min(1), url: webUrl }),
  source_count: z.number().int().min(1).optional().catch(undefined),
  /** Matéria completa pro site. Sem ela, a página usa os textos dos slides. */
  article: z
    .object({
      summary: z.string().trim().min(1).optional().catch(undefined),
      quick: z.array(z.string().trim().min(1)).default([]).catch([]),
      sections: z.array(z.object({ title: z.string().trim().min(1), paragraphs: z.array(z.string().trim().min(1)).min(1) })).default([]).catch([]),
      practical: z.array(z.string().trim().min(1)).default([]).catch([]),
      unknowns: z.array(z.string().trim().min(1)).default([]).catch([]),
      sources: z.array(z.object({ name: z.string().min(1), url: webUrl })).default([]).catch([]),
    })
    .optional()
    .catch(undefined),
  photo: z.object({ url: webUrl, credit: z.string() }).optional().catch(undefined),
  /** Dados do repositório, em post de skill. O que faltar o site esconde. */
  skill: z
    .object({
      name: z.string().min(1).optional().catch(undefined),
      purpose: z.string().min(1).optional().catch(undefined),
      stars: z.number().int().min(0).optional().catch(undefined),
      stars_at: z.coerce.date().optional().catch(undefined),
      stars_week: z.number().int().optional().catch(undefined),
      install: z.string().min(1).optional().catch(undefined),
    })
    .default({})
    .catch({}),
});

export interface Skill {
  name: string;
  purpose?: string;
  repoUrl?: string;
  /** Por que está em alta, ex: "+1.240 estrelas em 7 dias". */
  trend?: string;
  stars?: number;
  starsAt?: Date;
  starsWeek: number;
  /** Comando de instalar, como está no repositório. */
  install?: string;
}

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
  /** Resumo rápido, seções com subtítulo e o que muda na prática. Vazios em post antigo. */
  quick: string[];
  sections: { title: string; paragraphs: string[] }[];
  practical: string[];
  /** O que faltou na fonte e faria diferença, ex: preço. */
  unknowns: string[];
  /** Todas as fontes lidas, a principal primeiro. */
  sources: { name: string; url: string }[];
  /** Quantos sites deram o assunto, contando a própria fonte. Posts antigos não têm. */
  sourceCount?: number;
  theme?: Theme;
  /** Só em skill: vai pro catálogo, não pra lista de notícias. */
  skill?: Skill;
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

/** Até 1/1/2027 o bot creditava à Anthropic as imagens de divulgação do Google, do GitHub e do Cursor. */
function fixCredit(credit: string, sourceUrl: string): string {
  const owner = credit === "Imagem: divulgação/Anthropic" ? photoOwner(new URL(sourceUrl).hostname) : undefined;
  return owner ? `Imagem: divulgação/${owner}` : credit;
}

/** Converte um post aprovado em página do blog. Devolve undefined se não servir (outra editoria ou dado inválido). */
export function toBlogPost(post: PostWithArticle): BlogPost | undefined {
  const parsed = storedSchema.safeParse(post.slides);
  if (!parsed.success || !post.id || !post.created_at) return undefined;
  if (!POST_CATEGORIES.includes(post.article.category)) return undefined;
  const { headline, highlight_words, slides, source, photo, source_count, skill, article } = parsed.data;
  const texts = (type: string) => slides.filter((s) => s.type === type).map((s) => s.text);
  // "Como se proteger" é só de cyber: fora dela a IA às vezes usa esse tipo num texto qualquer, que vira contexto
  const isCyber = (parsed.data.category ?? post.article.category) === "cyber";
  const summary = article?.summary || summaryFromCaption(post.caption) || slides[0]!.text;
  const theme = resolveTheme(post.theme, `${headline} ${summary}`);
  return {
    id: post.id,
    // O pedaço do id evita colisão entre manchetes iguais
    slug: `${slugify(headline)}-${post.id.slice(0, 6)}`,
    headline,
    highlightWords: highlight_words,
    summary,
    context: isCyber ? texts("context") : [...texts("context"), ...texts("protect")],
    impact: texts("impact"),
    protect: isCyber ? texts("protect") : [],
    source,
    quick: article?.quick ?? [],
    sections: article?.sections ?? [],
    practical: article?.practical ?? [],
    unknowns: article?.unknowns ?? [],
    sources: [source, ...(article?.sources ?? []).filter((s) => s.url !== source.url)],
    sourceCount: source_count,
    theme,
    skill:
      theme === "skills"
        ? {
            name: skill.name ?? headline,
            purpose: skill.purpose,
            repoUrl: webUrl.safeParse(post.repo_url).data,
            trend: post.trend_reason?.trim() || undefined,
            stars: skill.stars,
            starsAt: skill.stars_at,
            starsWeek: skill.stars_week ?? 0,
            install: skill.install?.trim(),
          }
        : undefined,
    photo: photo && { ...photo, credit: fixCredit(photo.credit, source.url) },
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
  const shares = (p: BlogPost) => post.theme !== undefined && p.theme === post.theme;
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

/** As notícias que saíram em mais sites; no empate, a mais nova. */
export function mostCovered(posts: BlogPost[], max: number): BlogPost[] {
  return [...posts].sort((a, b) => (b.sourceCount ?? 1) - (a.sourceCount ?? 1) || b.date.getTime() - a.date.getTime()).slice(0, max);
}

/** Item da aba Skills. As da tabela têm página de estudo; as que viraram post aprovado apontam pra ele também. */
export interface CatalogSkill extends Skill {
  summary: string;
  date: Date;
  area?: Area;
  isNew: boolean;
  post?: BlogPost;
  /** Endereço da página própria. Sem ele, a skill só existe como post. */
  slug?: string;
  whenToUse: string[];
  example?: string;
  cautions: string[];
  worksWith: string[];
  author?: string;
  license?: string;
  installs?: number;
  installsSource?: string;
  installsUrl?: string;
  installsAt?: Date;
  repoUpdatedAt?: Date;
  evidence?: string;
  evidenceUrl?: string;
  evidenceByAuthor: boolean;
  skillCount?: number;
}

const DAY = 86_400_000;
/** Por quantos dias a skill leva o selo "Nova". */
const NEW_DAYS = 3;
/** Medição mais velha que isso não diz nada sobre esta semana. */
const FRESH_DAYS = 8;

const text = (v: string | null | undefined) => v?.trim() || undefined;
const texts = (v: string[] | null | undefined) => (v ?? []).map((t) => t.trim()).filter(Boolean);
const day = (v: string | null | undefined) => (v && !Number.isNaN(Date.parse(v)) ? new Date(v) : undefined);

/** Muito repositório se chama só "skills": aí o nome do dono é que identifica. */
function displayName(row: SkillRow): string {
  const owner = row.full_name.split("/")[0]!;
  return /^(agent|claude|awesome)?[-_ ]?skills?$/i.test(row.name) ? `Skills de ${owner}` : row.name;
}

const repoKey = (url: string | undefined) => url?.toLowerCase().replace(/(\.git)?\/*$/, "");

/** Junta a tabela de skills com os posts de skill, sem repetir repositório. Em alta primeiro. */
export function skillCatalog(rows: SkillRow[], posts: BlogPost[], now = new Date()): CatalogSkill[] {
  const age = (date: Date) => (now.getTime() - date.getTime()) / DAY;
  const fromPosts = posts.filter((p) => p.skill).map((post): CatalogSkill => ({
    ...post.skill!,
    ...(post.skill!.starsAt && age(post.skill!.starsAt) > FRESH_DAYS ? { trend: undefined, starsWeek: 0 } : {}),
    summary: post.summary,
    date: post.date,
    isNew: age(post.date) <= NEW_DAYS,
    post,
    whenToUse: [],
    cautions: [],
    worksWith: [],
    evidenceByAuthor: false,
  }));
  const fromTable = rows
    // Barrada na varredura não aparece, mesmo que já estivesse na tabela
    .filter((r) => !r.removed_at && !isDenied(r) && webUrl.safeParse(r.repo_url).success)
    .map((r): CatalogSkill => {
      const starsAt = new Date(r.stars_checked_at);
      const date = new Date(r.first_seen_at ?? r.repo_created_at);
      const week = age(starsAt) <= FRESH_DAYS ? (r.stars_growth_7d ?? 0) : 0;
      return {
      name: displayName(r),
      summary: r.summary || r.description,
      purpose: r.purpose ?? undefined,
      repoUrl: r.repo_url,
      trend: week > 0 ? `+${week.toLocaleString("pt-BR")} estrelas em 7 dias` : undefined,
      stars: r.stars,
      starsAt,
      starsWeek: week,
      install: r.install_command ?? undefined,
      date,
      isNew: age(date) <= NEW_DAYS,
      area: r.area ? toArea(r.area) : undefined,
      post: fromPosts.find((p) => repoKey(p.repoUrl) === repoKey(r.repo_url))?.post,
      slug: slugify(r.full_name.replace("/", "-"), 100),
      whenToUse: texts(r.when_to_use),
      example: text(r.example),
      cautions: texts(r.cautions),
      worksWith: texts(r.works_with),
      author: text(r.author),
      license: text(r.license),
      installs: r.installs ?? undefined,
      installsSource: text(r.installs_source),
      installsUrl: webUrl.safeParse(r.installs_url).data,
      installsAt: day(r.installs_at),
      repoUpdatedAt: day(r.repo_updated_at),
      evidence: text(r.evidence),
      evidenceUrl: webUrl.safeParse(r.evidence_url).data,
      evidenceByAuthor: r.evidence_by_author ?? false,
      skillCount: r.skill_count ?? undefined,
      };
    });
  const inTable = new Set(fromTable.map((s) => repoKey(s.repoUrl)));
  const all = [...fromTable, ...fromPosts.filter((p) => !inTable.has(repoKey(p.repoUrl)))];
  // Logo depois de uma carga grande quase tudo é novo: o selo não diria nada
  if (all.filter((s) => s.isNew).length > all.length / 2) for (const s of all) s.isNew = false;
  return all.sort((a, b) => b.starsWeek - a.starsWeek || (b.stars ?? 0) - (a.stars ?? 0) || b.date.getTime() - a.date.getTime());
}
