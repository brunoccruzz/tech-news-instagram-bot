import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
import { isHeld, onSite, type Article, type Post, type PostWithArticle, type Repo, type SkillRow } from "./types";

interface Data {
  articles: Article[];
  posts: Post[];
  settings?: Record<string, string>;
  skills?: SkillRow[];
}

/** Banco em arquivo JSON, para rodar a Fase 1 sem Supabase. */
export class LocalRepo implements Repo {
  constructor(private readonly file = "data/db.json") {}

  private load(): Data {
    if (!existsSync(this.file)) return { articles: [], posts: [] };
    return JSON.parse(readFileSync(this.file, "utf8")) as Data;
  }

  private save(data: Data): void {
    mkdirSync(dirname(this.file), { recursive: true });
    writeFileSync(this.file, JSON.stringify(data, null, 2));
  }

  async recentArticles(sinceIso: string) {
    return this.load()
      .articles.filter((a) => (a.collected_at ?? "") >= sinceIso)
      .map(({ url, title, source_name }) => ({ url, title, source_name }));
  }

  async insertArticles(articles: Article[]) {
    const data = this.load();
    const known = new Set(data.articles.map((a) => a.url));
    const now = new Date().toISOString();
    const fresh = articles.filter((a) => !known.has(a.url));
    data.articles.push(...fresh.map((a) => ({ ...a, id: randomUUID(), collected_at: now })));
    this.save(data);
    return fresh.length;
  }

  async newArticles(sinceIso: string) {
    return this.load().articles.filter((a) => a.status === "new" && a.published_at >= sinceIso);
  }

  async updateArticle(id: string, patch: Partial<Article>) {
    const data = this.load();
    const a = data.articles.find((x) => x.id === id);
    if (a) Object.assign(a, patch);
    this.save(data);
  }

  async insertPost(post: Post) {
    const data = this.load();
    const id = randomUUID();
    data.posts.push({ ...post, id, created_at: new Date().toISOString() });
    this.save(data);
    return id;
  }

  async updatePost(id: string, patch: Partial<Post>) {
    const data = this.load();
    const p = data.posts.find((x) => x.id === id);
    if (p) Object.assign(p, patch);
    this.save(data);
  }

  async getPost(id: string) {
    const data = this.load();
    const post = data.posts.find((p) => p.id === id);
    const a = post && data.articles.find((x) => x.id === post.article_id);
    if (!post || !a) return undefined;
    return { ...post, article: { category: a.category, source_name: a.source_name, url: a.url, title: a.title } };
  }

  async approvedPosts() {
    const { posts } = this.load();
    const full = await Promise.all(posts.filter((p) => p.id && onSite(p)).map((p) => this.getPost(p.id!)));
    return full
      .filter((p): p is PostWithArticle => p !== undefined)
      .sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
  }

  async getSetting(key: string) {
    return this.load().settings?.[key];
  }

  async setSetting(key: string, value: string) {
    const data = this.load();
    data.settings = { ...data.settings, [key]: value };
    this.save(data);
  }

  async themedArticles(sinceIso: string, limit: number) {
    return this.load()
      .articles.filter((a) => (a.collected_at ?? "") >= sinceIso && a.theme && a.status !== "discarded")
      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
      .slice(0, limit);
  }

  async sitePublishedSince(sinceIso: string) {
    return this.load().posts.filter((p) => (p.site_published_at ?? "") >= sinceIso && p.theme !== "skills").length;
  }

  async heldPosts(sinceIso: string) {
    const posts = this.load().posts.filter((p) => p.id && (p.created_at ?? "") >= sinceIso && isHeld(p));
    const full = await Promise.all(posts.map((p) => this.getPost(p.id!)));
    return full.filter((p): p is PostWithArticle => p !== undefined).sort((a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? ""));
  }

  async postsSince(sinceIso: string) {
    const data = this.load();
    return data.posts
      .filter((p) => (p.created_at ?? "") >= sinceIso)
      .map((p) => ({
        status: p.status,
        source_country: data.articles.find((a) => a.id === p.article_id)?.source_country ?? "INT",
        title: data.articles.find((a) => a.id === p.article_id)?.title ?? p.headline,
        theme: p.theme ?? null,
      }));
  }

  async getSkills(fullNames: string[]) {
    return (this.load().skills ?? []).filter((s) => fullNames.includes(s.full_name));
  }

  async skills() {
    return [...(this.load().skills ?? [])].sort((a, b) => b.stars - a.stars);
  }

  async staleSkills(limit: number) {
    return (this.load().skills ?? [])
      .filter((s) => !s.removed_at)
      .sort((a, b) => a.stars_checked_at.localeCompare(b.stars_checked_at))
      .slice(0, limit);
  }

  async updateSkill(fullName: string, patch: Partial<SkillRow>) {
    const data = this.load();
    data.skills = (data.skills ?? []).map((s) => (s.full_name === fullName ? { ...s, ...patch, updated_at: new Date().toISOString() } : s));
    this.save(data);
  }

  async upsertSkills(skills: SkillRow[]) {
    const data = this.load();
    const map = new Map((data.skills ?? []).map((s) => [s.full_name, s]));
    for (const s of skills) {
      const old = map.get(s.full_name);
      map.set(s.full_name, { ...old, ...s, first_seen_at: old?.first_seen_at ?? new Date().toISOString(), updated_at: new Date().toISOString() });
    }
    data.skills = [...map.values()];
    this.save(data);
  }
}
