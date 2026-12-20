import { env } from "../config/env";
import type { Repo } from "../db/types";

export const TOKEN_KEY = "ig_access_token";
export const TOKEN_EXPIRES_KEY = "ig_token_expires_at";

/** Token atual: o renovado no banco tem prioridade sobre o inicial do secret. */
export async function currentToken(repo: Repo): Promise<string> {
  const token = (await repo.getSetting(TOKEN_KEY)) ?? env().IG_ACCESS_TOKEN;
  if (!token) throw new Error("token do Instagram não configurado (IG_ACCESS_TOKEN)");
  return token;
}
