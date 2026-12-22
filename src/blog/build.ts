import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { BLOG_THEME } from "../config/brand";
import { relatedPosts, type BlogPost } from "./content";
import { aboutPage, archivePage, feedXml, homePage, notFoundPage, postPage, postPath, sitemapXml, type Site } from "./html";

const HERE = dirname(fileURLToPath(import.meta.url));
const BRAND = join(HERE, "../../assets/brand");
const require = createRequire(import.meta.url);

/** Cores e fonte da marca, no começo do styles.css. */
function themeCss(): string {
  const { colors, font } = BLOG_THEME;
  const vars = Object.entries(colors).map(([name, value]) => `--${name}: ${value};`);
  return (
    `@font-face { font-family: "${font.family}"; src: url("font.woff2") format("woff2"); font-weight: 100 900; font-stretch: 62% 125%; font-display: swap; }\n` +
    `:root { ${vars.join(" ")} --font: "${font.family}", "Arial Narrow", system-ui, sans-serif; }\n`
  );
}

/** Gera o site inteiro em outDir. Refaz tudo do zero: post removido do banco some do site. */
export function buildSite(site: Site, posts: BlogPost[], outDir: string): void {
  rmSync(outDir, { recursive: true, force: true });
  const write = (file: string, content: string) => {
    const target = join(outDir, file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
  };

  write("index.html", homePage(site, posts));
  write("noticias/index.html", archivePage(site, posts));
  write("sobre/index.html", aboutPage(site));
  write("404.html", notFoundPage(site));
  for (const post of posts) {
    const others = relatedPosts(post, posts);
    write(join(postPath(post), "index.html"), postPage(site, post, others));
  }
  write("feed.xml", feedXml(site, posts));
  write("sitemap.xml", sitemapXml(site, posts));
  write("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\n`);
  write("styles.css", themeCss() + readFileSync(join(HERE, "styles.css"), "utf8"));
  copyFileSync(join(HERE, "app.js"), join(outDir, "app.js"));
  copyFileSync(join(BRAND, "og.png"), join(outDir, "og.png"));
  copyFileSync(join(BRAND, "blog/simbolo-pequeno.svg"), join(outDir, "favicon.svg"));
  for (const file of ["logotipo.svg", "grifo-amarelo.svg", "grifo-rosa.svg"]) {
    copyFileSync(join(BRAND, "blog", file), join(outDir, file));
  }
  copyFileSync(require.resolve(BLOG_THEME.font.file), join(outDir, "font.woff2"));
}
