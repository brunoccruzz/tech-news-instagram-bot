import { fetchFeed } from "../collect/rss";

// Testa feeds candidatos antes de entrar em sources.ts: FEED_URLS="url1 url2" npm run check:urls
const urls = (process.env.FEED_URLS ?? "").split(/\s+/).filter(Boolean);
for (const url of urls) {
  try {
    const items = await fetchFeed({ name: url, url, country: "INT", category: "geral" });
    const newest = items.map((i) => i.published_at).sort().at(-1) ?? "-";
    console.log(`OK ${items.length} itens, mais nova ${newest} | ${url}`);
  } catch (err) {
    console.log(`FALHOU ${err instanceof Error ? err.message : err} | ${url}`);
  }
}
