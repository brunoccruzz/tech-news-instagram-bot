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
