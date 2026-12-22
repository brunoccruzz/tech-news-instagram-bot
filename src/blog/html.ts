import { BLOG_THEME } from "../config/brand";
import { escapeHtml, truncate } from "../lib/text";
import { highlight } from "../render/html";
import { photoUrl, pickLead, type BlogPost } from "./content";
import { popularTopics } from "./topics";

export interface Site {
  /** Endereço público, sem barra no fim. */
  url: string;
  name: string;
  handle: string;
  /** Prévia com notícias inventadas: mostra um aviso no topo. */
  demo?: boolean;
}

export const HOME_LIMIT = 19;
const TAGLINE = "Inteligência artificial, resumida em português";
const TZ = "America/Sao_Paulo";

const longDate = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "numeric", month: "long", year: "numeric" });
const shortDate = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "numeric", month: "short" });
const monthName = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, month: "long", year: "numeric" });

/** Caminho dentro do site, respeitando uma subpasta no endereço (ex: usuario.github.io/repo). */
function path(site: Site, p: string): string {
  return `${new URL(site.url).pathname.replace(/\/$/, "")}${p}`;
}

export const postPath = (post: BlogPost) => `/noticias/${post.slug}/`;

function time(date: Date, fmt = longDate): string {
  return `<time datetime="${date.toISOString()}">${fmt.format(date)}</time>`;
}

function photo(post: BlogPost, width: number, height: number, sizes: string, eager = false): string {
  if (!post.photo) return "";
  const src = (w: number) => escapeHtml(photoUrl(post.photo!.url, w, Math.round((w * height) / width)));
  const loading = eager ? 'fetchpriority="high"' : 'loading="lazy"';
  return `<img src="${src(width)}" srcset="${src(width / 2)} ${width / 2}w, ${src(width)} ${width}w" sizes="${sizes}" width="${width}" height="${height}" alt="" ${loading}>`;
}

/** Manchete com o marca-texto da marca: as palavras de destaque alternam amarelo e rosa. */
export function markedHeadline(post: BlogPost, max = 3): string {
  let n = 0;
  return highlight(post.headline, post.highlightWords.slice(0, max)).replace(/<mark>/g, () => (n++ % 2 ? '<mark class="pink">' : "<mark>"));
}

/** Um risco por site que deu a notícia, com o número por extenso ao lado. */
function sources(post: BlogPost): string {
  const n = post.sourceCount ?? 1;
  if (n < 2) return "";
  return `<span class="count"><span class="ticks" aria-hidden="true">${"<i></i>".repeat(Math.min(n, 8))}</span>${n} fontes deram</span>`;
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
}

const current = (o: PageOptions, p: string) => (o.path === p ? ' aria-current="page"' : "");

function page(site: Site, o: PageOptions): string {
  const url = `${site.url}${o.path}`;
  const image = o.image ?? `${site.url}/og.png`;
  const e = escapeHtml;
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
<meta name="theme-color" content="${BLOG_THEME.colors.paper}">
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
<header class="site-header wrap">
  <a class="brand" href="${path(site, "/")}"><img src="${path(site, "/logotipo.svg")}" width="3637" height="1661" alt="cruznews, página inicial"></a>
  <nav aria-label="Principal"><a href="${path(site, "/noticias/")}"${current(o, "/noticias/")}>Notícias</a><a href="${path(site, "/sobre/")}"${current(o, "/sobre/")}>Sobre</a><a class="search-link" href="${path(site, "/noticias/")}#busca" aria-label="Buscar notícia"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.5 15.5 21 21" fill="none" stroke="currentColor" stroke-width="2.6"/></svg></a></nav>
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

function meta(post: BlogPost): string {
  return `<p class="meta">${sources(post)}${time(post.date, shortDate)}<span>Fonte: ${escapeHtml(post.source.name)}</span></p>`;
}

/** Quanto mais sites deram a notícia, maior o título na lista. */
function level(post: BlogPost): number {
  return Math.min(4, post.sourceCount ?? 1);
}

function row(site: Site, post: BlogPost, maxSize = 4): string {
  const size = Math.min(level(post), maxSize);
  const image = size >= 3 ? photo(post, 480, 320, "(max-width: 700px) 100vw, 240px") : "";
  const title = size >= 4 ? markedHeadline(post, 1) : escapeHtml(post.headline);
  return `<li class="row size-${size}${image ? " with-photo" : ""}"><div><h2><a href="${path(site, postPath(post))}">${title}</a></h2>${meta(post)}</div>${image}</li>`;
}

/** Título curto pode ser enorme; título longo diminui pra caber sem ocupar a tela toda. */
function headlineClass(headline: string): string {
  return headline.length <= 55 ? "short" : headline.length <= 80 ? "medium" : "long";
}

export function homePage(site: Site, posts: BlogPost[]): string {
  const lead = pickLead(posts);
  const rest = posts.filter((p) => p !== lead).slice(0, HOME_LIMIT - 1);
  const topics = popularTopics(posts, 6);
  const topicUrl = (t: string) => `${path(site, "/noticias/")}?tema=${encodeURIComponent(t)}`;
  const body = lead
    ? `<h1 class="sr-only">${escapeHtml(site.name)}: ${TAGLINE}</h1>
<article class="lead">
  <h2 class="${headlineClass(lead.headline)}"><a href="${path(site, postPath(lead))}">${markedHeadline(lead)}</a></h2>
  <div class="lead-body${lead.photo ? " with-photo" : ""}">
    <div><p>${escapeHtml(lead.summary)}</p>${meta(lead)}</div>
    ${photo(lead, 1040, 660, "(max-width: 700px) 100vw, 520px", true)}
  </div>
</article>
${topics.length > 0 ? `<nav class="topics" aria-label="Temas">${topics.map((t) => `<a class="chip" href="${topicUrl(t)}">${escapeHtml(t)}</a>`).join("")}</nav>` : ""}
${rest.length > 0 ? `<ul class="rows">\n${rest.map((p) => row(site, p)).join("\n")}\n</ul>` : ""}
${posts.length > HOME_LIMIT ? `<p class="more"><a class="button" href="${path(site, "/noticias/")}">Ver todas as notícias</a></p>` : ""}`
    : `<div class="empty"><h1>As primeiras notícias estão chegando</h1><p>Aqui vão ficar os lançamentos e as novidades de IA que mais repercutiram, em resumos curtos e com o link da fonte.</p></div>`;
  return page(site, {
    title: `${site.name}: ${TAGLINE.toLowerCase()}`,
    description: "As notícias de inteligência artificial que mais repercutiram, em resumos curtos, com o que muda pra você e o link da fonte.",
    path: "/",
    body,
  });
}

export function postPage(site: Site, post: BlogPost, others: BlogPost[]): string {
  const paragraphs = (texts: string[]) => texts.map((t) => `<p>${escapeHtml(t)}</p>`).join("\n");
  const box = (title: string, texts: string[], kind = "") =>
    texts.length > 0 ? `<section class="box${kind}"><h2>${title}</h2>\n${paragraphs(texts)}\n</section>` : "";
  const image = post.photo && photoUrl(post.photo.url, 1200, 630);
  const url = `${site.url}${postPath(post)}`;
  const source = escapeHtml(post.source.name);
  const body = `<article class="story">
  <header>
    <h1 class="${headlineClass(post.headline)}">${markedHeadline(post)}</h1>
    <p class="summary">${escapeHtml(post.summary)}</p>
    <p class="meta">${sources(post)}${time(post.date)}<span>Fonte: <a href="${escapeHtml(post.source.url)}" rel="noopener">${source}</a></span></p>
  </header>
  ${post.photo ? `<figure>${photo(post, 1120, 630, "(max-width: 760px) 100vw, 720px", true)}<figcaption>${escapeHtml(post.photo.credit)}. Imagem ilustrativa.</figcaption></figure>` : ""}
  <div class="text">
${paragraphs(post.context)}
${box("Por que isso importa", post.impact)}
${box("Como se proteger", post.protect, " protect")}
    <p class="actions"><a class="button" href="${escapeHtml(post.source.url)}" rel="noopener">Ler a matéria completa em ${source}</a><button class="button quiet" type="button" data-share="${escapeHtml(post.headline)}" aria-live="polite" hidden>Compartilhar</button></p>
  </div>
</article>
${others.length > 0 ? `<section class="others"><h2>Leia também</h2><ul class="rows">\n${others.map((p) => row(site, p, 2)).join("\n")}\n</ul></section>` : ""}`;
  return page(site, {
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

/** Todas as notícias, com busca e filtro por tema (app.js). Sem JavaScript, vira uma lista por mês. */
export function archivePage(site: Site, posts: BlogPost[]): string {
  const e = escapeHtml;
  const months = new Map<string, BlogPost[]>();
  for (const p of posts) {
    const key = monthName.format(p.date);
    months.set(key, [...(months.get(key) ?? []), p]);
  }
  const item = (p: BlogPost) =>
    `<li data-item="${e(p.summary)}" data-topics="${e(p.topics.join("|"))}">${time(p.date, shortDate)}<div><a href="${path(site, postPath(p))}">${e(p.headline)}</a><span class="from">${e(p.source.name)}</span></div></li>`;
  const sections = [...months].map(
    ([month, list]) => `<section data-group><h2>${month}</h2><ul>\n${list.map(item).join("\n")}\n</ul></section>`,
  );
  const chips = popularTopics(posts).map((t) => `<button class="chip" type="button" data-topic="${e(t)}" aria-pressed="false">${e(t)}</button>`);
  const finder = `<form class="finder" id="busca" role="search" data-finder hidden>
  <label for="q">Buscar notícia</label>
  <input id="q" name="q" type="search" placeholder="Ex: ChatGPT, celular, escola" autocomplete="off" enterkeyhint="search">
  ${chips.length > 0 ? `<div class="topics" role="group" aria-label="Filtrar por tema">${chips.join("")}</div>` : ""}
  <p class="status" data-status role="status"></p>
</form>
<div class="none" data-none hidden><p>Nenhuma notícia com essa busca. Tenta outra palavra ou volta pra lista completa.</p><button class="button" type="button" data-clear>Limpar busca</button></div>`;
  return page(site, {
    title: `Todas as notícias | ${site.name}`,
    description: `Todas as notícias publicadas no ${site.name}, com busca por palavra e por tema.`,
    path: "/noticias/",
    body: `<div class="archive"><h1>Todas as notícias</h1>\n${posts.length > 0 ? finder + sections.join("\n") : "<p>Nenhuma notícia publicada ainda.</p>"}</div>`,
  });
}

export function aboutPage(site: Site): string {
  const name = escapeHtml(site.name);
  return page(site, {
    title: `Sobre | ${site.name}`,
    description: `Como o ${site.name} escolhe e resume as notícias de inteligência artificial.`,
    path: "/sobre/",
    body: `<div class="text about"><h1>Sobre o ${name}</h1>
<p>O ${name} acompanha portais de tecnologia e os blogs oficiais das empresas de inteligência artificial, escolhe as notícias que mais repercutiram e publica um resumo curto em português.</p>
<h2>De onde vêm as notícias</h2>
<p>Nós não apuramos notícias. Cada texto é um resumo próprio do que outra fonte publicou, com o nome dela e o link pra matéria original. Pra saber tudo, leia a fonte.</p>
<h2>Uso de IA</h2>
<p>A seleção e os resumos são feitos com ajuda de inteligência artificial, então podem ter erros. Se algo aqui estiver diferente da matéria original, vale o que está na fonte.</p>
<h2>Os risquinhos ao lado da notícia</h2>
<p>Cada um é um site que deu o mesmo assunto. Quanto mais sites, maior o título na página inicial.</p>
<h2>Imagens</h2>
<p>As fotos são ilustrativas e vêm de bancos de imagens, com o crédito ao lado. Não usamos as fotos das matérias.</p></div>`,
  });
}

export function notFoundPage(site: Site): string {
  return page(site, {
    title: `Página não encontrada | ${site.name}`,
    description: "Página não encontrada.",
    path: "/404.html",
    noindex: true,
    body: `<div class="empty"><h1>Essa página não existe</h1><p>O link pode estar errado ou a notícia saiu do ar. <a href="${path(site, "/")}">Ver as últimas notícias</a></p></div>`,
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
