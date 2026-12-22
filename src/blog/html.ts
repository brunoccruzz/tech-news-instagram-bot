import { BLOG_THEME } from "../config/brand";
import { AREAS, type Area } from "../config/areas";
import { THEMES, type Theme } from "../config/themes";
import { escapeHtml, truncate } from "../lib/text";
import { highlight } from "../render/html";
import { mostCovered, photoUrl, pickLead, type BlogPost, type CatalogSkill, type Skill } from "./content";

export interface Site {
  /** Endereço público, sem barra no fim. */
  url: string;
  name: string;
  handle: string;
  /** Prévia com notícias inventadas: mostra um aviso no topo. */
  demo?: boolean;
  /** O bot publica sem aprovação: a página Sobre deixa de dizer que uma pessoa confere. */
  autoPublish?: boolean;
  /** Áreas que têm skill, na ordem do menu. */
  areas?: Area[];
  /** Data de referência dos selos. Sem ela, vale agora. */
  now?: Date;
}

export const HOME_LIMIT = 16;
/** Quantas notícias a lista mostra antes do botão "Mostrar mais". */
const LIST_PAGE = 24;
const TAGLINE = "Inteligência artificial, resumida em português";
const TZ = "America/Sao_Paulo";

const longDate = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "numeric", month: "long", year: "numeric" });
const shortDate = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "numeric", month: "short" });

/** Caminho dentro do site, respeitando uma subpasta no endereço (ex: usuario.github.io/repo). */
function path(site: Site, p: string): string {
  return `${new URL(site.url).pathname.replace(/\/$/, "")}${p}`;
}

export const postPath = (post: BlogPost) => `/${post.skill ? "skills" : "noticias"}/${post.slug}/`;

function time(date: Date, fmt = longDate): string {
  return `<time datetime="${date.toISOString()}">${fmt.format(date)}</time>`;
}

/** Foto da notícia. Sem foto, entra o símbolo da marca num fundo liso, pra grade não ficar com buraco. */
function media(site: Site, post: BlogPost, width: number, height: number, sizes: string, eager = false): string {
  if (!post.photo) return `<div class="media empty-media"><img src="${path(site, "/favicon.svg")}" width="120" height="120" alt=""></div>`;
  const src = (w: number) => escapeHtml(photoUrl(post.photo!.url, w, Math.round((w * height) / width)));
  const loading = eager ? 'fetchpriority="high"' : 'loading="lazy"';
  return `<div class="media"><img src="${src(width)}" srcset="${src(width / 2)} ${width / 2}w, ${src(width)} ${width}w" sizes="${sizes}" width="${width}" height="${height}" alt="" ${loading}></div>`;
}

/** Manchete com o marca-texto da marca em um só trecho. */
export function markedHeadline(post: BlogPost): string {
  return highlight(post.headline, post.highlightWords.slice(0, 1));
}

/** Temas da aba Notícias. Skills tem aba própria. */
const themeList = (Object.entries(THEMES) as [Theme, string][]).filter(([slug]) => slug !== "skills");
const listUrl = (site: Site, theme?: Theme) => `${path(site, "/noticias/")}${theme ? `?tema=${theme}` : ""}`;

/** Junta os dados com separador no próprio texto, pra não grudar em cópia nem em leitor de tela. */
function meta(parts: string[]): string {
  return `<p class="meta">${parts.filter(Boolean).join(' <span class="sep">·</span> ')}</p>`;
}

/** Por que a notícia está aqui: em quantos sites saiu ou, na skill, o que diz que está em alta. */
function reason(post: BlogPost): string {
  const n = post.sourceCount ?? 1;
  if (n > 1) return `<strong>Saiu em ${n} sites</strong>`;
  return post.skill?.trend ? `<strong>${escapeHtml(post.skill.trend)}</strong>` : "";
}

interface PageOptions {
  title: string;
  description: string;
  path: string;
  body: string;
  image?: string;
  type?: "website" | "article";
  jsonLd?: unknown;
  noindex?: boolean;
  tab?: "news" | "skills";
}

const SEARCH_ICON = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.5 15.5 21 21" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>`;
const FILTER_ICON = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M3 7h9M18 7h3M3 17h3M12 17h9" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="15" cy="7" r="2.8" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="9" cy="17" r="2.8" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>`;
const CODE_ICON = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="m8 6-6 6 6 6M16 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>`;
/** Um desenho por ordem, na mesma linha dos outros ícones. */
const orderIcon = (d: string) => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>`;
const ORDER_ICONS = {
  trend: orderIcon("M3 17l6-6 4 4 8-9M15 6h6v6"),
  clock: orderIcon("M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17ZM12 7.5V12l3.2 2"),
  star: orderIcon("m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.9-5.2 2.9 1-5.9-4.3-4.1 5.9-.8Z"),
  sites: orderIcon("M4 4h11v11H4ZM9 19.5h11v-11"),
};
const CLOSE_ICON = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>`;

const SUN_ICON = `<svg class="on-dark" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>`;
const MOON_ICON = `<svg class="on-light" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>`;

/**
 * Roda antes de pintar a página, pra não piscar claro em quem escolheu escuro. Também silencia o aviso do navegador
 * quando a transição entre páginas é cancelada por uma troca rápida.
 */
const THEME_SCRIPT = `try{const t=localStorage.getItem("tema");if(t==="dark"||t==="light")document.documentElement.dataset.theme=t}catch{}addEventListener("unhandledrejection",e=>{/transition/i.test(e.reason?.message)&&e.preventDefault()})`;

const current = (o: PageOptions, p: string) => (o.path === p ? ' aria-current="page"' : "");

/** Barra de baixo na aba Notícias: temas e gaveta de filtros. */
function newsBar(site: Site, current: string): string {
  return `<div class="topic-bar">
      <nav class="topic-nav" aria-label="Temas"><a href="${listUrl(site)}" data-topic=""${current === "/noticias/" ? ' aria-current="page"' : ""}>Todas</a>${themeList.map(([slug, label]) => `<a href="${listUrl(site, slug)}" data-topic="${slug}">${label}</a>`).join("")}</nav>
      <a class="filter-link" href="${path(site, "/noticias/")}#filtros" data-open>${FILTER_ICON}<span>Filtros</span><span class="badge" data-badge hidden></span></a>
    </div>`;
}

/** Barra de baixo na aba Skills: áreas e gaveta de filtros. */
function skillsBar(site: Site, current: string): string {
  const url = path(site, "/skills/");
  return `<div class="topic-bar">
      <nav class="topic-nav" aria-label="Áreas"><a href="${url}" data-topic=""${current === "/skills/" ? ' aria-current="page"' : ""}>Todas</a>${(site.areas ?? []).map((a) => `<a href="${url}?area=${a}" data-topic="${a}">${AREAS[a]}</a>`).join("")}</nav>
      <a class="filter-link" href="${url}#filtros" data-open>${FILTER_ICON}<span>Filtros</span><span class="badge" data-badge hidden></span></a>
    </div>`;
}

function page(site: Site, o: PageOptions): string {
  const url = `${site.url}${o.path}`;
  const image = o.image ?? `${site.url}/og.png`;
  const e = escapeHtml;
  const section = o.tab === "skills" ? "skills" : "noticias";
  const searchLabel = o.tab === "skills" ? "Buscar skill" : "Buscar notícia";
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(o.title)}</title>
<meta name="description" content="${e(o.description)}">
${o.noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${e(url)}">`}
<meta property="og:site_name" content="${e(site.name)}">
<meta property="og:locale" content="pt_BR">
<meta property="og:type" content="${o.type ?? "website"}">
<meta property="og:title" content="${e(o.title)}">
<meta property="og:description" content="${e(o.description)}">
<meta property="og:url" content="${e(url)}">
<meta property="og:image" content="${e(image)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="${BLOG_THEME.colors.paper}" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="${BLOG_THEME.dark.paper}" media="(prefers-color-scheme: dark)">
<script>${THEME_SCRIPT}</script>
<link rel="icon" href="${path(site, "/favicon.svg")}" type="image/svg+xml">
<link rel="alternate" type="application/rss+xml" title="${e(site.name)}" href="${path(site, "/feed.xml")}">
<link rel="preload" href="${path(site, "/font.woff2")}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${path(site, "/styles.css")}">
<script src="${path(site, "/app.js")}" type="module"></script>
${o.jsonLd ? `<script type="application/ld+json">${JSON.stringify(o.jsonLd).replace(/</g, "\\u003c")}</script>` : ""}
</head>
<body>
<a class="skip" href="#conteudo">Pular para o conteúdo</a>
${site.demo ? '<p class="demo">Prévia com notícias inventadas, só pra ver o layout.</p>' : ""}
<header class="site-header${o.path === "/noticias/" || o.path === "/skills/" ? " with-search" : ""}">
  <div class="wrap">
    <div class="top">
      <a class="brand" href="${path(site, "/")}" aria-label="${e(site.name)}, página inicial"><img class="on-light" src="${path(site, "/logotipo.svg")}" width="3637" height="1661" alt=""><img class="on-dark" src="${path(site, "/logotipo-escuro.svg")}" width="3637" height="1661" alt=""></a>
      <nav class="tabs" aria-label="Seções"><a href="${path(site, "/noticias/")}"${o.tab === "news" ? ' aria-current="true"' : ""}>Notícias</a><a href="${path(site, "/skills/")}"${o.tab === "skills" ? ' aria-current="true"' : ""}>Skills</a></nav>
      <form class="search" role="search" action="${path(site, `/${section}/`)}"><label class="sr-only" for="busca">${searchLabel}</label>${SEARCH_ICON}<input id="busca" name="q" type="search" placeholder="${searchLabel}" autocomplete="off" enterkeyhint="search"></form>
      <nav class="pages" aria-label="Páginas"><a class="icon search-link" href="${path(site, `/${section}/`)}#busca" aria-label="${searchLabel}">${SEARCH_ICON}</a><a href="${path(site, "/sobre/")}"${current(o, "/sobre/")}>Sobre</a><button class="icon" type="button" data-theme-toggle hidden>${SUN_ICON}${MOON_ICON}</button></nav>
    </div>
    ${o.tab === "skills" ? skillsBar(site, o.path) : newsBar(site, o.path)}
  </div>
</header>
<main id="conteudo" class="wrap">
${o.body}
</main>
<footer class="site-footer">
  <div class="wrap">
    <p>Resumos feitos com ajuda de IA a partir de fontes públicas. O link da matéria original está em toda notícia.</p>
    <nav aria-label="Rodapé"><a href="https://www.instagram.com/${encodeURIComponent(site.handle.replace(/^@/, ""))}/">Instagram</a><a href="${path(site, "/feed.xml")}">RSS</a></nav>
  </div>
</footer>
</body>
</html>
`;
}

/** "dono/projeto" no lugar do endereço inteiro. */
function repoName(url: string): string {
  const { hostname, pathname } = new URL(url);
  return pathname.split("/").filter(Boolean).slice(0, 2).join("/") || hostname;
}

/** Card com foto, tema, título e resumo. "side" põe a foto ao lado. */
function card(site: Site, post: BlogPost, opts: { side?: boolean; tag?: "h2" | "h3"; attrs?: string } = {}): string {
  const tag = opts.tag ?? "h3";
  const image = opts.side ? media(site, post, 400, 300, "(max-width: 700px) 112px, 190px") : media(site, post, 760, 475, "(max-width: 700px) 112px, 390px");
  return `<li class="card${opts.side ? " side" : ""}"${opts.attrs ?? " data-reveal"}>${image}<div class="card-text">
  ${post.theme ? `<p class="topic">${THEMES[post.theme]}</p>` : ""}
  <${tag}><a href="${path(site, postPath(post))}">${escapeHtml(post.headline)}</a></${tag}>
  <p class="excerpt">${escapeHtml(post.summary)}</p>
  ${meta([time(post.date, shortDate), escapeHtml(post.source.name), reason(post)])}
</div></li>`;
}

export function homePage(site: Site, posts: BlogPost[], catalog: CatalogSkill[] = []): string {
  const skills = catalog.slice(0, 3);
  const lead = pickLead(posts);
  const rest = posts.filter((p) => p !== lead).slice(0, HOME_LIMIT - 1);
  // Com poucas notícias, a seção de destaques deixaria a lista vazia
  const top = rest.length >= 5 ? mostCovered(rest, 3) : [];
  const latest = rest.filter((p) => !top.includes(p));
  const skillsBlock =
    skills.length > 0
      ? `<section class="block"><div class="block-head"><h2>Skills em alta</h2><a href="${path(site, "/skills/")}">Ver todas as skills</a></div><ul class="skills three">${skills.map((s) => skillCard(site, s, "h3")).join("\n")}</ul></section>`
      : "";
  const body = lead
    ? `<h1 class="sr-only">${escapeHtml(site.name)}: ${TAGLINE}</h1>
<article class="lead">
  <div class="lead-text">
    ${lead.theme ? `<p class="topic">${THEMES[lead.theme]}</p>` : ""}
    <h2><a href="${path(site, postPath(lead))}">${markedHeadline(lead)}</a></h2>
    <p class="summary">${escapeHtml(lead.summary)}</p>
    ${meta([time(lead.date, shortDate), escapeHtml(lead.source.name), reason(lead)])}
  </div>
  ${media(site, lead, 1360, 850, "(max-width: 900px) 100vw, 680px", true)}
</article>
${top.length > 0 ? `<section class="block"><h2>Em destaque</h2><ul class="cards">\n${top.map((p) => card(site, p)).join("\n")}\n</ul></section>` : ""}
${skillsBlock}
${latest.length > 0 ? `<section class="block"><h2>Últimas notícias</h2><ul class="cards two">\n${latest.map((p) => card(site, p, { side: true })).join("\n")}\n</ul><p class="more"><a class="button" href="${listUrl(site)}">Ver todas as notícias</a></p></section>` : ""}`
    : `<div class="reading"><h1>As primeiras notícias estão chegando</h1><p>Aqui vão ficar os lançamentos e as novidades de IA que mais repercutiram, em resumos curtos e com o link da fonte.</p></div>${skillsBlock}`;
  return page(site, {
    tab: "news",
    title: `${site.name}: ${TAGLINE.toLowerCase()}`,
    description: "As notícias de inteligência artificial que mais repercutiram, em resumos curtos, com o que muda pra você e o link da fonte.",
    path: "/",
    body,
  });
}

export function postPage(site: Site, post: BlogPost, others: BlogPost[], top: BlogPost[] = []): string {
  const paragraphs = (texts: string[]) => texts.map((t) => `<p>${escapeHtml(t)}</p>`).join("\n");
  const box = (title: string, texts: string[], kind = "") =>
    texts.length > 0 ? `<section class="box${kind}"><h2>${title}</h2>\n${paragraphs(texts)}\n</section>` : "";
  const image = post.photo && photoUrl(post.photo.url, 1200, 630);
  const url = `${site.url}${postPath(post)}`;
  const source = escapeHtml(post.source.name);
  const repo = post.skill?.repoUrl;
  const body = `<div class="story-grid${top.length > 0 ? " with-aside" : ""}">
<article class="story">
  <nav class="crumbs" aria-label="Você está em">${post.skill ? `<a href="${path(site, "/skills/")}">Skills</a>` : `<a href="${listUrl(site)}">Notícias</a>`}${post.theme && !post.skill ? ` <span class="sep">/</span> <a href="${listUrl(site, post.theme)}">${THEMES[post.theme]}</a>` : ""}</nav>
  <h1>${markedHeadline(post)}</h1>
  <p class="summary">${escapeHtml(post.summary)}</p>
  ${meta([time(post.date), `Fonte: <a href="${escapeHtml(post.source.url)}" rel="noopener">${source}</a>`, reason(post)])}
  ${post.photo ? `<figure>${media(site, post, 1440, 810, "(max-width: 760px) 100vw, 720px", true)}<figcaption>${escapeHtml(post.photo.credit)}. Imagem ilustrativa.</figcaption></figure>` : ""}
  <div class="text" data-reveal>
${paragraphs(post.context)}
${box("Por que isso importa", post.impact)}
${box("Como se proteger", post.protect, " protect")}
  </div>
  ${post.skill ? skillFacts(post.skill) + SKILL_WARNING : ""}
  <p class="actions">${repo ? `<a class="button" href="${escapeHtml(repo)}" rel="noopener">Abrir o repositório</a> ` : ""}${repo === post.source.url ? "" : `<a class="button${repo ? " quiet" : ""}" href="${escapeHtml(post.source.url)}" rel="noopener">Ler a matéria completa em ${source}</a>`} <button class="button quiet" type="button" data-share="${escapeHtml(post.headline)}" aria-live="polite" hidden>Compartilhar</button></p>
</article>
${top.length > 0 ? `<aside class="aside" aria-labelledby="repercutiram"><h2 id="repercutiram">As que mais repercutiram</h2><ul>${top.map((p) => `<li><a href="${path(site, postPath(p))}">${escapeHtml(p.headline)}</a>${meta([time(p.date, shortDate), reason(p)])}</li>`).join("")}</ul></aside>` : ""}
</div>
${others.length > 0 ? `<section class="block others"><h2>${post.skill ? "Outras skills em alta" : "Leia também"}</h2><ul class="cards">\n${others.map((p) => card(site, p)).join("\n")}\n</ul></section>` : ""}`;
  return page(site, {
    tab: post.skill ? "skills" : "news",
    title: `${post.headline} | ${site.name}`,
    description: truncate(post.summary, 160),
    path: postPath(post),
    type: "article",
    image,
    body,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "NewsArticle",
      headline: post.headline,
      description: post.summary,
      datePublished: post.date.toISOString(),
      inLanguage: "pt-BR",
      mainEntityOfPage: url,
      image: image ? [image] : undefined,
      author: { "@type": "Organization", name: site.name, url: site.url },
      publisher: { "@type": "Organization", name: site.name, url: site.url },
      isBasedOn: post.source.url,
    },
  });
}

const SKILL_WARNING = `<p class="warning">Skills são feitas por outras pessoas. Leia o que ela faz no repositório antes de instalar.</p>`;
const thousands = new Intl.NumberFormat("pt-BR");

/** Estrelas com a data da leitura, motivo de estar em alta e comando de instalar com botão de copiar. */
function skillFacts(s: Skill): string {
  const stars = s.stars === undefined ? "" : `${thousands.format(s.stars)} estrelas no GitHub${s.starsAt ? ` em ${time(s.starsAt, shortDate)}` : ""}`;
  const facts = [stars, s.trend ? `<strong>${escapeHtml(s.trend)}</strong>` : ""];
  return `${facts.some(Boolean) ? meta(facts) : ""}
${s.install ? `<div class="install"><code>${escapeHtml(s.install)}</code><button class="button quiet" type="button" data-copy aria-label="Copiar o comando de instalar" hidden>Copiar</button></div>` : ""}`;
}

function skillCard(site: Site, s: CatalogSkill, tag: "h2" | "h3", attrs = " data-reveal"): string {
  const href = s.post ? path(site, postPath(s.post)) : s.repoUrl;
  const name = escapeHtml(s.name);
  return `<li class="skill"${attrs}>
  <div class="skill-head"><span class="tile${s.name.length % 2 ? " pink" : ""}" aria-hidden="true">${escapeHtml([...s.name][0]!.toUpperCase())}</span><div><${tag}>${href ? `<a href="${escapeHtml(href)}"${s.post ? "" : ' rel="noopener"'}>${name}</a>` : name}</${tag}>${s.isNew ? '<span class="new">Nova</span>' : ""}
  ${s.repoUrl ? `<p class="repo"><a href="${escapeHtml(s.repoUrl)}" rel="noopener">${CODE_ICON}<span>${escapeHtml(repoName(s.repoUrl))}</span></a></p>` : ""}</div></div>
  <p>${escapeHtml(s.summary)}</p>
  ${s.purpose ? `<p><strong>Pra que serve:</strong> ${escapeHtml(s.purpose)}</p>` : ""}
  ${skillFacts(s)}
</li>`;
}

const PERIODS: [string, string][] = [
  ["1", "Últimas 24 horas"],
  ["7", "Últimos 7 dias"],
  ["30", "Últimos 30 dias"],
];

interface FilterGroup {
  name: string;
  legend: string;
  /** A primeira opção, de valor vazio, é "sem filtro". */
  options: [value: string, label: string][];
}

/** Contagem, gaveta de filtros e aviso de lista vazia. `main` é o filtro que também fica na barra do topo. */
function finderUi(main: string, noun: [one: string, many: string], groups: FilterGroup[], orders: [value: string, label: string, icon: keyof typeof ORDER_ICONS][]): string {
  const option = (name: string, [value, label]: [string, string]) =>
    `<label class="option"><input type="radio" name="${name}" value="${value}"${value === "" ? " checked" : ""}><span>${escapeHtml(label)}</span>${name === main ? '<span class="n" data-n></span>' : ""}</label>`;
  return `<div class="result-bar" data-finder data-main="${main}" data-one="${noun[0]}" data-many="${noun[1]}" data-page="${LIST_PAGE}" hidden><p data-status role="status"></p><div class="active" data-active></div><div class="order" role="group" aria-label="Ordem da lista">${orders.map(([value, label, icon]) => `<button type="button" data-order="${value}" aria-pressed="${value === ""}">${ORDER_ICONS[icon]}<span>${label}</span></button>`).join("")}</div></div>
<dialog class="drawer" id="filtros" aria-labelledby="filtros-titulo">
  <form method="dialog">
    <header><h2 id="filtros-titulo">Filtros</h2><button class="icon" type="button" data-close aria-label="Fechar filtros">${CLOSE_ICON}</button></header>
    <div class="drawer-body">
      ${groups.map((g) => `<fieldset><legend>${g.legend}</legend>${g.options.map((o) => option(g.name, o)).join("")}</fieldset>`).join("\n      ")}
    </div>
    <footer><button class="button quiet" type="button" data-clear>Limpar</button><button class="button" type="submit" data-apply>Ver ${noun[1]}</button></footer>
  </form>
</dialog>
<div class="none" data-none hidden><h2>Nenhuma ${noun[0]} encontrada</h2><p>Tenta outra palavra ou tira algum filtro.</p><button class="button" type="button" data-clear>Limpar busca e filtros</button></div>`;
}

const SHOW_MORE = '<p class="more" data-more hidden><button class="button quiet" type="button">Mostrar mais</button></p>';

/** Catálogo de skills. Já sai ordenado pelas que estão em alta. */
export function skillsPage(site: Site, catalog: CatalogSkill[]): string {
  const finder = finderUi("area", ["skill", "skills"], [
    { name: "area", legend: "Área", options: [["", "Todas"], ...(site.areas ?? []).map((a): [string, string] => [a, AREAS[a]])] },
    { name: "periodo", legend: "Entrou no site", options: [["", "Qualquer data"], ...PERIODS] },
    { name: "estrelas", legend: "Estrelas no GitHub", options: [["", "Qualquer quantidade"], ["0-999", "Menos de 1.000"], ["1000-4999", "De 1.000 a 4.999"], ["5000-", "5.000 ou mais"]] },
    { name: "ordem", legend: "Ordem", options: [["", "Em alta primeiro"], ["novas", "Mais novas primeiro"], ["estrelas", "Mais estrelas primeiro"]] },
  ], [["", "Em alta", "trend"], ["novas", "Mais novas", "clock"], ["estrelas", "Mais estrelas", "star"]]);
  const item = (s: CatalogSkill) =>
    skillCard(site, s, "h2", ` data-item data-group="${s.area ?? ""}" data-date="${s.date.getTime()}" data-stars="${s.stars ?? 0}"`);
  return page(site, {
    tab: "skills",
    title: `Skills de IA em alta | ${site.name}`,
    description: "Catálogo de skills de IA: o que cada uma faz, pra que serve, estrelas no GitHub e como instalar.",
    path: "/skills/",
    body: `<h1 class="page-title" data-title="Skills: ">Skills de IA</h1>
<p class="summary">Skill é um pacote de instruções que ensina a IA a fazer uma tarefa do jeito certo. Toda semana entram novas, e as antigas continuam aqui.</p>
${SKILL_WARNING}
${catalog.length > 0 ? `${finder}\n<ul class="skills" data-results>\n${catalog.map(item).join("\n")}\n</ul>${SHOW_MORE}` : "<p>As primeiras skills estão chegando.</p>"}`,
  });
}

/** Todas as notícias, com busca e filtros (app.js). Sem JavaScript, vira a lista completa. */
export function archivePage(site: Site, posts: BlogPost[]): string {
  const e = escapeHtml;
  const item = (p: BlogPost) =>
    card(site, p, {
      tag: "h2",
      attrs: ` data-item data-group="${p.theme ?? ""}" data-date="${p.date.getTime()}" data-sources="${p.sourceCount ?? 1}"`,
    });
  const finder = finderUi("tema", ["notícia", "notícias"], [
    { name: "tema", legend: "Tema", options: [["", "Todas"], ...themeList] },
    { name: "periodo", legend: "Período", options: [["", "Qualquer data"], ...PERIODS] },
    { name: "ordem", legend: "Ordem", options: [["", "Mais recentes primeiro"], ["sites", "Em mais sites primeiro"]] },
  ], [["", "Mais recentes", "clock"], ["sites", "Em mais sites", "sites"]]);
  return page(site, {
    tab: "news",
    title: `Todas as notícias | ${site.name}`,
    description: `Todas as notícias publicadas no ${site.name}, com busca por palavra e por tema.`,
    path: "/noticias/",
    body: `<h1 class="page-title" data-title>Todas as notícias</h1>\n${posts.length > 0 ? `${finder}\n<ul class="cards results" data-results>\n${posts.map(item).join("\n")}\n</ul>${SHOW_MORE}` : "<p>Nenhuma notícia publicada ainda.</p>"}`,
  });
}

/** Os dois traços da marca, separados pra animar: rosa e amarelo se cruzam e o laranja aparece no encontro. */
const CROSS = `<svg class="cross" viewBox="-30 -22 170 144" aria-hidden="true">
<path class="c-yellow" d="M-7.9 54.6 14.8 80.6 117.2 54.9 94.4 29.2Z"/>
<path class="c-pink" d="M12.2 80.1 34.3 105.1 81.3 17.9 58.7-6.8Z"/>
<path class="c-orange" d="M14.8 80.6 52.7 71.7 72.8 33.9 31.3 44.3 12.4 79Z"/>
</svg>`;

/** Desenhos dos passos: mesma caixa, mesmo traço, cores da marca. */
const STEP_ART = {
  portals: `<g class="d1"><rect x="14" y="20" width="76" height="56" rx="4" class="sheet"/><path class="ln" d="M24 34h40M24 46h56M24 58h48"/></g><g class="d2"><rect x="62" y="42" width="76" height="56" rx="4" class="sheet"/><path class="ln" d="M72 56h40M72 68h56M72 80h48"/></g><g class="d3"><rect x="110" y="64" width="76" height="56" rx="4" class="sheet"/><path class="ln" d="M120 78h40M120 90h56M120 102h48"/></g>`,
  crossing: `<rect x="24" y="16" width="152" height="108" rx="4" class="sheet"/><path class="hl y d1" d="M38 44h92"/><path class="ln" d="M38 44h84M38 70h112M38 96h70"/><path class="hl p d2" d="M38 70h122"/><path class="hl y d3" d="M38 96h80"/>`,
  summary: `<rect x="12" y="16" width="74" height="108" rx="4" class="sheet"/><path class="ln" d="M24 34h50M24 46h50M24 58h38M24 70h50M24 82h44M24 94h50M24 106h30"/><path class="arrow d1" d="M96 70h20m-8-8 8 8-8 8"/><g class="d2"><rect x="126" y="38" width="62" height="64" rx="4" class="sheet"/><path class="hl y" d="M136 58h40"/><path class="ln" d="M136 58h36M136 72h42M136 84h28"/></g>`,
  approval: `<rect x="58" y="10" width="84" height="120" rx="10" class="sheet"/><path class="ln" d="M72 34h56M72 46h40"/><rect x="72" y="62" width="56" height="22" rx="4" class="ok d1"/><path class="tick d2" d="m91 73 6 6 12-12"/><rect x="72" y="92" width="56" height="22" rx="4" class="sheet"/>`,
  publishing: `<rect x="12" y="20" width="118" height="84" rx="4" class="sheet"/><rect x="22" y="32" width="46" height="38" class="pic d1"/><path class="ln" d="M78 38h40M78 50h40M78 62h26M22 84h96"/><g class="d2"><rect x="136" y="44" width="52" height="82" rx="8" class="sheet"/><rect x="144" y="56" width="36" height="36" class="pic p"/><path class="ln" d="M144 104h36M144 114h20"/></g>`,
};

export function aboutPage(site: Site, posts: BlogPost[] = []): string {
  const name = escapeHtml(site.name);
  const lead = pickLead(posts);
  const n = lead?.sourceCount ?? 1;
  const recent = posts.filter((p) => p !== lead).slice(0, 3);
  const instagram = `https://www.instagram.com/${encodeURIComponent(site.handle.replace(/^@/, ""))}/`;
  const steps: [keyof typeof STEP_ART, string, string][] = [
    ["portals", "Lemos os portais", "Sites de tecnologia do Brasil e de fora e os blogs das empresas de IA, várias vezes por dia."],
    ["crossing", "Cruzamos os assuntos", "O que sai em vários sites sobe na fila. Skill entra quando está em alta."],
    ["summary", "Escrevemos o resumo", "Texto próprio, curto e em português, com ajuda de IA."],
    ...(site.autoPublish ? [] : [["approval", "Uma pessoa confere", "Nenhuma notícia entra no site sem alguém ler e aprovar antes."] as [keyof typeof STEP_ART, string, string]]),
    ["publishing", "Publicamos com a fonte", "Sai aqui e no Instagram, com o nome de quem apurou e o link."],
  ];
  const example =
    lead && n > 1
      ? `<section class="block example"><div class="example-text" data-reveal><h2>Quanto mais sites, mais destaque</h2>
<p>Em cada notícia você vê em quantos dos sites que acompanhamos ela saiu. Essa aqui apareceu em ${n}.</p></div>
<div class="example-art"><ul class="papers" data-reveal aria-hidden="true">${Array.from({ length: Math.min(n, 5) }, (_, i) => `<li style="--i:${i}"><span></span><span></span></li>`).join("")}</ul>
<ul class="cards one">${card(site, lead)}</ul></div></section>`
      : "";
  return page(site, {
    title: `Sobre | ${site.name}`,
    description: `Como o ${site.name} escolhe e resume as notícias de inteligência artificial.`,
    path: "/sobre/",
    body: `<section class="about-hero"><div><h1>Quando vários sites dão a <mark>mesma notícia</mark>, a gente resume.</h1>
<p class="summary">O ${name} acompanha as novidades de Claude, ChatGPT e skills de IA, separa o que mais repercutiu e conta em um minuto de leitura.</p>
<p class="actions"><a class="button" href="${listUrl(site)}">Ver as notícias</a></p></div>
<figure class="hero-art">${CROSS}<figcaption><span class="k-yellow">Um site deu</span> <span class="k-pink">Outro também</span> <span class="k-orange">Virou destaque</span></figcaption></figure></section>
<section class="block"><h2>Do portal até aqui</h2><ol class="steps">${steps
      .map(([art, title, text]) => `<li data-reveal><svg viewBox="0 0 200 140" aria-hidden="true">${STEP_ART[art]}</svg><h3>${title}</h3><p>${text}</p></li>`)
      .join("")}</ol></section>
${example}
<section class="block"><h2>O que você precisa saber</h2><div class="notes">
<div data-reveal><h3>As fontes</h3><p>Nós não apuramos notícias. Cada texto resume o que outro site publicou, com o nome dele e o link. Pra saber tudo, leia a matéria original.</p></div>
<div data-reveal><h3>O uso de IA</h3><p>A seleção e os resumos são feitos com ajuda de inteligência artificial e podem ter erros. Se algo estiver diferente, vale o que está na fonte.</p></div>
<div data-reveal><h3>As fotos</h3><p>São ilustrativas e vêm de bancos de imagens, com o crédito na página da notícia. Não usamos as fotos das matérias.</p></div></div></section>
${recent.length > 0 ? `<section class="block"><h2>Acabou de sair</h2><ul class="cards">${recent.map((p) => card(site, p)).join("\n")}</ul></section>` : ""}
<section class="block follow" data-reveal><div><h2>Também no Instagram</h2><p>As mesmas notícias em carrossel, no ${escapeHtml(site.handle)}.</p></div><a class="button" href="${instagram}">Abrir o Instagram</a></section>`,
  });
}

export function notFoundPage(site: Site): string {
  return page(site, {
    title: `Página não encontrada | ${site.name}`,
    description: "Página não encontrada.",
    path: "/404.html",
    noindex: true,
    body: `<div class="reading"><h1>Essa página não existe</h1><p>O link pode estar errado ou a notícia saiu do ar. <a href="${path(site, "/")}">Ver as últimas notícias</a></p></div>`,
  });
}

export function feedXml(site: Site, posts: BlogPost[]): string {
  const e = escapeHtml;
  const items = posts.slice(0, 30).map((p) => {
    const url = e(`${site.url}${postPath(p)}`);
    return `<item><title>${e(p.headline)}</title><link>${url}</link><guid>${url}</guid><pubDate>${p.date.toUTCString()}</pubDate><description>${e(`${p.summary} Fonte: ${p.source.name}.`)}</description></item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${e(site.name)}</title><link>${e(site.url)}/</link><description>${e(TAGLINE)}</description><language>pt-BR</language>
<atom:link href="${e(site.url)}/feed.xml" rel="self" type="application/rss+xml"/>
${items.join("\n")}
</channel></rss>
`;
}

export function sitemapXml(site: Site, posts: BlogPost[]): string {
  const urls = [
    ...["/", "/noticias/", "/sobre/"].map((p) => `<url><loc>${escapeHtml(site.url + p)}</loc></url>`),
    ...posts.map((p) => `<url><loc>${escapeHtml(site.url + postPath(p))}</loc><lastmod>${p.date.toISOString()}</lastmod></url>`),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}
