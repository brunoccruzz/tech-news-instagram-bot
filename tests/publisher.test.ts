import { describe, expect, it } from "vitest";
import { accordingTo, publisherName } from "../src/config/publisher";

describe("publisher", () => {
  it("feed do Claude vira Anthropic e portal ganha o artigo certo", () => {
    expect(publisherName("Claude Changelog")).toBe("Anthropic");
    expect(accordingTo("Claude")).toBe("segundo a Anthropic");
    expect(accordingTo("Tecnoblog")).toBe("segundo o Tecnoblog");
    expect(accordingTo("g1 Tecnologia")).toBe("segundo o g1");
  });
});
