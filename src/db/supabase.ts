import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { isHeld, onSite, type Article, type Post, type PostWithArticle, type Repo, type SkillRow } from "./types";
import { THEME_SLUGS } from "../config/themes";

export type { SupabaseClient };

function check<T>(res: { data: T; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`Supabase (${what}): ${res.error.message}`);
  return res.data;
}

export class SupabaseRepo implements Repo {
  readonly db: SupabaseClient;

  constructor(url: string, serviceKey: string) {
    this.db = createClient(url, serviceKey, { auth: { persistSession: false } });
  }

  async recentArticles(sinceIso: string) {
    return check(
      await this.db.from("articles").select("url,title,source_name").gte("collected_at", sinceIso),
      "recentArticles",
    ) ?? [];
  }

  async insertArticles(articles: Article[]) {
    if (articles.length === 0) return 0;
    const data = check(
      await this.db
        .from("articles")
        .upsert(articles, { onConflict: "url", ignoreDuplicates: true })
        .select("id"),
      "insertArticles",
    );
    return data?.length ?? 0;
  }

  async newArticles(sinceIso: string) {
    return check(
      await this.db.from("articles").select("*").eq("status", "new").gte("published_at", sinceIso),
      "newArticles",
    ) as Article[];
  }

  async updateArticle(id: string, patch: Partial<Article>) {
    check(await this.db.from("articles").update(patch).eq("id", id), "updateArticle");
  }

  async insertPost(post: Post) {
    const data = check(await this.db.from("posts").insert(post).select("id").single(), "insertPost");
    return (data as { id: string }).id;
  }

  async updatePost(id: string, patch: Partial<Post>) {
    check(await this.db.from("posts").update(patch).eq("id", id), "updatePost");
  }

  async getPost(id: string) {
    const data = check(
      await this.db.from("posts").select("*, article:articles(category, source_name, url, title)").eq("id", id).maybeSingle(),
      "getPost",
    );
    return (data ?? undefined) as Awaited<ReturnType<Repo["getPost"]>>;
  }

  async approvedPosts() {
    // A Data API devolve no máximo 1000 linhas por vez
    const page = 1000;
    const all: PostWithArticle[] = [];
    for (let from = 0; ; from += page) {
      const rows = (check(
        await this.db
          .from("posts")
          .select("*, article:articles(category, source_name, url, title)")
          .or("status.in.(approved,published,failed),site_published_at.not.is.null")
          .order("created_at", { ascending: false })
          .order("id")
          .range(from, from + page - 1),
        "approvedPosts",
      ) ?? []) as PostWithArticle[];
      all.push(...rows.filter(onSite));
      if (rows.length < page) return all;
    }
  }

  async getSetting(key: string) {
    const data = check(await this.db.from("settings").select("value").eq("key", key).maybeSingle(), "getSetting");
    return (data as { value: string } | null)?.value;
  }

  async setSetting(key: string, value: string) {
    check(
      await this.db.from("settings").upsert({ key, value, updated_at: new Date().toISOString() }),
      "setSetting",
    );
  }

  async themedArticles(sinceIso: string, limit: number) {
    return (check(
      await this.db
        .from("articles")
        .select("*")
        .gte("collected_at", sinceIso)
        .in("theme", THEME_SLUGS)
        .neq("status", "discarded")
        .order("score", { ascending: false, nullsFirst: false })
        .limit(limit),
      "themedArticles",
    ) ?? []) as Article[];
  }

  async sitePublishedSince(sinceIso: string) {
    const { count, error } = await this.db
      .from("posts")
      .select("id", { count: "exact", head: true })
      .gte("site_published_at", sinceIso)
      .or("theme.is.null,theme.neq.skills");
    if (error) throw new Error(`sitePublishedSince: ${error.message}`);
    return count ?? 0;
  }

  async heldPosts(sinceIso: string) {
    const rows = (check(
      await this.db
        .from("posts")
        .select("*, article:articles(category, source_name, url, title)")
        .eq("status", "draft")
        .is("site_published_at", null)
        .gte("created_at", sinceIso)
        .order("created_at"),
      "heldPosts",
    ) ?? []) as PostWithArticle[];
    return rows.filter(isHeld);
  }

  async postsSince(sinceIso: string) {
    const data = check(
      await this.db
        .from("posts")
        .select("status, headline, theme, articles(source_country, title)")
        .gte("created_at", sinceIso),
      "postsSince",
    ) as unknown as {
      status: Post["status"];
      headline: string;
      theme: Post["theme"];
      articles: { source_country: Article["source_country"]; title: string } | null;
    }[];
    return data.map((p) => ({
      status: p.status,
      source_country: p.articles?.source_country ?? "INT",
      title: p.articles?.title ?? p.headline,
      theme: p.theme ?? null,
    }));
  }

  async getSkills(fullNames: string[]) {
    if (fullNames.length === 0) return [];
    return (check(await this.db.from("skills").select("*").in("full_name", fullNames), "getSkills") ?? []) as SkillRow[];
  }

  async skills() {
    // A Data API corta em 1000 linhas: pagina
    const all: SkillRow[] = [];
    for (let from = 0; ; from += 1000) {
      const page = (check(
        await this.db.from("skills").select("*").order("stars", { ascending: false }).range(from, from + 999),
        "skills",
      ) ?? []) as SkillRow[];
      all.push(...page);
      if (page.length < 1000) return all;
    }
  }

  async staleSkills(limit: number) {
    return (check(
      await this.db.from("skills").select("*").is("removed_at", null).order("stars_checked_at", { ascending: true }).limit(limit),
      "staleSkills",
    ) ?? []) as SkillRow[];
  }

  async updateSkill(fullName: string, patch: Partial<SkillRow>) {
    check(await this.db.from("skills").update({ ...patch, updated_at: new Date().toISOString() }).eq("full_name", fullName), "updateSkill");
  }

  async upsertSkills(skills: SkillRow[]) {
    if (skills.length === 0) return;
    const rows = skills.map((s) => ({ ...s, updated_at: new Date().toISOString() }));
    check(await this.db.from("skills").upsert(rows, { onConflict: "full_name" }), "upsertSkills");
  }
}
