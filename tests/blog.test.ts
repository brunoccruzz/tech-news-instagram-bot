import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildSite } from "../src/blog/build";
import { photoUrl, pickLead, relatedPosts, slugify, summaryFromCaption, toBlogPost } from "../src/blog/content";
import { archivePage, feedXml, homePage, markedHeadline, postPage, postPath, type Site } from "../src/blog/html";
import { findTopics, popularTopics } from "../src/blog/topics";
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

describe("destaque e temas", () => {
  const posts = rows.map((r) => toBlogPost(r)!);

  it("põe na capa a notícia recente que saiu em mais sites", () => {
    const at = (h: number, sourceCount?: number) => ({ ...posts[0]!, date: new Date(Date.UTC(2026, 11, 22) - h * 3600_000), sourceCount });
    const list = [at(0), at(10, 4), at(20, 2), at(72, 9)];
    expect(pickLead(list)).toBe(list[1]);
    expect(pickLead([])).toBeUndefined();
  });

  it("alterna as cores do marca-texto", () => {
    expect(markedHeadline(posts[0]!)).toContain("<mark>direto no celular</mark>");
    expect(markedHeadline(posts[0]!)).toContain('<mark class="pink">dispensa internet</mark>');
  });

  it("acha temas sem confundir palavras parecidas", () => {
    expect(findTopics("Gemini chega ao Brasil")).toEqual(["Google", "Brasil"]);
    expect(findTopics("A meta da equipe é outra")).toEqual([]);
    expect(findTopics("Robô ajuda professora")).toEqual(["Robôs", "Educação"]);
    expect(popularTopics([{ topics: ["A", "B"] }, { topics: ["B"] }])).toEqual(["B"]);
  });

  it("indica primeiro notícias do mesmo tema e mantém a contagem real de fontes", () => {
    const related = relatedPosts(posts[0]!, posts);
    expect(related[0]!.topics).toContain("Celular");
    expect(related).not.toContain(posts[0]);
    expect(postPage(site, posts[0]!, related)).toContain("4 fontes deram");
  });

  it("lista todas as notícias com os dados da busca", () => {
    const html = archivePage(site, posts);
    expect(html.match(/data-item=/g)).toHaveLength(posts.length);
    expect(html).toContain('data-topic="Celular"');
  });
});

describe("páginas", () => {
  it("cita a fonte com link e escapa HTML", () => {
    const post = toBlogPost(row({}, { headline: "Falha </script><b>x</b>", highlight_words: [] }))!;
    const html = postPage(site, post, []);
    expect(html).toContain('href="https://example.com/noticia"');
    expect(html).toContain("Fonte: ");
    expect(html).not.toContain("<b>x</b>");
    // só os dois scripts da própria página: app.js e o JSON-LD
    expect(html.match(/<\/script>/g)).toHaveLength(2);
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
