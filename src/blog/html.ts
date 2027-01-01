import { BLOG_THEME } from "../config/brand";
import { AREAS, type Area } from "../config/areas";
import { THEMES, type Theme } from "../config/themes";
import { toolList, toolSlugs } from "../config/tools";
import { escapeHtml, truncate } from "../lib/text";
import { highlight } from "../render/html";
import { GUIDES, guideList, guidePath, GUIDES_PATH } from "./guides";
import { mostCovered, photoUrl, pickLead, type BlogPost, type CatalogSkill, type Skill } from "./content";

export interface Site {
  /** Endereço público, sem barra no fim. */
  url: string;
  name: string;
  handle: string;
  /** Prévia com notícias inventadas: mostra um aviso no topo. */
  demo?: boolean;
  /** Áreas que têm skill, na ordem do menu. */
  areas?: Area[];
  /** Temas que têm notícia, na ordem do menu. */
  themes?: Theme[];
  /** Data de referência dos selos. Sem ela, vale agora. */
  now?: Date;
}

export const HOME_LIMIT = 16;
/** Quantas notícias a lista mostra antes do botão "Mostrar mais". */
const LIST_PAGE = 24;
const TAGLINE = "Inteligência artificial, resumida em português";
const TZ = "America/Sao_Paulo";

const longDate = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "numeric", month: "long", year: "numeric" });
export const shortDate = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "numeric", month: "short" });

/** Caminho dentro do site, respeitando uma subpasta no endereço (ex: usuario.github.io/repo). */
export function path(site: Site, p: string): string {
  return `${new URL(site.url).pathname.replace(/\/$/, "")}${p}`;
}

export const GUIDE_PATH = "/skills/como-instalar/";
/** Página de estudo da skill; a que só existe como post leva pro post. */
export const skillPath = (s: CatalogSkill) => (s.slug ? `/skills/${s.slug}/` : s.post ? postPath(s.post) : "/skills/");
export const postPath = (post: BlogPost) => `/${post.skill ? "skills" : "noticias"}/${post.slug}/`;

export function time(date: Date, fmt = longDate): string {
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

/** Temas da aba Notícias que têm notícia. Skills tem aba própria. */
const themeOptions = (site: Site) => (site.themes ?? []).map((slug): [string, string] => [slug, THEMES[slug]]);
const listUrl = (site: Site, theme?: Theme) => `${path(site, "/noticias/")}${theme ? `?tema=${theme}` : ""}`;

/** Junta os dados com separador no próprio texto, pra não grudar em cópia nem em leitor de tela. */
export function meta(parts: string[]): string {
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
  tab?: "news" | "skills" | "guides";
}

const SEARCH_ICON = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.5 15.5 21 21" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>`;
const FILTER_ICON = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M3 7h9M18 7h3M3 17h3M12 17h9" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="15" cy="7" r="2.8" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="9" cy="17" r="2.8" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>`;
const CLOSE_ICON = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>`;

const SUN_ICON = `<svg class="on-dark" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>`;
const MOON_ICON = `<svg class="on-light" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>`;

/**
 * Roda antes de pintar a página, pra não piscar claro em quem escolheu escuro. Também silencia o aviso do navegador
 * quando a transição entre páginas é cancelada por uma troca rápida.
 */
const THEME_SCRIPT = `try{const t=localStorage.getItem("tema");if(t==="dark"||t==="light")document.documentElement.dataset.theme=t}catch{}addEventListener("unhandledrejection",e=>{/transition/i.test(e.reason?.message)&&e.preventDefault()})`;

const current = (o: PageOptions, p: string) => (o.path === p ? ' aria-current="page"' : "");

/** Linha de texto junto do título da lista: temas (ou áreas) e, na ponta, os filtros. */
function listBar(site: Site, tab: "news" | "skills", o: { here?: boolean } = {}): string {
  const url = path(site, tab === "news" ? "/noticias/" : "/skills/");
  const param = tab === "news" ? "tema" : "area";
  const options: [string, string][] = tab === "news" ? themeOptions(site) : (site.areas ?? []).map((a) => [a, AREAS[a]]);
  return `<div class="list-bar${o.here ? " here" : ""}">
  <nav class="topic-nav" aria-label="${tab === "news" ? "Temas" : "Áreas"}"><a href="${url}" data-topic=""${o.here ? ' aria-current="page"' : ""}>Todas</a>${options.map(([slug, label]) => `<a href="${url}?${param}=${slug}" data-topic="${slug}">${label}</a>`).join("")}</nav>
  <a class="filter-link" href="${url}#filtros" data-open>${FILTER_ICON}<span>Filtros</span><span class="badge" data-badge hidden></span></a>
</div>`;
}

export function page(site: Site, o: PageOptions): string {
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
<header class="site-header">
  <div class="wrap top">
    <a class="brand" href="${path(site, "/")}" aria-label="${e(site.name)}, página inicial"><img class="on-light" src="${path(site, "/logotipo.svg")}" width="3637" height="1661" alt=""><img class="on-dark" src="${path(site, "/logotipo-escuro.svg")}" width="3637" height="1661" alt=""></a>
    <nav class="tabs" aria-label="Principal"><a href="${path(site, "/noticias/")}"${o.tab === "news" ? ' aria-current="true"' : ""}>Notícias</a><a href="${path(site, "/skills/")}"${o.tab === "skills" ? ' aria-current="true"' : ""}>Skills</a><a href="${path(site, "/guias/")}"${o.tab === "guides" ? ' aria-current="true"' : ""}>Guias</a><a class="about" href="${path(site, "/sobre/")}"${current(o, "/sobre/")}>Sobre</a></nav>
    <button class="icon" type="button" data-theme-toggle hidden>${SUN_ICON}${MOON_ICON}</button>
    <a class="icon search-link" href="${path(site, `/${section}/`)}#busca" aria-label="${searchLabel}" data-search>${SEARCH_ICON}</a>
    <form class="search" role="search" action="${path(site, `/${section}/`)}"><label class="sr-only" for="busca">${searchLabel}</label>${SEARCH_ICON}<input id="busca" name="q" type="search" placeholder="${searchLabel}" autocomplete="off" enterkeyhint="search"><button class="icon" type="button" data-search-close aria-label="Fechar a busca">${CLOSE_ICON}</button></form>
  </div>
</header>
<main id="conteudo" class="wrap">
${o.body}
</main>
<footer class="site-footer">
  <div class="wrap">
    <p>Resumos automáticos, feitos por IA a partir de fontes públicas. O link da matéria original está em toda notícia.</p>
    <nav aria-label="Rodapé"><a href="${path(site, "/sobre/")}">Sobre</a><a href="https://www.instagram.com/${encodeURIComponent(site.handle.replace(/^@/, ""))}/">Instagram</a><a href="${path(site, "/feed.xml")}">RSS</a></nav>
  </div>
</footer>
</body>
</html>
`;
}

/** "dono/projeto" no lugar do endereço inteiro. */
export function repoName(url: string): string {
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
<section class="block"><div class="block-head"><h2>Guias</h2><a href="${path(site, GUIDES_PATH)}">Ver todos os guias</a></div>${guideList(site, "h3", GUIDES, false)}</section>
${latest.length > 0 ? `<section class="block"><h2 class="list-title">Últimas notícias</h2>${listBar(site, "news")}<ul class="cards two">\n${latest.map((p) => card(site, p, { side: true })).join("\n")}\n</ul><p class="more"><a class="button" href="${listUrl(site)}">Ver todas as notícias</a></p></section>` : ""}`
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
  const points = (texts: string[]) => `<ul class="points">${texts.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul>`;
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
  ${post.photo ? `<figure>${media(site, post, 1440, 810, "(max-width: 760px) 100vw, 720px", true)}<figcaption>${escapeHtml(post.photo.credit)}.${/ilustrativa|divulgação/i.test(post.photo.credit) ? "" : " Imagem ilustrativa."}</figcaption></figure>` : ""}
  ${post.quick.length > 0 ? `<section class="box quick"><h2>Resumo rápido</h2>${points(post.quick)}</section>` : ""}
  <div class="text" data-reveal>
${
  post.sections.length > 0
    ? post.sections.map((s) => `<h2>${escapeHtml(s.title)}</h2>\n${paragraphs(s.paragraphs)}`).join("\n")
    : `${paragraphs(post.context)}\n${box("Por que isso importa", post.impact)}`
}
${post.practical.length > 0 ? `<h2>O que muda na prática</h2>${points(post.practical)}` : ""}
${post.unknowns.length > 0 ? `<h2>O que a fonte não informa</h2>${points(post.unknowns)}` : ""}
${box("Como se proteger", post.protect, " protect")}
  </div>
  ${post.skill ? `${skillFacts(post.skill)}<p class="how"><a href="${path(site, GUIDE_PATH)}">Como instalar uma skill</a></p>${SKILL_WARNING}` : ""}
  <p class="actions">${repo ? `<a class="button" href="${escapeHtml(repo)}" rel="noopener">Abrir o repositório</a> ` : ""}${repo === post.source.url ? "" : `<a class="button${repo ? " quiet" : ""}" href="${escapeHtml(post.source.url)}" rel="noopener">Ler a matéria completa em ${source}</a>`} <button class="button quiet" type="button" data-share="${escapeHtml(post.headline)}" aria-live="polite" hidden>Compartilhar</button></p>
  ${post.skill ? "" : `<section class="sources"><h2>${post.sources.length > 1 ? "Fontes" : "Fonte"}</h2><ul>${post.sources.map((s) => `<li><a href="${escapeHtml(s.url)}" rel="noopener">${escapeHtml(s.name)}</a></li>`).join("")}</ul></section>`}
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

export const AI_NOTICE_SKILL = "Skills são feitas por outras pessoas. Leia o que ela faz no repositório antes de instalar.";
const SKILL_WARNING = `<p class="warning">${AI_NOTICE_SKILL}</p>`;
export const compact = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
export const thousands = new Intl.NumberFormat("pt-BR");

/** Texto pra copiar: comando em letra de código ou, com `prose`, um pedido que quebra linha. */
export function copyBox(text: string, label: string, prose = false): string {
  return `<div class="install${prose ? " prose" : ""}"><code>${escapeHtml(text)}</code><button class="button quiet" type="button" data-copy aria-label="${escapeHtml(label)}" hidden>Copiar</button></div>`;
}

/** Letra inicial num traço da marca. */
export const tile = (name: string) => `<span class="tile${name.length % 2 ? " pink" : ""}" aria-hidden="true">${escapeHtml([...name.replace(/^Skills de /, "")][0]!.toUpperCase())}</span>`;

/** Estrelas com a data da leitura e motivo de estar em alta. */
function starFacts(s: Skill): string {
  const stars = s.stars === undefined ? "" : `${thousands.format(s.stars)} estrelas no GitHub${s.starsAt ? ` em ${time(s.starsAt, shortDate)}` : ""}`;
  const facts = [stars, s.trend ? `<strong>${escapeHtml(s.trend)}</strong>` : ""];
  return facts.some(Boolean) ? meta(facts) : "";
}

function skillFacts(s: Skill): string {
  return `${starFacts(s)}\n${s.install ? copyBox(s.install, "Copiar o comando de instalar") : ""}`;
}

/** No card os números vão curtos ("355 mil"); a página da skill traz a fonte de cada um. */
function cardFacts(s: CatalogSkill): string {
  const facts = [
    s.stars === undefined ? "" : `${compact.format(s.stars)} estrelas`,
    s.installs ? `${compact.format(s.installs)}${s.installs >= 1e6 ? " de" : ""} instalações` : "",
    s.trend ? `<strong>${escapeHtml(s.trend)}</strong>` : s.starsAt && s.stars !== undefined ? time(s.starsAt, shortDate) : "",
  ];
  return facts.some(Boolean) ? meta(facts) : "";
}

/** "Claude Code, Codex e mais 2" */
function shortList(names: string[]): string {
  if (names.length <= 3) return new Intl.ListFormat("pt-BR").format(names);
  return `${names.slice(0, 2).join(", ")} e mais ${names.length - 2}`;
}

export function skillCard(site: Site, s: CatalogSkill, tag: "h2" | "h3", attrs = " data-reveal"): string {
  return `<li class="skill"${attrs}>
  <div class="skill-head">${tile(s.name)}<div><${tag}><a href="${path(site, skillPath(s))}">${escapeHtml(s.name)}</a></${tag}>${s.isNew ? '<span class="new">Nova</span>' : ""}
  ${s.repoUrl ? `<p class="repo">${escapeHtml(repoName(s.repoUrl))}</p>` : ""}</div></div>
  <p>${escapeHtml(s.summary)}</p>
  ${s.worksWith.length > 0 ? `<p class="works">Funciona com ${escapeHtml(shortList(s.worksWith))}</p>` : ""}
  ${cardFacts(s)}
</li>`;
}

const PERIODS: [string, string][] = [
  ["1", "24 horas"],
  ["7", "7 dias"],
  ["30", "30 dias"],
];

interface FilterGroup {
  name: string;
  legend: string;
  /** A primeira opção, de valor vazio, é "sem filtro". */
  options: [value: string, label: string][];
  /** Já dá pra escolher na própria página (linha de temas ou ordem): fica no formulário, mas não aparece na gaveta. */
  onPage?: boolean;
}

/** Contagem, gaveta de filtros e aviso de lista vazia. `main` é o filtro que também fica na linha de temas. */
function finderUi(main: string, noun: [one: string, many: string], groups: FilterGroup[], orders: [value: string, label: string][]): string {
  const option = (name: string, [value, label]: [string, string]) =>
    `<label class="option"><input type="radio" name="${name}" value="${value}"${value === "" ? " checked" : ""}><span>${escapeHtml(label)}</span></label>`;
  return `<div class="result-bar" data-finder data-main="${main}" data-one="${noun[0]}" data-many="${noun[1]}" data-page="${LIST_PAGE}" hidden><p data-status role="status"></p><div class="active" data-active></div><div class="order" role="group" aria-label="Ordem da lista">${orders.map(([value, label]) => `<button type="button" data-order="${value}" aria-pressed="${value === ""}">${label}</button>`).join("")}</div></div>
<dialog class="drawer" id="filtros" aria-labelledby="filtros-titulo">
  <form method="dialog">
    <header><h2 id="filtros-titulo">Filtros</h2><button class="icon" type="button" data-close aria-label="Fechar filtros">${CLOSE_ICON}</button></header>
    <div class="drawer-body">
      ${groups.map((g) => `<fieldset${g.onPage ? " hidden" : ""}><legend>${g.legend}</legend><div class="options">${g.options.map((o) => option(g.name, o)).join("")}</div></fieldset>`).join("\n      ")}
    </div>
    <footer><button class="link" type="button" data-clear-drawer>Limpar</button><button class="button" type="submit" data-apply>Ver ${noun[1]}</button></footer>
  </form>
</dialog>
<div class="none" data-none hidden><h2>Nenhuma ${noun[0]} encontrada</h2><p>Tenta outra palavra ou tira algum filtro.</p><button class="button" type="button" data-clear>Limpar busca e filtros</button></div>`;
}

const SHOW_MORE = '<p class="more" data-more hidden><button class="button quiet" type="button">Mostrar mais</button></p>';

/** Catálogo de skills. Já sai ordenado pelas que estão em alta. */
export function skillsPage(site: Site, catalog: CatalogSkill[]): string {
  const finder = finderUi("area", ["skill", "skills"], [
    { name: "area", onPage: true, legend: "Área", options: [["", "Todas"], ...(site.areas ?? []).map((a): [string, string] => [a, AREAS[a]])] },
    { name: "funciona", legend: "Funciona com", options: [["", "Todas"], ...toolList] },
    { name: "periodo", legend: "Entrou no site", options: [["", "Sempre"], ...PERIODS] },
    { name: "estrelas", legend: "Estrelas no GitHub", options: [["", "Todas"], ["0-999", "Até 1 mil"], ["1000-4999", "1 a 5 mil"], ["5000-", "5 mil ou mais"]] },
    { name: "medicao", legend: "Efetividade", options: [["", "Todas"], ["sim", "Com medição publicada"]] },
    { name: "ordem", onPage: true, legend: "Ordem", options: [["", "Em alta"], ["novas", "Mais recentes"], ["estrelas", "Mais estrelas"], ["instaladas", "Mais instaladas"]] },
  ], [["", "Em alta"], ["novas", "Mais recentes"], ["estrelas", "Estrelas"], ["instaladas", "Instalações"]]);
  const item = (s: CatalogSkill) =>
    skillCard(site, s, "h2", ` data-item data-group="${s.area ?? ""}" data-date="${s.date.getTime()}" data-stars="${s.stars ?? 0}" data-installs="${s.installs ?? 0}" data-tools="${toolSlugs(s.worksWith).join(" ")}"${s.evidence ? " data-measured" : ""}`);
  return page(site, {
    tab: "skills",
    title: `Skills de IA em alta | ${site.name}`,
    description: "Catálogo de skills de IA: o que cada uma faz, pra que serve, estrelas no GitHub e como instalar.",
    path: "/skills/",
    body: `<h1 class="page-title" data-title="Skills: ">Skills de IA</h1>
<p class="summary">Instruções prontas que ensinam a IA a fazer uma tarefa. Nunca instalou uma? <a href="${path(site, GUIDE_PATH)}">Veja como</a>.</p>
${catalog.length > 0 ? `${listBar(site, "skills", { here: true })}\n${finder}\n<ul class="skills" data-results>\n${catalog.map(item).join("\n")}\n</ul>${SHOW_MORE}` : "<p>As primeiras skills estão chegando.</p>"}`,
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
    { name: "tema", onPage: true, legend: "Tema", options: [["", "Todas"], ...themeOptions(site)] },
    { name: "periodo", legend: "Período", options: [["", "Sempre"], ...PERIODS] },
    { name: "ordem", onPage: true, legend: "Ordem", options: [["", "Mais recentes"], ["sites", "Em mais sites"]] },
  ], [["", "Mais recentes"], ["sites", "Em mais sites"]]);
  return page(site, {
    tab: "news",
    title: `Todas as notícias | ${site.name}`,
    description: `Todas as notícias publicadas no ${site.name}, com busca por palavra e por tema.`,
    path: "/noticias/",
    body: `<h1 class="page-title" data-title>Todas as notícias</h1>\n${posts.length > 0 ? `${listBar(site, "news", { here: true })}\n${finder}\n<ul class="cards results" data-results>\n${posts.map(item).join("\n")}\n</ul>${SHOW_MORE}` : "<p>Nenhuma notícia publicada ainda.</p>"}`,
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
  publishing: `<rect x="24" y="16" width="152" height="108" rx="4" class="sheet"/><rect x="36" y="30" width="54" height="42" class="pic d1"/><path class="ln" d="M102 36h60M102 50h60M102 64h38M36 88h92M36 104h62"/><g class="d2"><circle cx="154" cy="102" r="18" class="pic p"/><path class="tick" d="m145 102 7 7 12-13"/></g>`,
  search: `<path class="sheet" d="M22 34h38l10 12h62v66H22Z"/><path class="ln" d="M38 64h62M38 80h44"/><g class="d1"><circle cx="132" cy="82" r="28" class="lens"/><path class="handle" d="m153 103 23 23"/></g>`,
  filter: `<rect x="18" y="16" width="76" height="28" rx="4" class="sheet"/><rect x="18" y="56" width="76" height="28" rx="4" class="sheet"/><rect x="18" y="96" width="76" height="28" rx="4" class="sheet"/><path class="ln" d="M30 30h42M30 70h42M30 110h42"/><path class="arrow d1" d="M106 70h26m-9-9 9 9-9 9"/><g class="d2"><rect x="144" y="50" width="42" height="40" rx="4" class="pic"/><path class="tick" d="m154 70 8 8 14-15"/></g>`,
  study: `<rect x="24" y="16" width="152" height="108" rx="4" class="sheet"/><path class="pic" d="M36 34 62 30 66 54 40 58Z"/><path class="ln" d="M78 38h84M78 52h56"/><path class="hl p d1" d="M38 80h104"/><path class="ln" d="M38 80h96M38 104h70"/>`,
};

/** Como tudo funciona. Mudou o fluxo do bot? Esta página muda junto. */
export function aboutPage(site: Site): string {
  const name = escapeHtml(site.name);
  const instagram = `https://www.instagram.com/${encodeURIComponent(site.handle.replace(/^@/, ""))}/`;
  const steps = (list: [keyof typeof STEP_ART, string, string][]) =>
    `<ol class="steps">${list
      .map(([art, title, text]) => `<li data-reveal><svg viewBox="0 0 200 140" aria-hidden="true">${STEP_ART[art]}</svg><h3>${title}</h3><p>${text}</p></li>`)
      .join("")}</ol>`;
  const papers = Array.from({ length: 4 }, (_, i) => `<li style="--i:${i}"><span></span><span></span></li>`).join("");
  return page(site, {
    title: `Sobre | ${site.name}`,
    description: `Como o ${site.name} escolhe, resume e publica novidades de inteligência artificial.`,
    path: "/sobre/",
    body: `<section class="about-hero"><div><h1>Quando vários sites dão a <mark>mesma notícia</mark>, ela vira destaque aqui.</h1>
<p class="summary">O ${name} é pra quem usa IA de verdade: novidades de ChatGPT, Claude, Gemini e das ferramentas de código, mais skills pra testar. Tudo em português, com o link de quem apurou.</p>
<p class="actions"><a class="button" href="${listUrl(site)}">Ver as notícias</a> <a class="button quiet" href="${path(site, "/skills/")}">Ver as skills</a></p></div>
<figure class="hero-art">${CROSS}<figcaption><span class="k-yellow">Um site deu</span> <span class="k-pink">Outro também</span> <span class="k-orange">Virou destaque</span></figcaption></figure></section>
<section class="block example"><div class="example-text" data-reveal><h2>A ideia está no nome: cruzar notícias</h2>
<p>Quanto mais sites falam de um assunto, mais ele sobe. Em cada notícia você vê em quantos ela saiu.</p>
<p>O que sai nos canais oficiais das ferramentas também pesa, mesmo sem repercussão.</p></div>
<ul class="papers" data-reveal aria-hidden="true">${papers}</ul></section>
<section class="block"><h2>Como nasce uma notícia</h2>${steps([
      ["portals", "O robô acompanha os sites", "Portais do Brasil e de fora e os canais oficiais, três vezes por dia."],
      ["crossing", "Cruza os assuntos", "Ele junta quem falou da mesma coisa e escolhe o que mais importa."],
      ["summary", "A IA escreve e confere", "Texto próprio e em português. Outra checagem compara números e afirmações com a fonte."],
      ["publishing", "A notícia sai sozinha", "Se algo não bate com a fonte, não sai. Nenhuma pessoa revisa antes, e o link da fonte está sempre na página."],
    ])}</section>
<section class="block"><h2>Como uma skill entra no catálogo</h2>${steps([
      ["search", "Procuramos no GitHub", "Projetos de skill que estão ganhando muitas estrelas."],
      ["filter", "Filtramos", "Só entra projeto público com licença informada. Cópia e projeto arquivado ficam de fora."],
      ["study", "Explicamos", "O que faz, pra que serve e como instalar, em uma página pra cada uma."],
    ])}
<p class="steps-note">Não testamos cada skill. Leia o que ela faz no repositório antes de instalar. <a href="${path(site, GUIDE_PATH)}">Veja como instalar</a>.</p></section>
<section class="block"><h2>O que você precisa saber</h2><div class="notes">
<div data-reveal><h3>As fontes</h3><p>Nós não apuramos notícias. Resumimos o que outros publicaram, com o nome e o link. Pra saber tudo, leia a matéria original.</p></div>
<div data-reveal><h3>O uso de IA</h3><p>A IA ajuda a escolher, resumir e explicar, e pode errar. Se algo estiver diferente, vale o que está na fonte.</p></div>
<div data-reveal><h3>As imagens</h3><p>São ilustrativas. Vêm de bancos de fotos ou do anúncio oficial da empresa, com o crédito na página da notícia. Se alguma for gerada por IA, o crédito avisa.</p></div>
<div data-reveal><h3>Achou um erro?</h3><p>Mande uma mensagem no <a href="${instagram}">Instagram ${escapeHtml(site.handle)}</a> com o link da página.</p></div></div></section>
<section class="block follow" data-reveal><div><h2>No Instagram é diferente</h2><p>Lá, uma pessoa escolhe o que vira post.</p></div><a class="button" href="${instagram}">Abrir o Instagram</a></section>`,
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

export function sitemapXml(site: Site, posts: BlogPost[], skills: CatalogSkill[] = []): string {
  const urls = [
    ...["/", "/noticias/", "/skills/", GUIDE_PATH, GUIDES_PATH, ...GUIDES.map(guidePath), "/sobre/", ...skills.filter((s) => s.slug).map(skillPath)].map((p) => `<url><loc>${escapeHtml(site.url + p)}</loc></url>`),
    ...posts.map((p) => `<url><loc>${escapeHtml(site.url + postPath(p))}</loc><lastmod>${p.date.toISOString()}</lastmod></url>`),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}
