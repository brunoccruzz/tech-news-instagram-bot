import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { AREAS, type Area } from "../config/areas";
import { BLOG_THEME } from "../config/brand";
import { THEME_SLUGS } from "../config/themes";
import type { SkillRow } from "../db/types";
import { mostCovered, relatedPosts, skillCatalog, type BlogPost } from "./content";
import { aboutPage, archivePage, feedXml, GUIDE_PATH, homePage, notFoundPage, postPage, postPath, sitemapXml, skillPath, skillsPage, type Site } from "./html";
import { GUIDES, guidePage, guidePath, guidesPage, GUIDES_PATH } from "./guides";
import { installGuidePage, skillPage } from "./skill-pages";

const HERE = dirname(fileURLToPath(import.meta.url));
/** Os mesmos SVGs dos posts: a marca tem um lugar só. */
const BRAND_SVG = join(HERE, "../render/assets");
const require = createRequire(import.meta.url);

/** Cores e fonte da marca, no começo do styles.css. */
function themeCss(): string {
  const { colors, dark, font } = BLOG_THEME;
  const vars = (list: Record<string, string>) => Object.entries(list).map(([name, value]) => `--${name}: ${value};`).join(" ");
  const darkVars = `color-scheme: dark; --is-dark: block; --is-light: none; ${vars(dark)}`;
  return (
    `@font-face { font-family: "${font.family}"; src: url("font.woff2") format("woff2"); font-weight: 100 900; font-stretch: 62% 125%; font-display: swap; }\n` +
    `:root { color-scheme: light; --is-dark: none; --is-light: block; ${vars(colors)} --font: "${font.family}", "Arial Narrow", system-ui, sans-serif; }\n` +
    // Sem escolha guardada vale o tema do aparelho; a escolha da pessoa ganha dos dois lados
    `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { ${darkVars} } }\n` +
    `:root[data-theme="dark"] { ${darkVars} }\n`
  );
}

/** Gera o site inteiro em outDir. Refaz tudo do zero: post removido do banco some do site. */
export function buildSite(base: Site, posts: BlogPost[], outDir: string, skillRows: SkillRow[] = []): void {
  // Só as recentes: "Mais comentadas" não pode ficar presa numa notícia velha
  const news = posts.filter((p) => !p.skill);
  const recent = news.slice(0, 30);
  const catalog = skillCatalog(skillRows, posts, base.now);
  // Área sem skill e tema sem notícia não aparecem no menu nem nos filtros
  const areas = (Object.keys(AREAS) as Area[]).filter((area) => catalog.some((s) => s.area === area));
  const themes = THEME_SLUGS.filter((theme) => theme !== "skills" && news.some((p) => p.theme === theme));
  const site: Site = { ...base, areas, themes };
  const skillPosts = catalog.flatMap((s) => s.post ?? []);
  rmSync(outDir, { recursive: true, force: true });
  const write = (file: string, content: string) => {
    const target = join(outDir, file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
  };

  write("index.html", homePage(site, news, catalog));
  write("noticias/index.html", archivePage(site, news));
  write("skills/index.html", skillsPage(site, catalog));
  write("sobre/index.html", aboutPage(site));
  write("404.html", notFoundPage(site));
  for (const post of posts) {
    const others = post.skill ? skillPosts.filter((p) => p !== post).slice(0, 3) : relatedPosts(post, news);
    const top = mostCovered(recent.filter((p) => p !== post && !others.includes(p)), 5);
    write(join(postPath(post), "index.html"), postPage(site, post, others, top));
  }
  for (const skill of catalog.filter((s) => s.slug)) {
    const others = catalog.filter((s) => s !== skill && s.area === skill.area).slice(0, 3);
    write(join(skillPath(skill), "index.html"), skillPage(site, skill, others));
  }
  write(join(GUIDE_PATH, "index.html"), installGuidePage(site));
  write(join(GUIDES_PATH, "index.html"), guidesPage(site));
  for (const g of GUIDES) write(join(guidePath(g), "index.html"), guidePage(site, g));
  write("feed.xml", feedXml(site, posts));
  write("sitemap.xml", sitemapXml(site, posts, catalog));
  write("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\n`);
  write("styles.css", themeCss() + readFileSync(join(HERE, "styles.css"), "utf8"));
  copyFileSync(join(HERE, "app.js"), join(outDir, "app.js"));
  copyFileSync(join(HERE, "../../assets/brand/og.png"), join(outDir, "og.png"));
  copyFileSync(join(BRAND_SVG, "simbolo-pequeno.svg"), join(outDir, "favicon.svg"));
  for (const file of ["logotipo.svg", "logotipo-escuro.svg", "grifo-amarelo.svg", "grifo-rosa.svg"]) {
    copyFileSync(join(BRAND_SVG, file), join(outDir, file));
  }
  copyFileSync(require.resolve(BLOG_THEME.font.file), join(outDir, "font.woff2"));
}
