import type { Category, Country } from "../config/sources";
import type { Theme } from "../config/themes";

export type ArticleStatus = "new" | "selected" | "discarded";
export type PostStatus = "draft" | "pending_approval" | "approved" | "rejected" | "published" | "failed";

export interface Article {
  id?: string;
  url: string;
  title: string;
  summary: string;
  source_name: string;
  source_country: Country;
  category: Category;
  published_at: string;
  collected_at?: string;
  score?: number | null;
  status: ArticleStatus;
  /** Tema dado pela curadoria (null = fora dos temas do perfil). */
  theme?: Theme | null;
  /** Só skills: por que está em alta, ex: "+1.200 estrelas em 9 dias". */
  trend_reason?: string | null;
}

export interface Post {
  id?: string;
  article_id: string;
  headline: string;
  slides: unknown;
  caption: string;
  image_urls: string[];
  status: PostStatus;
  ig_media_id?: string | null;
  created_at?: string;
  published_at?: string | null;
  error?: string | null;
  telegram_message_id?: number | null;
  theme?: Theme | null;
  /** Só skills: link https do repositório. */
  repo_url?: string | null;
  trend_reason?: string | null;
  /** Quando foi ao site sozinho (passou nas checagens). Não é aprovação pro Instagram. */
  site_published_at?: string | null;
  /** Resultado da leitura da fonte e da checagem de fatos. */
  check_report?: unknown;
}

/** Post com os dados da notícia de origem. */
export type PostWithArticle = Post & { article: Pick<Article, "category" | "source_name" | "url" | "title"> };

/**
 * true se o post passou pela aprovação. Um post aprovado que falhou no Instagram vira "failed", mas continua
 * valendo pro blog: só quem chegou a ir pra aprovação tem telegram_message_id.
 */
export function wasApproved(post: Pick<Post, "status" | "telegram_message_id">): boolean {
  if (post.status === "approved" || post.status === "published") return true;
  return post.status === "failed" && post.telegram_message_id != null;
}

/** true se a notícia aparece no site: aprovada por uma pessoa ou publicada sozinha depois da checagem. */
export function onSite(post: Pick<Post, "status" | "telegram_message_id" | "site_published_at">): boolean {
  return post.status !== "rejected" && (Boolean(post.site_published_at) || wasApproved(post));
}

/** true se a notícia passou na checagem e só não foi ao site pelo limite do dia. Barrada tem `error`; incompleta não tem imagem. */
export function isHeld(post: Pick<Post, "status" | "site_published_at" | "error" | "image_urls" | "check_report" | "theme">): boolean {
  return post.status === "draft" && !post.site_published_at && !post.error && Boolean(post.check_report) && post.image_urls.length > 0 && post.theme !== "skills";
}

/** Uma skill do catálogo (tabela skills, aba Skills do site). */
export interface SkillRow {
  full_name: string;
  name: string;
  summary?: string | null;
  purpose?: string | null;
  description: string;
  repo_url: string;
  stars: number;
  stars_checked_at: string;
  stars_growth_7d?: number | null;
  star_history: { at: string; stars: number }[];
  install_command?: string | null;
  /** Área do filtro do site (src/config/areas.ts). */
  area?: string | null;
  /** Preenchido quando o repositório sai do ar: o site esconde, a linha fica. */
  removed_at?: string | null;
  /** Último post (diário ou carrossel) em que a skill apareceu. */
  last_posted_at?: string | null;
  /** Página da skill no site (textos próprios, em português). */
  when_to_use?: string[] | null;
  example?: string | null;
  cautions?: string[] | null;
  author?: string | null;
  works_with?: string[] | null;
  /** Instalações só de fonte pública que mede isso, com nome, link e data. */
  installs?: number | null;
  installs_source?: string | null;
  installs_url?: string | null;
  installs_at?: string | null;
  repo_updated_at?: string | null;
  /** Efetividade só com medida e fonte; evidence_by_author = quem mediu foi o autor. */
  evidence?: string | null;
  evidence_url?: string | null;
  evidence_by_author?: boolean | null;
  skill_count?: number | null;
  /** SPDX da licença (ex: "MIT"). Só entra skill com licença declarada. */
  license?: string | null;
  repo_created_at: string;
  first_seen_at?: string;
  updated_at?: string;
}

/** Interface única de acesso a dados: Supabase em produção, arquivo local em dev. */
export interface Repo {
  /** Títulos e URLs recentes para deduplicação. */
  recentArticles(sinceIso: string): Promise<Pick<Article, "url" | "title" | "source_name">[]>;
  insertArticles(articles: Article[]): Promise<number>;
  newArticles(sinceIso: string): Promise<Article[]>;
  updateArticle(id: string, patch: Partial<Article>): Promise<void>;
  insertPost(post: Post): Promise<string>;
  /** Quantas notícias foram ao site desde a data (limite por dia). Skill não conta: tem limite próprio na curadoria. */
  sitePublishedSince(sinceIso: string): Promise<number>;
  /** Notícias que passaram na checagem mas ficaram de fora pelo limite do dia, da mais antiga pra mais nova. */
  heldPosts(sinceIso: string): Promise<PostWithArticle[]>;
  /** Notícias com tema do perfil coletadas desde a data, melhores notas primeiro (teste de qualidade). */
  themedArticles(sinceIso: string, limit: number): Promise<Article[]>;
  updatePost(id: string, patch: Partial<Post>): Promise<void>;
  getPost(id: string): Promise<PostWithArticle | undefined>;
  /** Posts aprovados, do mais novo pro mais antigo (alimenta o blog). */
  approvedPosts(): Promise<PostWithArticle[]>;
  getSetting(key: string): Promise<string | undefined>;
  setSetting(key: string, value: string): Promise<void>;
  /** Posts criados desde a data, com o país da notícia (para a regra "1 BR por dia"). */
  postsSince(sinceIso: string): Promise<{ status: PostStatus; source_country: Country; title: string; theme: Theme | null }[]>;
  getSkills(fullNames: string[]): Promise<SkillRow[]>;
  /** Catálogo inteiro (aba Skills do site), das mais estreladas pra menos. */
  skills(): Promise<SkillRow[]>;
  /** Skills ativas com leitura de estrelas mais antiga, pra atualizar. */
  staleSkills(limit: number): Promise<SkillRow[]>;
  /** Atualiza só os campos dados (não mexe em first_seen_at). */
  updateSkill(fullName: string, patch: Partial<SkillRow>): Promise<void>;
  upsertSkills(skills: SkillRow[]): Promise<void>;
}
