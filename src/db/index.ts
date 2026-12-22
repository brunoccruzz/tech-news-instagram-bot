import { env } from "../config/env";
import { logger } from "../lib/log";
import { LocalRepo } from "./local";
import { SupabaseRepo } from "./supabase";
import type { Repo } from "./types";

export function getRepo(): Repo {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = env();
  if (SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY) return new SupabaseRepo(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  logger("db").warn("Supabase não configurado, usando data/db.json local");
  return new LocalRepo();
}

export type * from "./types";
export { onSite, wasApproved } from "./types";
