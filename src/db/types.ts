import type { Category, Country } from "../config/sources";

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
  /** Tema do menu do blog (src/config/themes.ts). */
  theme?: string | null;
  /** Só em post de skill: link do repositório e por que está em alta. */
  repo_url?: string | null;
  trend_reason?: string | null;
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

/** Skill do catálogo, atualizada a cada rodada do bot. */
export interface SkillRow {
  /** "dono/repo" */
  full_name: string;
  name: string;
  summary: string;
  purpose?: string | null;
  repo_url: string;
  stars: number;
  stars_checked_at: string;
  stars_growth_7d?: number | null;
  /** Só quando o README do repositório traz. */
  install_command?: string | null;
  first_seen_at: string;
}

/** Interface única de acesso a dados: Supabase em produção, arquivo local em dev. */
export interface Repo {
  /** Títulos e URLs recentes para deduplicação. */
  recentArticles(sinceIso: string): Promise<Pick<Article, "url" | "title" | "source_name">[]>;
  insertArticles(articles: Article[]): Promise<number>;
  newArticles(sinceIso: string): Promise<Article[]>;
  updateArticle(id: string, patch: Partial<Article>): Promise<void>;
  insertPost(post: Post): Promise<string>;
  updatePost(id: string, patch: Partial<Post>): Promise<void>;
  getPost(id: string): Promise<PostWithArticle | undefined>;
  /** Posts aprovados, do mais novo pro mais antigo (alimenta o blog). */
  approvedPosts(): Promise<PostWithArticle[]>;
  skills(): Promise<SkillRow[]>;
  getSetting(key: string): Promise<string | undefined>;
  setSetting(key: string, value: string): Promise<void>;
  /** Posts criados desde a data, com o país da notícia (para a regra "1 BR por dia"). */
  postsSince(sinceIso: string): Promise<{ status: PostStatus; source_country: Country; title: string }[]>;
}
