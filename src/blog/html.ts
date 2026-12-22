import { BLOG_THEME, logoSvg, wordmark } from "../config/brand";
import { escapeHtml, truncate } from "../lib/text";
import { highlight } from "../render/html";
import { photoUrl, type BlogPost } from "./content";

export interface Site {
  /** Endereço público, sem barra no fim. */
  url: string;
  name: string;
  handle: string;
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

/** Arte da marca pra notícia sem foto: o sinal do logo ampliado, variando a cor e a posição por post. */
function artwork(post: BlogPost): string {
  const n = parseInt(post.id.replace(/\D/g, "").slice(0, 6) || "0", 10);
  const tone = ["ink", "orange", "sand"][n % 3];
  const spot = ["a", "b", "c", "d"][Math.floor(n / 3) % 4];
  const color = tone === "orange" ? BLOG_THEME.colors.ink : BLOG_THEME.colors.accent;
  return `<div class="art art-${tone} art-${spot}">${logoSvg(color, 400)}</div>`;
}

function media(post: BlogPost, width: number, height: number, eager = false): string {
  if (!post.photo) return artwork(post);
  const src = (w: number) => escapeHtml(photoUrl(post.photo!.url, w, Math.round((w * height) / width)));
  const loading = eager ? 'fetchpriority="high"' : 'loading="lazy"';
  return `<img src="${src(width)}" width="${width}" height="${height}" alt="" ${loading}>`;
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
<link rel="preload" href="${path(site, "/fonts/title.woff2")}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${path(site, "/styles.css")}">
${o.jsonLd ? `<script type="application/ld+json">${JSON.stringify(o.jsonLd).replace(/</g, "\\u003c")}</script>` : ""}
</head>
<body>
<a class="skip" href="#conteudo">Pular para o conteúdo</a>
<header class="site-header wrap">
  <a class="brand" href="${path(site, "/")}">${logoSvg(undefined, 44)}<span>${wordmark(site.name)}</span></a>
  <nav aria-label="Principal"><a href="${path(site, "/arquivo/")}">Arquivo</a><a href="${path(site, "/sobre/")}">Sobre</a></nav>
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
  return `<p class="meta">${time(post.date, shortDate)}<span>Fonte: ${escapeHtml(post.source.name)}</span></p>`;
}

function card(site: Site, post: BlogPost): string {
  return `<article class="card">
  <div class="media">${media(post, 640, 400)}</div>
  <h2><a href="${path(site, postPath(post))}">${escapeHtml(post.headline)}</a></h2>
  <p>${escapeHtml(truncate(post.summary, 150))}</p>
  ${meta(post)}
</article>`;
}

export function homePage(site: Site, posts: BlogPost[]): string {
  const [lead, ...rest] = posts.slice(0, HOME_LIMIT);
  const body = lead
    ? `<h1 class="sr-only">${escapeHtml(site.name)}: ${TAGLINE}</h1>
<article class="lead">
  <div class="lead-text">
    <h2><a href="${path(site, postPath(lead))}">${highlight(lead.headline, lead.highlightWords)}</a></h2>
    <p>${escapeHtml(lead.summary)}</p>
    ${meta(lead)}
  </div>
  <div class="media">${media(lead, 1120, 840, true)}</div>
</article>
${rest.length > 0 ? `<div class="grid">\n${rest.map((p) => card(site, p)).join("\n")}\n</div>` : ""}
${posts.length > HOME_LIMIT ? `<p class="more"><a href="${path(site, "/arquivo/")}">Ver todas as notícias</a></p>` : ""}`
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
  const box = (title: string, texts: string[]) =>
    texts.length > 0 ? `<section class="box"><h2>${title}</h2>\n${paragraphs(texts)}\n</section>` : "";
  const image = post.photo && photoUrl(post.photo.url, 1200, 630);
  const url = `${site.url}${postPath(post)}`;
  const body = `<article class="story">
  <header>
    <h1>${highlight(post.headline, post.highlightWords)}</h1>
    <p class="summary">${escapeHtml(post.summary)}</p>
    <p class="meta">${time(post.date)}<span>Fonte: <a href="${escapeHtml(post.source.url)}" rel="noopener">${escapeHtml(post.source.name)}</a></span></p>
  </header>
  <figure>${media(post, 1120, 630, true)}${post.photo ? `<figcaption>${escapeHtml(post.photo.credit)}. Imagem ilustrativa.</figcaption>` : ""}</figure>
  <div class="text">
${paragraphs(post.context)}
${box("Por que isso importa", post.impact)}
${box("Como se proteger", post.protect)}
    <p class="source"><a href="${escapeHtml(post.source.url)}" rel="noopener">Ler a matéria completa em ${escapeHtml(post.source.name)}</a></p>
  </div>
</article>
${others.length > 0 ? `<section class="others"><h2>Mais notícias</h2><div class="grid">\n${others.map((p) => card(site, p)).join("\n")}\n</div></section>` : ""}`;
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

export function archivePage(site: Site, posts: BlogPost[]): string {
  const months = new Map<string, BlogPost[]>();
  for (const p of posts) {
    const key = monthName.format(p.date);
    months.set(key, [...(months.get(key) ?? []), p]);
  }
  const sections = [...months].map(
    ([month, list]) => `<section><h2>${month}</h2><ul>
${list.map((p) => `<li>${time(p.date, shortDate)}<a href="${path(site, postPath(p))}">${escapeHtml(p.headline)}</a></li>`).join("\n")}
</ul></section>`,
  );
  return page(site, {
    title: `Arquivo | ${site.name}`,
    description: `Todas as notícias publicadas no ${site.name}.`,
    path: "/arquivo/",
    body: `<div class="archive"><h1>Arquivo</h1>\n${sections.join("\n") || "<p>Nenhuma notícia publicada ainda.</p>"}</div>`,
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
    ...["/", "/arquivo/", "/sobre/"].map((p) => `<url><loc>${escapeHtml(site.url + p)}</loc></url>`),
    ...posts.map((p) => `<url><loc>${escapeHtml(site.url + postPath(p))}</loc><lastmod>${p.date.toISOString()}</lastmod></url>`),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}
