import { describe, expect, it } from "vitest";
import { isLatin, rankSkills, toArticle, type RepoInfo } from "../src/collect/skills";
import { addReading, extractInstall, growth7d } from "../src/skills/catalog";

const now = new Date("2026-12-22T12:00:00Z");
const repo = (name: string, stars: number, daysOld: number, extra: Partial<RepoInfo> = {}): RepoInfo => ({
  full_name: `dono/${name}`, html_url: `https://github.com/dono/${name}`, description: "A Claude skill that does things",
  stargazers_count: stars, created_at: new Date(now.getTime() - daysOld * 86_400_000).toISOString(),
  license: { spdx_id: "MIT" }, ...extra,
});

describe("skills em alta", () => {
  it("ordena por estrelas por dia e filtra o que não serve", () => {
    const list = rankSkills([
      repo("lenta", 3000, 30), repo("rapida", 1500, 3), repo("velha", 9000, 90),
      repo("sem-licenca", 5000, 2, { license: null }), repo("fork", 5000, 2, { fork: true }),
      repo("pequena", 100, 1), repo("chinesa", 5000, 2, { description: "代码生成视频技能包" }),
    ], now);
    expect(list.map((r) => r.full_name)).toEqual(["dono/rapida", "dono/lenta"]);
  });

  it("vira candidata com tema skills, categoria ia e motivo", () => {
    const a = toArticle(repo("x", 1500, 3), now);
    expect(a.theme).toBe("skills");
    expect(a.category).toBe("ia");
    expect(a.trend_reason).toContain("1.500 estrelas");
    expect(a.url.startsWith("https://")).toBe(true);
  });

  it("reconhece alfabeto latino", () => {
    expect(isLatin("Skill para criar ícones")).toBe(true);
    expect(isLatin("技能包")).toBe(false);
  });
});

describe("catálogo", () => {
  it("guarda uma leitura a cada 12h", () => {
    const h1 = addReading([], 100, now);
    const h2 = addReading(h1, 150, new Date(now.getTime() + 3600_000));
    expect(h2).toHaveLength(1);
    expect(h2[0]!.stars).toBe(150);
    expect(addReading(h2, 200, new Date(now.getTime() + 13 * 3600_000))).toHaveLength(2);
  });

  it("calcula crescimento em 7 dias", () => {
    const old = new Date(now.getTime() - 8 * 86_400_000).toISOString();
    const created = new Date(now.getTime() - 20 * 86_400_000).toISOString();
    expect(growth7d([{ at: old, stars: 1000 }], 1800, created, now)).toBe(800);
    expect(growth7d([], 1800, created, now)).toBeNull();
    expect(growth7d([], 500, new Date(now.getTime() - 2 * 86_400_000).toISOString(), now)).toBe(500);
  });

  it("só pega comando de instalar que está no README", () => {
    expect(extractInstall("Run:\n```\n/plugin marketplace add dono/x\n```")).toBe("/plugin marketplace add dono/x");
    expect(extractInstall("npx skills add dono/x")).toBe("npx skills add dono/x");
    expect(extractInstall("Just copy the folder.")).toBeNull();
  });
});

import { isSkillRepo } from "../src/collect/skills";

describe("isSkillRepo", () => {
  it("descarta listas awesome e repositórios que não falam de skill", () => {
    expect(isSkillRepo(repo("awesome-gpt-skills", 1000, 3))).toBe(false);
    expect(isSkillRepo(repo("prompt-guide", 1000, 3, { description: "A practical prompt guide" }))).toBe(false);
    expect(isSkillRepo(repo("icon-design", 1000, 3, { description: "One icon skill for Claude Code" }))).toBe(true);
  });
});
