import { readFileSync } from "node:fs";
import { buildSite } from "../blog/build";
import { toBlogPost, type BlogPost } from "../blog/content";
import { brand } from "../config/brand";
import { env } from "../config/env";
import { getRepo, type PostWithArticle } from "../db";
import { logger } from "../lib/log";

// Gera o blog em out/blog a partir dos posts aprovados. Com --demo usa posts de exemplo, sem banco.
const log = logger("blog");
const OUT = "out/blog";

async function main(): Promise<void> {
  const demo = process.argv.includes("--demo");
  const rows = demo
    ? (JSON.parse(readFileSync("tests/fixtures/blog-posts.json", "utf8")) as PostWithArticle[])
    : await getRepo().approvedPosts();
  const posts = rows.map(toBlogPost).filter((p): p is BlogPost => p !== undefined);
  const { name, handle } = brand();
  buildSite({ url: env().BLOG_URL.replace(/\/$/, ""), name, handle, demo }, posts, OUT);
  log.info(`${posts.length} notícias em ${OUT} (${rows.length - posts.length} de fora: outra editoria ou dado inválido)`);
}

main().catch((err) => {
  log.error("geração do blog falhou", err);
  process.exitCode = 1;
});
