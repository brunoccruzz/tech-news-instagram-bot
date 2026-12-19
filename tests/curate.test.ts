import { describe, expect, it } from "vitest";
import { pickArticle, startOfDayBrt } from "../src/curate";
import type { Article } from "../src/db/types";

const art = (id: string, score: number, country: "BR" | "INT"): Article => ({
  id, url: `https://x.com/${id}`, title: id, summary: "", source_name: "X", source_country: country,
  category: "geral", published_at: new Date().toISOString(), status: "new", score,
});

describe("pickArticle", () => {
  const list = [art("gringa", 9, "INT"), art("br", 8, "BR"), art("fraca", 4, "BR")];

  it("prefere a BR quando está perto da melhor e ainda não teve BR hoje", () => {
    expect(pickArticle(list, { hadBrToday: false, lastRunOfDay: false })?.id).toBe("br");
  });

  it("pega a melhor se já teve BR hoje", () => {
    expect(pickArticle(list, { hadBrToday: true, lastRunOfDay: false })?.id).toBe("gringa");
  });

  it("força BR na última rodada do dia", () => {
    const far = [art("gringa", 10, "INT"), art("br", 6, "BR")];
    expect(pickArticle(far, { hadBrToday: false, lastRunOfDay: false })?.id).toBe("gringa");
    expect(pickArticle(far, { hadBrToday: false, lastRunOfDay: true })?.id).toBe("br");
  });

  it("não posta nada com nota baixa", () => {
    expect(pickArticle([art("fraca", 5, "INT")], { hadBrToday: true, lastRunOfDay: false })).toBeUndefined();
  });
});

describe("startOfDayBrt", () => {
  it("usa a meia-noite de Brasília", () => {
    expect(startOfDayBrt(new Date("2026-12-19T02:00:00Z"))).toBe("2026-12-18T03:00:00.000Z");
    expect(startOfDayBrt(new Date("2026-12-19T15:00:00Z"))).toBe("2026-12-19T03:00:00.000Z");
  });
});

describe("pickCandidates", () => {
  it("limita notícias por fonte", async () => {
    const { pickCandidates } = await import("../src/curate");
    const many = Array.from({ length: 10 }, (_, i) => ({ ...art(`n${i}`, 0, "BR"), source_name: "Grande", score: null }));
    const other = { ...art("outra", 0, "BR"), source_name: "Pequena", score: null };
    const picked = pickCandidates([...many, other], 30, 4);
    expect(picked.filter((a) => a.source_name === "Grande")).toHaveLength(4);
    expect(picked.map((a) => a.id)).toContain("outra");
  });
});
