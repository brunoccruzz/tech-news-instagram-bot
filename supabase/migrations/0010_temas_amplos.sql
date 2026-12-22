-- Foco ampliado: o tema "claude-code" vira "codigo" (Claude Code, Codex, Cursor, Copilot).
update articles set theme = 'codigo' where theme = 'claude-code';
update posts set theme = 'codigo' where theme = 'claude-code';
