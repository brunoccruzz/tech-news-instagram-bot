import { describe, expect, it } from "vitest";
import { dedupe, isDuplicate, normalizeUrl, titleSimilarity } from "../src/collect/dedup";

describe("normalizeUrl", () => {
  it("remove utm, fragmento, www e barra final", () => {
    expect(normalizeUrl("https://www.site.com/noticia/?utm_source=rss&id=3#top")).toBe("https://site.com/noticia?id=3");
    expect(normalizeUrl("https://site.com/noticia/")).toBe("https://site.com/noticia");
  });
});

describe("titleSimilarity", () => {
  it("ignora acento, caixa e pontuação", () => {
    expect(titleSimilarity("Vazamento expõe dados!", "vazamento EXPOE dados")).toBe(1);
  });

  it("dá nota alta pra mesma notícia em sites diferentes", () => {
    const a = "NVIDIA anuncia nova GPU RTX 6090 com 48 GB de memória";
    const b = "Nvidia anuncia GPU RTX 6090 com 48 GB";
    expect(titleSimilarity(a, b)).toBeGreaterThanOrEqual(0.6);
  });

  it("dá nota baixa pra notícias diferentes", () => {
    expect(titleSimilarity("Apple lança iPhone dobrável", "Google atualiza Gemini com novo modelo")).toBeLessThan(0.2);
  });
});

describe("dedupe", () => {
  const item = (url: string, title: string) => ({ url, title });

  it("remove duplicadas por URL e por título, mantendo a primeira", () => {
    const items = [
      item("https://a.com/1", "OpenAI lança GPT-6 para todos os usuários"),
      item("https://a.com/1?utm_source=x", "Título qualquer"),
      item("https://b.com/2", "OpenAI lança o GPT-6 para todos usuários"),
      item("https://c.com/3", "Falha crítica no Windows é corrigida"),
    ];
    expect(dedupe(items).map((i) => i.url)).toEqual(["https://a.com/1", "https://c.com/3"]);
  });

  it("descarta o que já está no banco", () => {
    const known = [item("https://x.com/velha", "Falha crítica no Windows é corrigida")];
    expect(isDuplicate(item("https://y.com/nova", "Falha crítica no Windows é corrigida pela Microsoft"), known)).toBe(true);
    expect(dedupe([item("https://z.com/1", "Meta lança novo óculos")], known)).toHaveLength(1);
  });
});
