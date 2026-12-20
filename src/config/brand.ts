import { env } from "./env";
import type { Category } from "./sources";

// Cores provisórias das editorias (seção 1 do CLAUDE.md)
export const CATEGORY_COLOR: Record<Category, string> = {
  ia: "#8b5cf6",
  cyber: "#ef4444",
  hardware: "#22c55e",
  geral: "#3b82f6",
};

export function brand() {
  const { PROFILE_NAME, PROFILE_HANDLE } = env();
  const handle = PROFILE_HANDLE.startsWith("@") || PROFILE_HANDLE.startsWith("{{") ? PROFILE_HANDLE : `@${PROFILE_HANDLE}`;
  const logo = PROFILE_NAME.startsWith("{{") ? "N" : PROFILE_NAME.trim().charAt(0).toUpperCase();
  return { name: PROFILE_NAME, handle, logo };
}
