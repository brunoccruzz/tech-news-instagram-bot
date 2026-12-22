-- Tira do catálogo o que não é skill (lista "awesome" e guia de prompts) e refaz as notas da fila
-- com a regra nova (máximo 1 skill por dia, sem repetir assunto já postado).
delete from skills where full_name in ('flowith-ai/awesome-gpt-6.3-astra', 'O2eg/prompt-and-agent-engineering');
update articles set score = null where status = 'new';
