// Mostra o que o bot escolheria agora, sem gerar post: coleta, dá nota e lista as 10 melhores.
import { collect } from "../collect";
import { THEMES } from "../config/themes";
import { rankEligible, scorePool } from "../curate";
import { getRepo } from "../db";

const repo = getRepo();
await collect(repo);
const { scored, cover, bonus } = await scorePool(repo);
const ranked = rankEligible(scored, bonus).slice(0, 10);
console.log("\n=== O que o bot escolheria agora ===");
for (const [i, { article: a, final }] of ranked.entries()) {
  const extra = a.trend_reason ?? `${cover(a)} outras fontes`;
  console.log(`${i + 1}. [${final.toFixed(1)}] ${a.theme ? THEMES[a.theme] : "-"} | ${a.title} (${a.source_name}; ${extra})\n   ${a.url}`);
}
const skills = (await repo.skills()).slice(0, 10);
console.log("\n=== Catálogo de skills (top 10 por estrelas) ===");
for (const s of skills) {
  console.log(`- ${s.full_name}: ${s.stars} estrelas, +${s.stars_growth_7d ?? "?"} em 7d, licença ${s.license ?? "-"} | ${s.summary ?? s.description}\n  instalar: ${s.install_command ?? "(não informado)"}`);
}
