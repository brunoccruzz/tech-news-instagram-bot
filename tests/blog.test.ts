import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildSite } from "../src/blog/build";
import { photoUrl, slugify, summaryFromCaption, toBlogPost } from "../src/blog/content";
import { feedXml, homePage, postPage, postPath, type Site } from "../src/blog/html";
import { wasApproved, type PostWithArticle } from "../src/db";
import { buildCaption } from "../src/write/caption";

const rows = JSON.parse(readFileSync("tests/fixtures/blog-posts.json", "utf8")) as PostWithArticle[];
const site: Site = { url: "https://cruznews.com.br", name: "cruznews.ai", handle: "@cruznews.ai" };
const row = (patch: object = {}, slides: object = {}) =>
  ({ ...rows[0]!, ...patch, slides: { ...(rows[0]!.slides as object), ...slides } }) as PostWithArticle;

describe("quem entra no blog", () => {
  it("só post aprovado, mesmo que o Instagram tenha falhado depois", () => {
    expect(wasApproved({ status: "approved" })).toBe(true);
    expect(wasApproved({ status: "published" })).toBe(true);
    expect(wasApproved({ status: "failed", telegram_message_id: 10 })).toBe(true);
    expect(wasApproved({ status: "failed", telegram_message_id: null })).toBe(false);
    expect(wasApproved({ status: "pending_approval", telegram_message_id: 10 })).toBe(false);
    expect(wasApproved({ status: "rejected", telegram_message_id: 10 })).toBe(false);
  });

  it("deixa de fora outra editoria, dado quebrado e link de fonte inseguro", () => {
    expect(toBlogPost(row())).toBeDefined();
    expect(toBlogPost(row({ article: { ...rows[0]!.article, category: "geral" } }))).toBeUndefined();
    expect(toBlogPost(row({}, { slides: [] }))).toBeUndefined();
    expect(toBlogPost(row({}, { source: { name: "X", url: "javascript:alert(1)" } }))).toBeUndefined();
  });
});

describe("conteúdo", () => {
  it("monta slug sem acento e sem cortar palavra", () => {
    expect(slugify("Lançamento: IA que lê você!")).toBe("lancamento-ia-que-le-voce");
    expect(slugify("palavra ".repeat(20), 20)).toBe("palavra-palavra");
  });

  it("tira gancho, fonte e hashtags da legenda", () => {
    const caption = buildCaption({
      caption: "Gancho.\n\nResumo da notícia.",
      hashtags: ["#ia", "#tech"],
      source: { name: "Tecnoblog", url: "https://tecnoblog.net" },
    });
    expect(summaryFromCaption(caption)).toBe("Resumo da notícia.");
  });

  it("recorta a foto do Unsplash sem repetir parâmetro", () => {
    const url = new URL(photoUrl("https://images.unsplash.com/p?ixid=1&w=1080&w=1080&h=1350&fit=crop", 640, 400));
    expect(url.searchParams.getAll("w")).toEqual(["640"]);
    expect(url.searchParams.get("h")).toBe("400");
    expect(url.searchParams.get("ixid")).toBe("1");
    expect(photoUrl("https://outro.com/a.jpg", 1, 1)).toBe("https://outro.com/a.jpg");
  });
});

describe("páginas", () => {
  it("cita a fonte com link e escapa HTML", () => {
    const post = toBlogPost(row({}, { headline: "Falha </script><b>x</b>", highlight_words: [] }))!;
    const html = postPage(site, post, []);
    expect(html).toContain('href="https://example.com/noticia"');
    expect(html).toContain("Fonte: ");
    expect(html).not.toContain("<b>x</b>");
    expect(html.match(/<\/script>/g)).toHaveLength(1);
  });

  it("respeita subpasta no endereço", () => {
    const post = toBlogPost(rows[0]!)!;
    const html = homePage({ ...site, url: "https://user.github.io/repo" }, [post]);
    expect(html).toContain(`href="/repo${postPath(post)}"`);
    expect(html).toContain('href="/repo/styles.css"');
  });

  it("gera todos os arquivos, inclusive sem nenhum post", () => {
    const posts = rows.map((r) => toBlogPost(r)!);
    const out = mkdtempSync(join(tmpdir(), "blog-"));
    buildSite(site, posts, out);
    for (const p of posts) expect(readFileSync(join(out, postPath(p), "index.html"), "utf8")).toContain("<!doctype html>");
    expect(readFileSync(join(out, "sitemap.xml"), "utf8")).toContain(posts[0]!.slug);
    expect(feedXml(site, posts)).toContain("<rss");
    buildSite(site, [], out);
    expect(readFileSync(join(out, "index.html"), "utf8")).toContain("primeiras notícias");
  });
});
