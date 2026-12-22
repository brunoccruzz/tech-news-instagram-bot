// Skills do Claude em alta no GitHub: repositórios novos de skills ganhando estrelas rápido.
// Não sai em portal nenhum, então o sinal de "bombando" é a velocidade de estrelas, não o número de fontes.
import { env } from "../config/env";
import type { Article } from "../db/types";
import { fetchWithRetry } from "../lib/http";
import { logger } from "../lib/log";
import { truncate } from "../lib/text";

const log = logger("skills");

/** Repositório criado há no máximo isso entra como "novo". */
export const MAX_AGE_DAYS = 30;
export const MIN_STARS = 300;
/** Quantas entram no catálogo por rodada e quantas viram candidatas a post. */
export const MAX_CATALOG = 15;
export const MAX_SKILLS = 5;

const QUERIES = [
  "topic:claude-skills",
  "topic:agent-skills",
  "topic:claude-code-skills",
  "claude skill in:name,description",
];

export interface RepoInfo {
  full_name: string;
  html_url: string;
  description: string | null;
  stargazers_count: number;
  created_at: string;
  topics?: string[];
  archived?: boolean;
  fork?: boolean;
  license?: { spdx_id?: string | null } | null;
}

/** Licença declarada e reconhecida pelo GitHub. */
export function licenseId(repo: RepoInfo): string | null {
  const id = repo.license?.spdx_id;
  return id && id !== "NOASSERTION" ? id : null;
}

/** Repositório de skill de verdade: cita "skill" e não é lista "awesome" nem coleção de prompts. */
export function isSkillRepo(r: RepoInfo): boolean {
  const name = r.full_name.split("/")[1] ?? "";
  if (/^awesome/i.test(name)) return false;
  const text = `${name} ${r.description ?? ""} ${(r.topics ?? []).join(" ")}`.toLowerCase();
  return /skill/.test(text);
}

/** Descrição em alfabeto latino (português/inglês): o público é brasileiro. */
export function isLatin(text: string): boolean {
  const letters = text.replace(/[^\p{L}]/gu, "");
  if (letters.length === 0) return false;
  const latin = letters.replace(/[^\p{Script=Latin}]/gu, "");
  return latin.length / letters.length >= 0.8;
}

export function ageDays(createdAt: string, now = new Date()): number {
  return Math.max(1, (now.getTime() - new Date(createdAt).getTime()) / 86_400_000);
}

/** Estrelas por dia desde a criação. */
export function velocity(repo: RepoInfo, now = new Date()): number {
  return repo.stargazers_count / ageDays(repo.created_at, now);
}

export function trendReason(repo: RepoInfo, now = new Date()): string {
  const days = Math.round(ageDays(repo.created_at, now));
  const stars = repo.stargazers_count.toLocaleString("pt-BR");
  return `${stars} estrelas no GitHub em ${days} ${days === 1 ? "dia" : "dias"}`;
}

/** Filtra e ordena os candidatos pela velocidade de estrelas. */
export function rankSkills(repos: RepoInfo[], now = new Date()): RepoInfo[] {
  const seen = new Set<string>();
  return repos
    .filter((r) => {
      if (seen.has(r.full_name)) return false;
      seen.add(r.full_name);
      return (
        !r.archived && !r.fork && r.stargazers_count >= MIN_STARS && licenseId(r) !== null &&
        ageDays(r.created_at, now) <= MAX_AGE_DAYS && isLatin(r.description ?? "") &&
        r.html_url.startsWith("https://") && isSkillRepo(r)
      );
    })
    .sort((a, b) => velocity(b, now) - velocity(a, now))
    .slice(0, MAX_CATALOG);
}

export function toArticle(repo: RepoInfo, now = new Date(), reasonOverride?: string): Article {
  const name = repo.full_name.split("/")[1] ?? repo.full_name;
  const reason = reasonOverride ?? trendReason(repo, now);
  return {
    url: repo.html_url,
    title: `Skill em alta: ${name}: ${truncate(repo.description ?? "", 120)}`,
    summary: truncate(
      `${repo.description ?? ""} Repositório ${repo.full_name}, criado em ${repo.created_at.slice(0, 10)}. ` +
        `Em alta: ${reason}. Tópicos: ${(repo.topics ?? []).join(", ")}.`,
      1500,
    ),
    source_name: "GitHub",
    source_country: "INT",
    category: "ia",
    published_at: now.toISOString(),
    status: "new",
    theme: "skills",
    trend_reason: reason,
  };
}

export function githubHeaders(): Record<string, string> {
  const { GITHUB_TOKEN } = env();
  const headers: Record<string, string> = { Accept: "application/vnd.github+json", "User-Agent": "tech-news-bot/0.1" };
  if (GITHUB_TOKEN) headers.Authorization = `Bearer ${GITHUB_TOKEN}`;
  return headers;
}

/**
 * Fora do site e dos posts mesmo em alta: imitam marcas e canais de terceiros, burlam proteção anti-bot
 * ou não têm documentação. Mesma lista da varredura do catálogo.
 */
export const DENIED_REPOS = new Set(
  [
    "doorlessai/explainer-video",
    "artemnovitckii/claude-animation-skills",
    "browser-act/skills",
    "arjun988/blender-skills",
    // Revisão de 22/12: lê o X por Tor e espelhos; app de vídeo, não skill
    "jonnyhlkw/muse-xkit",
    "nexu-io/opentv",
  ].map((r) => r.toLowerCase()),
);
const DENIED_PATTERN = /(bypass|anti-?bot|captcha|undetect|cloudflare.?solver|recreate the visual styles)/i;

export function isDenied(r: Pick<RepoInfo, "full_name" | "description">): boolean {
  return DENIED_REPOS.has(r.full_name.toLowerCase()) || DENIED_PATTERN.test(`${r.full_name} ${r.description ?? ""}`);
}

/** Busca as skills novas em alta. Erro na API do GitHub só gera aviso: a rodada segue com os feeds. */
export async function fetchTrendingRepos(now = new Date()): Promise<RepoInfo[]> {
  const since = new Date(now.getTime() - MAX_AGE_DAYS * 86_400_000).toISOString().slice(0, 10);
  const headers = githubHeaders();

  const repos: RepoInfo[] = [];
  for (const q of QUERIES) {
    const url = `https://api.github.com/search/repositories?sort=stars&order=desc&per_page=30&q=${encodeURIComponent(`${q} created:>${since}`)}`;
    try {
      const res = await fetchWithRetry(url, { headers }, { label: "GitHub skills", retries: 1 });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      repos.push(...(((await res.json()) as { items?: RepoInfo[] }).items ?? []));
    } catch (err) {
      log.warn(`busca "${q}" falhou: ${err instanceof Error ? err.message : err}`);
    }
  }
  const top = rankSkills(repos.filter((r) => !isDenied(r)), now);
  log.info(`${repos.length} repositórios lidos, ${top.length} skills em alta: ${top.map((r) => r.full_name).join(", ")}`);
  return top;
}
