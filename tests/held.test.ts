import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LocalRepo } from "../src/db/local";
import { publishHeld } from "../src/publish/held";

const NOW = new Date("2027-01-02T12:00:00Z");

function repoWith(posts: Record<string, unknown>[]) {
  const file = join(mkdtempSync(join(tmpdir(), "db-")), "db.json");
  const base = { status: "draft", image_urls: ["a.jpg"], check_report: { ok: true }, slides: {}, caption: "", theme: "gemini", created_at: "2027-01-01T22:00:00Z" };
  writeFileSync(file, JSON.stringify({
    articles: posts.map((p, i) => ({ id: `a${i}`, url: `https://x.com/${i}`, title: p.headline, source_name: "X", category: "ia" })),
    posts: posts.map((p, i) => ({ id: `p${i}`, article_id: `a${i}`, ...base, ...p })),
  }));
  return new LocalRepo(file);
}

describe("notícias guardadas", () => {
  it("publica uma por rodada, a mais antiga primeiro", async () => {
    const repo = repoWith([{ headline: "Gemini funciona offline no celular" }, { headline: "Cursor lança editor gratuito", created_at: "2027-01-01T18:00:00Z" }]);
    expect(await publishHeld(repo, 4, NOW)).toBe("p1");
    expect(await publishHeld(repo, 4, NOW)).toBe("p0");
    expect(await publishHeld(repo, 4, NOW)).toBeUndefined();
  });

  it("não publica barrada, incompleta, velha, de hoje ou skill", async () => {
    const repo = repoWith([
      { headline: "Barrada", error: "número não bate" }, { headline: "Falhou", status: "failed" }, { headline: "Rejeitada", status: "rejected" },
      { headline: "Incompleta", image_urls: [] }, { headline: "Velha", created_at: "2026-12-30T12:00:00Z" },
      { headline: "Hoje", created_at: "2027-01-02T11:00:00Z" }, { headline: "Skill", theme: "skills" },
    ]);
    expect(await publishHeld(repo, 4, NOW)).toBeUndefined();
  });

  it("respeita o limite do dia, sem contar skill, e não repete assunto", async () => {
    const at = { site_published_at: "2027-01-02T11:00:00Z", created_at: "2027-01-02T11:00:00Z" };
    const held = { headline: "Gemini funciona offline no celular" };
    expect(await publishHeld(repoWith([held, { headline: "Cursor lança editor", ...at }]), 1, NOW)).toBeUndefined();
    expect(await publishHeld(repoWith([held, { headline: "Skill nova", theme: "skills", ...at }]), 1, NOW)).toBe("p0");
    expect(await publishHeld(repoWith([held, { headline: "Gemini já roda offline no celular", ...at }]), 4, NOW)).toBeUndefined();
  });
});
