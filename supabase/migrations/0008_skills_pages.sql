-- Página por skill no site: textos próprios, instalações com fonte e evidência de efetividade com quem mediu.
alter table skills add column if not exists when_to_use text[];
alter table skills add column if not exists example text;
alter table skills add column if not exists cautions text[];
alter table skills add column if not exists author text;
alter table skills add column if not exists installs integer;
alter table skills add column if not exists installs_source text;
alter table skills add column if not exists installs_url text;
alter table skills add column if not exists installs_at timestamptz;
alter table skills add column if not exists repo_updated_at timestamptz;
alter table skills add column if not exists works_with text[];
alter table skills add column if not exists evidence text;
alter table skills add column if not exists evidence_url text;
alter table skills add column if not exists evidence_by_author boolean;
alter table skills add column if not exists skill_count integer;
