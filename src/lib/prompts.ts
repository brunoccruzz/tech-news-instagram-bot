import { readFileSync } from "node:fs";
import { join } from "node:path";

/** Lê prompts/<nome>.md e troca {{variavel}} pelos valores. */
export function loadPrompt(name: string, vars: Record<string, string> = {}): string {
  const text = readFileSync(join(process.cwd(), "prompts", `${name}.md`), "utf8");
  return text.replace(/\{\{(\w+)\}\}/g, (match, key: string) => vars[key] ?? match);
}
