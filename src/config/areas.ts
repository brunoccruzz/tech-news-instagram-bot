// Áreas das skills (filtro da aba Skills do site). O blog (PR 1) lê o mesmo arquivo: manter igual.
export const AREAS = {
  codigo: "Programação",
  design: "Design",
  marketing: "Marketing",
  pesquisa: "Pesquisa",
  texto: "Texto",
  estudo: "Estudo",
  dados: "Dados",
  produtividade: "Produtividade",
  outros: "Outros",
} as const;

export type Area = keyof typeof AREAS;

export function toArea(v: unknown): Area {
  return typeof v === "string" && v in AREAS ? (v as Area) : "outros";
}
