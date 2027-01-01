import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildSite } from "../src/blog/build";
import { mostCovered, photoUrl, pickLead, relatedPosts, skillCatalog, slugify, summaryFromCaption, toBlogPost } from "../src/blog/content";
import { aboutPage, archivePage, feedXml, homePage, markedHeadline, postPage, postPath, skillsPage, type Site } from "../src/blog/html";
import { GUIDES, guidePath } from "../src/blog/guides";
import { resolveTheme } from "../src/blog/theme";
import { onSite, wasApproved, type PostWithArticle, type SkillRow } from "../src/db";
import { buildCaption } from "../src/write/caption";

const rows = JSON.parse(readFileSync("tests/fixtures/blog-posts.json", "utf8")) as PostWithArticle[];
const site: Site = { url: "https://cruznews.com.br", name: "cruznews", handle: "@cruznews.ai" };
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
    // Publicada sozinha entra no site sem valer como aprovação; rejeitada sai
    const auto = { site_published_at: "2026-12-22T12:00:00Z" };
    expect(onSite({ status: "draft", ...auto })).toBe(true);
    expect(wasApproved({ status: "draft" })).toBe(false);
    expect(onSite({ status: "rejected", ...auto })).toBe(false);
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

  it("marca só um trecho da manchete", () => {
    const html = markedHeadline({ ...posts[0]!, highlightWords: ["tela inicial", "celular"] });
    expect(html).toContain("<mark>tela inicial</mark>");
    expect(html.match(/<mark/g)).toHaveLength(1);
  });

  it("ordena os destaques por número de sites e desempata pela data", () => {
    const at = (h: number, sourceCount?: number) => ({ ...posts[0]!, date: new Date(Date.UTC(2026, 11, 22) - h * 3600_000), sourceCount });
    const list = [at(0), at(20, 3), at(10, 3), at(30, 5)];
    expect(mostCovered(list, 3)).toEqual([list[3], list[2], list[1]]);
  });

  it("usa o tema do banco e só deduz pelo texto quando falta", () => {
    expect(resolveTheme("skills", "Claude Code ganha atalhos")).toBe("skills");
    expect(resolveTheme(null, "Claude Code ganha atalhos")).toBe("codigo");
    expect(resolveTheme("claude-code", "")).toBe("codigo");
    expect(resolveTheme(null, "Google lança Gemini novo")).toBe("gemini");
    expect(resolveTheme(null, "Anthropic lança modelo")).toBe("claude");
    expect(resolveTheme("inventado", "OpenAI atualiza o GPT-5")).toBe("chatgpt");
    expect(resolveTheme("toString", "Robô dobra roupa")).toBe("outras");
  });

  it("mostra repositório e motivo na skill, sem número de sites", () => {
    const skill = posts.find((p) => p.theme === "skills")!;
    const html = postPage(site, skill, []);
    expect(html).toContain("Abrir o repositório");
    expect(html).toContain("estrelas em 7 dias");
    expect(html).not.toContain("Ler a matéria completa");
    expect(html).not.toMatch(/Saiu em \d/);
    expect(toBlogPost(row({ theme: "skills", repo_url: "javascript:alert(1)" }))!.skill!.repoUrl).toBeUndefined();
  });

  it("separa skills das notícias e põe as em alta primeiro", () => {
    const out = mkdtempSync(join(tmpdir(), "blog-"));
    buildSite(site, posts, out);
    const skill = posts.find((p) => p.skill)!;
    expect(postPath(skill)).toMatch(/^\/skills\//);
    expect(readFileSync(join(out, "noticias/index.html"), "utf8")).not.toContain(skill.slug);
    expect(readFileSync(join(out, "skills/index.html"), "utf8")).toContain(skill.slug);
    const row: SkillRow = {
      full_name: "dono/nova", description: "Does it.", star_history: [], repo_created_at: "2026-12-19T00:00:00Z", name: "Nova", summary: "Faz algo.", repo_url: "https://github.com/dono/nova",
      stars: 9000, stars_checked_at: "2026-12-22T00:00:00Z", stars_growth_7d: 99999, first_seen_at: "2026-12-20T00:00:00Z",
    };
    const same = { ...row, name: "Repetida", repo_url: `${skill.skill!.repoUrl}/`, stars_growth_7d: null };
    const catalog = skillCatalog([same, row, { ...row, repo_url: "javascript:alert(1)" }], posts, new Date("2026-12-22T12:00:00Z"));
    expect(catalog[0]!.name).toBe("Nova");
    expect(catalog).toHaveLength(posts.filter((p) => p.skill).length + 1);
    expect(catalog.find((s) => s.name === "Repetida")!.post).toBe(skill);
  });

  it("marca as novas, ignora medição velha, trata área desconhecida e esconde a que saiu do ar", () => {
    const now = new Date("2026-12-22T12:00:00Z");
    const base: SkillRow = {
      full_name: "d/a", name: "A", summary: "Faz algo.", description: "", star_history: [], repo_url: "https://github.com/d/a",
      stars: 500, stars_checked_at: "2026-12-22T00:00:00Z", stars_growth_7d: 50,
      repo_created_at: "2026-11-01T00:00:00Z", first_seen_at: "2026-12-21T00:00:00Z",
    };
    const old = { ...base, name: "B", repo_url: "https://github.com/d/b", area: "design", stars_checked_at: "2026-12-01T00:00:00Z", first_seen_at: "2026-11-02T00:00:00Z" };
    const gone = { ...base, name: "C", repo_url: "https://github.com/d/c", removed_at: "2026-12-20T00:00:00Z" };
    const [a, b, c] = skillCatalog([old, gone, { ...base, area: "culinaria" }], [], now);
    expect(skillCatalog([{ ...base, full_name: "doorlessai/explainer-video" }], [], now)).toEqual([]);
    // Tudo novo: o selo some. Nome genérico ganha o dono
    expect(skillCatalog([{ ...base, name: "skills", full_name: "fulano/skills" }], [], now)[0]).toMatchObject({ name: "Skills de fulano", isNew: false });
    expect(a).toMatchObject({ name: "A", isNew: true, area: "outros", trend: "+50 estrelas em 7 dias" });
    expect(b).toMatchObject({ name: "B", isNew: false, area: "design", starsWeek: 0, trend: undefined });
    expect(c).toBeUndefined();
  });

  it("só põe no menu área que tem skill", () => {
    const out = mkdtempSync(join(tmpdir(), "blog-"));
    const skillRows = JSON.parse(readFileSync("tests/fixtures/blog-skills.json", "utf8")) as SkillRow[];
    buildSite(site, [], out, skillRows.filter((r) => r.area === "design"));
    const html = readFileSync(join(out, "skills/index.html"), "utf8");
    expect(html).toContain('data-topic="design"');
    expect(html).not.toContain('data-topic="marketing"');
  });

  it("esconde da skill o que o bot não achou", () => {
    const skill = toBlogPost(row({ theme: "skills", trend_reason: null }, { skill: { stars: "muitas", install: "" } }))!;
    const html = skillsPage(site, skillCatalog([], [skill]));
    expect(html).toContain(skill.headline);
    expect(html).not.toMatch(/\d estrelas/);
    expect(html).not.toContain("data-copy");
  });

  it("indica primeiro notícias do mesmo tema e mantém a contagem real de fontes", () => {
    const related = relatedPosts(posts[0]!, posts);
    expect(related[0]!.theme).toBe(posts[0]!.theme);
    expect(related).not.toContain(posts[0]);
    expect(postPage(site, posts[0]!, related)).toContain("Saiu em 5 sites");
  });

  it("separa os dados da notícia no texto, sem grudar site e data", () => {
    const text = postPage(site, posts[0]!, []).replace(/<[^>]+>/g, "");
    expect(text).toMatch(/2026 · Fonte: Portal Exemplo · Saiu em 5 sites/);
  });

  it("a página Sobre avisa que a publicação é automática", () => {
    const html = aboutPage(site);
    expect(html).toContain("Nenhuma pessoa revisa antes");
    expect(html).not.toContain("Uma pessoa confere");
  });

  it("só mostra Como se proteger em cyber; fora dela o texto vira contexto", () => {
    const slides = [{ type: "context", text: "Um." }, { type: "protect", text: "Dois." }];
    expect(toBlogPost(row({}, { category: "cyber", slides }))).toMatchObject({ context: ["Um."], protect: ["Dois."] });
    expect(toBlogPost(row({}, { category: "ia", slides }))).toMatchObject({ context: ["Um.", "Dois."], protect: [] });
  });

  it("credita a imagem de divulgação à empresa do anúncio", () => {
    const photo = { url: "https://storage.googleapis.com/gweb-uniblog-publish-prod/a.png", credit: "Imagem: divulgação/Anthropic" };
    const credit = (url: string) => toBlogPost(row({}, { photo, source: { name: "X", url } }))!.photo!.credit;
    expect(credit("https://blog.google/a")).toBe("Imagem: divulgação/Google");
    expect(credit("https://www.anthropic.com/news/a")).toBe("Imagem: divulgação/Anthropic");
  });

  it("monta a matéria com resumo rápido, seções, prática e todas as fontes", () => {
    const article = {
      quick: ["Ponto um."], sections: [{ title: "O que <mudou>", paragraphs: ["Texto."] }], practical: ["Faça isso."],
      sources: [{ name: "Outro site", url: "https://outro.com/a" }, { name: "Ruim", url: "https://ok.com/b" }],
    };
    const html = postPage(site, toBlogPost(row({ theme: "claude" }, { article }))!, []);
    for (const piece of ["Resumo rápido", "O que &lt;mudou&gt;", "O que muda na prática", "https://outro.com/a", ">Fontes<"]) expect(html).toContain(piece);
    expect(html).not.toContain("Por que isso importa");
    // Matéria quebrada não derruba o post: volta pros slides
    expect(toBlogPost(row({ theme: "claude" }, { article: { sections: "x" } }))!.sections).toEqual([]);
  });

  it("cria uma página por skill e o guia de instalação", () => {
    const out = mkdtempSync(join(tmpdir(), "blog-"));
    const base: SkillRow = {
      full_name: "Dono/Minha_Skill", name: "Minha", summary: "Faz algo.", description: "", star_history: [], repo_url: "https://github.com/Dono/Minha_Skill",
      stars: 500, stars_checked_at: "2026-12-22T00:00:00Z", repo_created_at: "2026-11-01T00:00:00Z",
      when_to_use: ["Quando <precisar>."], evidence: "Passou em 9 de 10 testes.", evidence_by_author: true, evidence_url: "javascript:alert(1)",
    };
    buildSite(site, [], out, [base]);
    const html = readFileSync(join(out, "skills/dono-minha-skill/index.html"), "utf8");
    expect(html).toContain("Quando &lt;precisar&gt;.");
    expect(html).toContain("Segundo o próprio autor");
    expect(html).not.toContain("javascript:alert");
    expect(html).not.toContain("Instalações");
    expect(html).toContain("/skills/como-instalar/");
    expect(readFileSync(join(out, "skills/como-instalar/index.html"), "utf8")).toContain("22 de dezembro de 2026");
    expect(readFileSync(join(out, "sitemap.xml"), "utf8")).toContain("/skills/dono-minha-skill/");
  });

  it("cria os guias fixos com fonte, data e links internos que existem", () => {
    const out = mkdtempSync(join(tmpdir(), "blog-"));
    buildSite({ ...site, url: "https://user.github.io/repo" }, [], out);
    const list = readFileSync(join(out, "guias/index.html"), "utf8");
    for (const g of GUIDES) {
      const html = readFileSync(join(out, guidePath(g), "index.html"), "utf8");
      expect(list).toContain(`/repo${guidePath(g)}`);
      expect(html).toContain(`<mark>${g.mark}</mark>`);
      expect(html).toContain("Passos conferidos em");
      for (const [, url] of html.matchAll(/href="\/repo(\/guias\/[^"]*)"/g)) expect(existsSync(join(out, url!, "index.html"))).toBe(true);
      expect(html).not.toContain('href="/guias');
    }
  });

  it("lista todas as notícias com os dados da busca", () => {
    const html = archivePage({ ...site, themes: ["claude", "codigo"] }, posts);
    expect(html).toContain('data-sources="5"');
    expect(html.match(/ data-item /g)).toHaveLength(posts.length);
    expect(html).toContain('data-topic="codigo"');
    // Tema sem notícia não vira opção
    expect(html).not.toContain('value="outras"');
  });
});

describe("páginas", () => {
  it("cita a fonte com link e escapa HTML", () => {
    const post = toBlogPost(row({}, { headline: "Falha </script><b>x</b>", highlight_words: [] }))!;
    const html = postPage(site, post, []);
    expect(html).toContain('href="https://example.com/noticia"');
    expect(html).toContain("Fonte: ");
    expect(html).not.toContain("<b>x</b>");
    // só os três scripts da própria página: tema, app.js e o JSON-LD
    expect(html.match(/<\/script>/g)).toHaveLength(3);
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
