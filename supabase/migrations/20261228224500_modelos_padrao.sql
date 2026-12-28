-- Matriz padrão da escola: guardada só no banco (nome e logotipo não vão para o repositório, que é público).
-- A equipe lê; ninguém grava pelo site. Ao editar no painel, a cópia da equipe vai para portal_conteudos com o mesmo id.
create table public.portal_modelos (
  id text primary key check (id ~ '^matriz:[A-Za-z0-9-]{1,60}$'),
  dados jsonb not null check (octet_length(dados::text) <= 200000)
);
alter table public.portal_modelos enable row level security;
revoke all on public.portal_modelos from anon, authenticated;
grant select on public.portal_modelos to authenticated;
create policy equipe_ver on public.portal_modelos for select to authenticated using ((select portal_priv.papel()) is not null);
