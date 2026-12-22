-- Blog automático: notícia que passa nas checagens vai ao site sem aprovação no Telegram.
-- site_published_at NÃO conta como aprovação pro Instagram. Tirar do ar = status 'rejected'.
alter table posts add column if not exists site_published_at timestamptz;
alter table posts add column if not exists check_report jsonb;
create index if not exists posts_site_published_idx on posts (site_published_at desc) where site_published_at is not null;
