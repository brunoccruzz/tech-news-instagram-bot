-- Tabelas iniciais do bot

create table if not exists articles (
  id uuid primary key default gen_random_uuid(),
  url text not null unique,
  title text not null,
  summary text not null default '',
  source_name text not null,
  source_country text not null check (source_country in ('BR', 'INT')),
  category text not null check (category in ('ia', 'cyber', 'hardware', 'geral')),
  published_at timestamptz not null,
  collected_at timestamptz not null default now(),
  score numeric,
  status text not null default 'new' check (status in ('new', 'selected', 'discarded'))
);

create index if not exists articles_status_published_idx on articles (status, published_at desc);
create index if not exists articles_collected_idx on articles (collected_at desc);

create table if not exists posts (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references articles (id),
  headline text not null,
  slides jsonb not null,
  caption text not null,
  image_urls text[] not null default '{}',
  status text not null default 'draft'
    check (status in ('draft', 'pending_approval', 'approved', 'rejected', 'published', 'failed')),
  ig_media_id text,
  created_at timestamptz not null default now(),
  published_at timestamptz,
  error text
);

create index if not exists posts_created_idx on posts (created_at desc);

create table if not exists settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

-- O bot usa a service role; sem políticas, ninguém mais acessa.
alter table articles enable row level security;
alter table posts enable row level security;
alter table settings enable row level security;
