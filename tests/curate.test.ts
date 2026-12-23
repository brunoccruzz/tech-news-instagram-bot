import { describe, expect, it } from "vitest";
import { pickArticle, startOfDayBrt } from "../src/curate";
import type { Article } from "../src/db/types";

const art = (id: string, score: number, country: "BR" | "INT", category: Article["category"] = "ia"): Article => ({
  id, url: `https://x.com/${id}`, title: id, summary: "", source_name: "X", source_country: country,
  category, published_at: new Date().toISOString(), status: "new", score, theme: "claude",
});

describe("pickArticle", () => {
  const list = [art("gringa", 9, "INT"), art("br", 8, "BR"), art("fraca", 4, "BR")];

  it("prefere a BR quando está perto da melhor e ainda não teve BR hoje", () => {
    expect(pickArticle(list, { hadBrToday: false })?.id).toBe("br");
  });

  it("pega a melhor se já teve BR hoje", () => {
    expect(pickArticle(list, { hadBrToday: true })?.id).toBe("gringa");
  });

  it("não troca por BR quando ela está bem abaixo", () => {
    const far = [art("gringa", 10, "INT"), art("br", 6, "BR")];
    expect(pickArticle(far, { hadBrToday: false })?.id).toBe("gringa");
  });

  it("só posta IA", () => {
    const mixed = [art("cyber", 10, "INT", "cyber"), art("ia", 7, "INT")];
    expect(pickArticle(mixed, { hadBrToday: true })?.id).toBe("ia");
  });

  it("repercussão desempata a favor da notícia mais comentada", () => {
    const two = [art("sozinha", 9, "INT"), art("bombada", 8, "INT")];
    const bonus = (a: Article) => (a.id === "bombada" ? 2 : 0);
    expect(pickArticle(two, { hadBrToday: true, bonus })?.id).toBe("bombada");
  });

  it("não posta nada com nota baixa", () => {
    expect(pickArticle([art("fraca", 5, "INT")], { hadBrToday: true })).toBeUndefined();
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

describe("temas", () => {
  it("não posta item sem tema", () => {
    const list = [{ ...art("outro", 10, "INT"), theme: null }, art("claude", 7, "INT")];
    expect(pickArticle(list, { hadBrToday: true })?.id).toBe("claude");
  });
});

import { sameStory } from "../src/curate/coverage";
import { withSlug } from "../src/curate";

describe("withSlug", () => {
  it("acha o mesmo lançamento pelo link mesmo com título em outra língua", () => {
    const a = { title: "Anthropic debuts new models with controversial restrictions", url: "https://theverge.com/ai/1060317/claude-opus-sonnet-5-6-ai-restrictions" };
    expect(sameStory(withSlug(a), "Anthropic lança Claude Opus 5.6 e Sonnet 5.6 com IA 3D")).toBe(true);
  });
});

describe("pickArticle: frescor", () => {
  const now = new Date("2026-12-23T12:00:00Z");
  const at = (id: string, score: number, hoursOld: number): Article => ({
    ...art(id, score, "INT"),
    published_at: new Date(now.getTime() - hoursOld * 3600_000).toISOString(),
  });

  it("prefere a das últimas 24h mesmo com nota menor", () => {
    expect(pickArticle([at("velha", 10, 36), at("nova", 7, 5)], { hadBrToday: true, now })?.id).toBe("nova");
  });

  it("vai até 48h quando não há nada bom nas últimas 24h", () => {
    expect(pickArticle([at("velha", 9, 36), at("nova-fraca", 4, 5)], { hadBrToday: true, now })?.id).toBe("velha");
  });
});
