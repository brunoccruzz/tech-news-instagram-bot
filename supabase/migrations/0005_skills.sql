-- Catálogo de skills em alta (aba Skills do site).
create table if not exists skills (
  full_name text primary key,                -- "dono/repositorio"
  name text not null,
  summary text,                              -- o que faz, em uma frase (pt-BR)
  purpose text,                              -- para que serve (pt-BR)
  description text not null default '',      -- descrição original do GitHub
  repo_url text not null check (repo_url like 'https://%'),
  stars integer not null,
  stars_checked_at timestamptz not null,
  stars_growth_7d integer,                   -- estrelas ganhas nos últimos 7 dias (null sem histórico)
  star_history jsonb not null default '[]',  -- [{"at": "...", "stars": 123}], até 30 leituras
  install_command text,                      -- só quando o README informa
  license text,                              -- SPDX (ex: MIT); só entra skill com licença
  repo_created_at timestamptz not null,
  first_seen_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists skills_stars_idx on skills (stars desc);

alter table skills enable row level security;
grant all on table skills to service_role;
