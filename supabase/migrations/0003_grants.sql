-- Projetos novos não expõem tabelas na Data API automaticamente.
-- O bot e a Edge Function usam a service_role: só ela recebe acesso.
grant usage on schema public to service_role;
grant all on table articles, posts, settings to service_role;
