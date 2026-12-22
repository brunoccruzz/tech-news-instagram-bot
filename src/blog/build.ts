import { copyFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { logoSvg } from "../config/brand";
import type { BlogPost } from "./content";
import { aboutPage, archivePage, feedXml, homePage, notFoundPage, postPage, postPath, sitemapXml, type Site } from "./html";

const HERE = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

/** Gera o site inteiro em outDir. Refaz tudo do zero: post removido do banco some do site. */
export function buildSite(site: Site, posts: BlogPost[], outDir: string): void {
  rmSync(outDir, { recursive: true, force: true });
  const write = (file: string, content: string) => {
    const target = join(outDir, file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
  };

  write("index.html", homePage(site, posts));
  write("arquivo/index.html", archivePage(site, posts));
  write("sobre/index.html", aboutPage(site));
  write("404.html", notFoundPage(site));
  for (const post of posts) {
    const others = posts.filter((p) => p !== post).slice(0, 3);
    write(join(postPath(post), "index.html"), postPage(site, post, others));
  }
  write("feed.xml", feedXml(site, posts));
  write("sitemap.xml", sitemapXml(site, posts));
  write("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\n`);
  write("favicon.svg", logoSvg());

  copyFileSync(join(HERE, "styles.css"), join(outDir, "styles.css"));
  copyFileSync(join(HERE, "../../assets/brand/og.png"), join(outDir, "og.png"));
  mkdirSync(join(outDir, "fonts"), { recursive: true });
  for (const font of ["inter", "inter-tight"]) {
    const file = require.resolve(`@fontsource-variable/${font}/files/${font}-latin-wght-normal.woff2`);
    copyFileSync(file, join(outDir, "fonts", `${font}.woff2`));
  }
}
