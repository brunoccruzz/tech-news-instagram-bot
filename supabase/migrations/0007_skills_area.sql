-- Catálogo acumulando: área (filtro do site), skill fora do ar marcada (não apagada) e último post.
alter table skills add column if not exists area text;
alter table skills add column if not exists removed_at timestamptz;
alter table skills add column if not exists last_posted_at timestamptz;
create index if not exists skills_checked_idx on skills (stars_checked_at);
