/** Ferramentas do filtro "Funciona com" da aba Skills. O texto vem do repositório, em skills.works_with. */
export const TOOLS = {
  "claude-code": ["Claude Code", /^claude code$/i],
  claude: ["Claude (app)", /^claude( desktop| cowork)?$/i],
  codex: ["Codex", /^codex/i],
  cursor: ["Cursor", /^cursor/i],
  copilot: ["Copilot", /copilot/i],
  gemini: ["Gemini", /^gemini/i],
} as const satisfies Record<string, readonly [label: string, pattern: RegExp]>;

export const toolList = Object.entries(TOOLS).map(([slug, [label]]): [string, string] => [slug, label]);

/** Slugs das ferramentas em que a skill funciona. Vazio quando o repositório não informa. */
export function toolSlugs(worksWith: string[]): string[] {
  return Object.entries(TOOLS)
    .filter(([, [, pattern]]) => worksWith.some((name) => pattern.test(name.trim())))
    .map(([slug]) => slug);
}
