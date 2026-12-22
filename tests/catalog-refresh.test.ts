import { afterEach, describe, expect, it, vi } from "vitest";
import type { Repo, SkillRow } from "../src/db/types";
import { refreshStale } from "../src/skills/catalog";

const now = new Date("2026-12-22T12:00:00Z");
const row = (full_name: string, stars: number): SkillRow => ({
  full_name, name: full_name.split("/")[1]!, summary: "x", purpose: "y", description: "d",
  repo_url: `https://github.com/${full_name}`, stars, stars_checked_at: "2026-12-10T12:00:00Z",
  stars_growth_7d: null, star_history: [{ at: "2026-12-10T12:00:00Z", stars }], install_command: null,
  license: "MIT", repo_created_at: "2026-11-01T00:00:00Z", first_seen_at: "2026-12-10T12:00:00Z",
});

function fakeRepo(rows: SkillRow[]) {
  const patches = new Map<string, Partial<SkillRow>>();
  const repo = {
    staleSkills: async () => rows,
    updateSkill: async (name: string, p: Partial<SkillRow>) => void patches.set(name, p),
  } as unknown as Repo;
  return { repo, patches };
}

afterEach(() => vi.unstubAllGlobals());

describe("releitura das skills antigas", () => {
  it("atualiza estrelas e marca removed_at quando o repositório some, sem tocar first_seen_at", async () => {
    vi.stubGlobal("fetch", async (url: string) =>
      url.endsWith("viva")
        ? new Response(JSON.stringify({ full_name: "a/viva", stargazers_count: 1500, description: "nova", license: { spdx_id: "MIT" } }))
        : new Response("not found", { status: 404 }),
    );
    const { repo, patches } = fakeRepo([row("a/viva", 1000), row("a/sumiu", 800)]);
    const r = await refreshStale(repo, 40, now);
    expect(r).toEqual({ updated: 1, removed: 1 });
    expect(patches.get("a/viva")).toMatchObject({ stars: 1500, stars_growth_7d: 500, stars_checked_at: now.toISOString() });
    expect(patches.get("a/viva")).not.toHaveProperty("first_seen_at");
    expect(patches.get("a/sumiu")).toEqual({ removed_at: now.toISOString() });
  });
});
