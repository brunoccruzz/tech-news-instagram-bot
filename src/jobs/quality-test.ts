// Teste de qualidade do blog automático, SEM publicar nada: pega notícias reais recentes,
// passa pelo fluxo completo (lê a fonte, escreve, checa, escolhe foto) e imprime o placar e o JSON
// no formato dos posts pro site mostrar no localhost.
// Uso: TEST_LIMIT=18 TEST_SINCE_HOURS=96 TEST_SKIP="url1,url2" npm run quality:test
import { randomUUID } from "node:crypto";
import { hoursAgo } from "../collect";
import { sameStory } from "../curate/coverage";
import { withSlug } from "../curate";
import { isDenied } from "../collect/skills";
import { getRepo } from "../db";
import type { Article } from "../db/types";
import { logger } from "../lib/log";
import { draftNews } from "../news";
import { buildCaption } from "../write/caption";

const log = logger("quality-test");
const LIMIT = Number(process.env.TEST_LIMIT ?? 18);
const SKIP = new Set((process.env.TEST_SKIP ?? "").split(",").map((s) => s.trim()).filter(Boolean));
const THEMES_FIRST = (process.env.TEST_THEMES ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const repo = getRepo();

// Uma por assunto: a de nota mais alta de cada história
const all = await repo.themedArticles(hoursAgo(Number(process.env.TEST_SINCE_HOURS ?? 96)), 200);
// TEST_THEMES="gemini,codigo": esses temas vêm primeiro, o resto completa
const pool = [...all.filter((a) => a.theme && THEMES_FIRST.includes(a.theme)), ...all.filter((a) => !a.theme || !THEMES_FIRST.includes(a.theme))];
const picked: Article[] = [];
for (const a of pool) {
  const repoName = a.theme === "skills" ? a.url.replace(/^https:\/\/github\.com\//, "") : "";
  if (repoName && isDenied({ full_name: repoName, description: a.summary ?? null })) continue;
  if (SKIP.has(a.url) || picked.some((p) => sameStory(p.title, a.title) || sameStory(withSlug(p), withSlug(a)))) continue;
  picked.push(a);
  if (picked.length >= LIMIT) break;
}
log.info(`${picked.length} notícias no teste (de ${pool.length} candidatas)`);

const rows: unknown[] = [];
const board: string[] = [];
for (const [i, article] of picked.entries()) {
  try {
    const d = await draftNews(repo, article);
    const verdict = !d.report.source_read ? "BARRADA (fonte)" : d.ok ? "PASSOU" : "REPROVADA (checagem)";
    board.push(`${i + 1}. ${verdict} | ${article.source_name} | ${article.title} | foto: ${d.photo?.kind ?? "-"} | ${d.blocked ?? ""}`);
    if (d.post) {
      rows.push({
        id: randomUUID(),
        created_at: new Date().toISOString(),
        status: d.ok ? "approved" : "failed",
        headline: d.post.headline,
        caption: buildCaption(d.post),
        theme: article.theme ?? null,
        slides: { ...d.post, source_count: d.sourceCount, photo: d.photo?.url ? { url: d.photo.url, credit: d.photo.credit, kind: d.photo.kind } : undefined },
        check_report: d.report,
        error: d.blocked ?? null,
        article: { category: article.category, source_name: article.source_name, url: article.url, title: article.title },
        // Pro revisor humano: trecho da fonte usada
        _source_excerpt: d.sourceText?.slice(0, 2500),
      });
    }
  } catch (err) {
    board.push(`${i + 1}. ERRO | ${article.source_name} | ${article.title} | ${err instanceof Error ? err.message : err}`);
  }
}
console.log("\n=== PLACAR ===\n" + board.join("\n"));
console.log("\n=== JSON-INICIO ===\n" + JSON.stringify(rows) + "\n=== JSON-FIM ===");
