-- Tema do post (skills, claude, claude-code, chatgpt) e dados de skill em alta.
-- Tudo opcional: posts antigos ficam com null.
alter table articles add column if not exists theme text;
alter table articles add column if not exists trend_reason text;

alter table posts add column if not exists theme text;
alter table posts add column if not exists repo_url text;
alter table posts add column if not exists trend_reason text;

-- Foco novo (Claude, Claude Code, ChatGPT, skills): notícias ainda na fila ganham nota de novo com tema
update articles set score = null where status = 'new' and theme is null;
