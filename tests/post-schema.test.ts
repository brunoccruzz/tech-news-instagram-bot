import { describe, expect, it } from "vitest";
import { validatePostContent } from "../src/write/schema";

const valid = {
  category: "cyber",
  headline: "Vazamento expõe dados de milhões de brasileiros",
  highlight_words: ["milhões de brasileiros"],
  slides: [
    { type: "context", text: "Segundo o BleepingComputer, um banco de dados ficou aberto na internet por semanas." },
    { type: "protect", text: "Troque suas senhas e ative a verificação em duas etapas nos seus apps." },
  ],
  caption: "Seus dados podem estar nessa.\n\nSegundo o site, o banco ficou exposto por semanas.",
  hashtags: ["#ciberseguranca", "#tecnologia", "#vazamento", "#seguranca", "#brasil"],
  image_query: "data center security",
  source: { name: "BleepingComputer", url: "https://www.bleepingcomputer.com/news/x" },
};

describe("validatePostContent", () => {
  it("aceita um post válido", () => {
    expect(validatePostContent(valid).ok).toBe(true);
  });

  it("exige slide de proteção em cyber", () => {
    const r = validatePostContent({ ...valid, slides: [valid.slides[0], valid.slides[0]] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("protect");
  });

  it("não exige slide de proteção fora de cyber", () => {
    expect(validatePostContent({ ...valid, category: "ia", slides: [valid.slides[0], valid.slides[0]] }).ok).toBe(true);
  });

  it("recusa destaque que não está na manchete", () => {
    expect(validatePostContent({ ...valid, highlight_words: ["bilhões"] }).ok).toBe(false);
  });

  it("recusa slide com mais de 45 palavras", () => {
    const long = { type: "context", text: Array(50).fill("palavra").join(" ") };
    expect(validatePostContent({ ...valid, slides: [long, valid.slides[1]] }).ok).toBe(false);
  });

  it("recusa carrossel fora de 2 a 5 slides internos", () => {
    expect(validatePostContent({ ...valid, slides: [valid.slides[1]] }).ok).toBe(false);
    expect(validatePostContent({ ...valid, slides: Array(6).fill(valid.slides[1]) }).ok).toBe(false);
  });

  it("recusa hashtags inválidas ou em quantidade errada", () => {
    expect(validatePostContent({ ...valid, hashtags: ["", ...valid.hashtags.slice(1)] }).ok).toBe(false);
    expect(validatePostContent({ ...valid, hashtags: valid.hashtags.slice(0, 3) }).ok).toBe(false);
  });

  it("recusa campos faltando", () => {
    const { headline: _, ...rest } = valid;
    expect(validatePostContent(rest).ok).toBe(false);
  });
});

describe("regras novas do redator", () => {
  it("aceita slide de impacto", () => {
    const impact = { type: "impact", text: "Na prática, o recurso muda a forma como você usa o assistente no dia a dia." };
    expect(validatePostContent({ ...valid, category: "ia", slides: [valid.slides[0], impact] }).ok).toBe(true);
  });

  it("recusa manchete longa demais", () => {
    const headline = "Vazamento expõe dados de milhões de brasileiros em ataque a empresa grande de tecnologia hoje";
    expect(validatePostContent({ ...valid, headline }).ok).toBe(false);
  });
});

describe("normalizeHashtag", () => {
  it("corrige hashtag sem #, com acento e espaço", async () => {
    const { normalizeHashtag } = await import("../src/write/schema");
    expect(normalizeHashtag("Inteligência Artificial")).toBe("#inteligenciaartificial");
    expect(normalizeHashtag("#IA")).toBe("#ia");
  });
});
