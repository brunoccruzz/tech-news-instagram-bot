-- Bucket público para as imagens do carrossel (o Instagram precisa de URL pública)
insert into storage.buckets (id, name, public)
values ('posts', 'posts', true)
on conflict (id) do nothing;

-- Mensagem do Telegram com os botões, para editar depois da aprovação
alter table posts add column if not exists telegram_message_id bigint;
