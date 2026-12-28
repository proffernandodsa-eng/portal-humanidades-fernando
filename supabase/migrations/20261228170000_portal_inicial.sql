-- Portal de Humanidades: tabelas, permissões (RLS), fluxo editorial e histórico.
create schema portal_priv;
revoke all on schema portal_priv from public;
grant usage on schema portal_priv to authenticated;

create table public.portal_admins (
  email text primary key check (email = lower(email) and length(email) <= 254 and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'),
  papel text not null check (papel in ('owner', 'revisor', 'editor')),
  user_id uuid unique references auth.users (id) on delete set null,
  criado_em timestamptz not null default now()
);

-- Só o hash do convite é guardado; o link vale uma vez e vence em 7 dias.
create table public.portal_convites (
  token_hash text primary key,
  email text not null references public.portal_admins (email) on delete cascade,
  expira_em timestamptz not null default now() + interval '7 days',
  usado_em timestamptz
);
create index on public.portal_convites (email);

-- "dados" é a versão de trabalho; "publicado" é a cópia que o visitante lê.
create table public.portal_conteudos (
  id text primary key check (id ~ '^[a-z]+:[A-Za-z0-9:-]{1,60}$'),
  tipo text not null check (tipo in ('topico', 'atividades', 'planejamento', 'questao', 'recurso', 'config')),
  status text not null default 'rascunho' check (status in ('rascunho', 'revisao', 'aprovado', 'publicado', 'arquivado')),
  dados jsonb not null check (octet_length(dados::text) <= 200000),
  publicado jsonb,
  versao integer not null default 1,
  atualizado_por text,
  atualizado_em timestamptz not null default now()
);
create index on public.portal_conteudos (tipo, atualizado_em desc);

create table public.portal_historico (
  id bigint generated always as identity primary key,
  tabela text not null,
  registro text not null,
  acao text not null,
  status text,
  autor text,
  dados jsonb,
  criado_em timestamptz not null default now()
);
create index on public.portal_historico (registro, id desc);

create function portal_priv.papel() returns text
language sql stable security definer set search_path = '' as $$
  select papel from public.portal_admins where user_id = (select auth.uid())
$$;

create function portal_priv.fluxo() returns trigger
language plpgsql set search_path = '' as $$
declare
  p text := portal_priv.papel();
  n integer;
begin
  if p is null then raise exception 'Sem permissão.'; end if;
  if p = 'editor' and new.status not in ('rascunho', 'revisao') then
    raise exception 'Editores salvam rascunhos e enviam para revisão; a publicação é do revisor.';
  end if;
  if new.tipo = 'config' and p <> 'owner' then raise exception 'Só o administrador muda as configurações.'; end if;
  if tg_op = 'UPDATE' then
    new.id := old.id;
    new.tipo := old.tipo;
    new.versao := old.versao + 1;
    new.publicado := old.publicado;
  else
    new.versao := 1;
    new.publicado := null;
  end if;
  if new.status = 'publicado' then
    if new.tipo = 'questao' then
      n := jsonb_array_length(coalesce(new.dados -> 'alternativas', '[]'::jsonb));
      if length(coalesce(new.dados ->> 'enunciado', '')) < 10 or coalesce(new.dados ->> 'fonte', '') = '' or coalesce(new.dados ->> 'licenca', '') = '' then
        raise exception 'Para publicar a questão, informe enunciado, fonte e licença.';
      end if;
      if n > 0 and not coalesce(new.dados ->> 'gabarito', '') = any (string_to_array(left('A,B,C,D,E,F,G,H', greatest(2 * n - 1, 1)), ',')) then
        raise exception 'O gabarito precisa ser a letra de uma das alternativas.';
      end if;
      if n = 0 and coalesce(new.dados ->> 'explicacao', '') = '' then
        raise exception 'Questão aberta precisa de resolução comentada.';
      end if;
    elsif new.tipo = 'recurso' then
      if coalesce(new.dados ->> 'titulo', '') = '' or coalesce(new.dados ->> 'autor', '') = '' or coalesce(new.dados ->> 'fonte', '') = '' or coalesce(new.dados ->> 'licenca', '') = '' then
        raise exception 'Para publicar o recurso, informe título, autor, fonte e licença.';
      end if;
      if coalesce(new.dados ->> 'arquivo', '') = '' and coalesce(new.dados ->> 'url', '') !~ '^https://' then
        raise exception 'Envie um arquivo ou informe um link que comece com https://.';
      end if;
    end if;
    new.publicado := new.dados;
  elsif new.status = 'arquivado' then
    new.publicado := null;
  end if;
  new.atualizado_por := (select auth.jwt()) ->> 'email';
  new.atualizado_em := now();
  return new;
end $$;
create trigger fluxo before insert or update on public.portal_conteudos for each row execute function portal_priv.fluxo();

create function portal_priv.registrar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
begin
  insert into public.portal_historico (tabela, registro, acao, status, autor, dados)
  values (tg_table_name, coalesce(r ->> 'id', r ->> 'email'),
    case tg_op when 'INSERT' then 'criou' when 'UPDATE' then 'alterou' else 'excluiu' end,
    coalesce(r ->> 'status', r ->> 'papel'), (select auth.jwt()) ->> 'email', r -> 'dados');
  return null;
end $$;
create trigger registrar after insert or update or delete on public.portal_conteudos for each row execute function portal_priv.registrar();
create trigger registrar after insert or delete or update of papel on public.portal_admins for each row execute function portal_priv.registrar();

-- Ninguém muda o próprio acesso (assim sempre resta um administrador); remover a pessoa apaga também o login.
create function portal_priv.proteger_equipe() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.user_id = (select auth.uid()) then raise exception 'Você não pode alterar o próprio acesso.'; end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
create trigger proteger before update or delete on public.portal_admins for each row execute function portal_priv.proteger_equipe();
create function portal_priv.apagar_login() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from auth.users where id = old.user_id;
  return null;
end $$;
create trigger apagar_login after delete on public.portal_admins for each row execute function portal_priv.apagar_login();

revoke all on all functions in schema portal_priv from public;
grant execute on function portal_priv.papel() to authenticated;

-- Usada só pela função de convites, no servidor.
create function public.portal_uid(p_email text) returns uuid
language sql stable security definer set search_path = '' as $$
  select id from auth.users where lower(email) = p_email limit 1
$$;
revoke all on function public.portal_uid(text) from public, anon, authenticated;
grant execute on function public.portal_uid(text) to service_role;

alter table public.portal_admins enable row level security;
alter table public.portal_convites enable row level security;
alter table public.portal_conteudos enable row level security;
alter table public.portal_historico enable row level security;
revoke all on public.portal_admins, public.portal_convites, public.portal_conteudos, public.portal_historico from anon, authenticated;
grant all on public.portal_admins, public.portal_convites to service_role;

grant select, delete on public.portal_admins to authenticated;
grant insert (email, papel), update (papel) on public.portal_admins to authenticated;
create policy ver on public.portal_admins for select to authenticated using (user_id = (select auth.uid()) or (select portal_priv.papel()) = 'owner');
create policy incluir on public.portal_admins for insert to authenticated with check ((select portal_priv.papel()) = 'owner');
create policy mudar on public.portal_admins for update to authenticated using ((select portal_priv.papel()) = 'owner') with check ((select portal_priv.papel()) = 'owner');
create policy remover on public.portal_admins for delete to authenticated using ((select portal_priv.papel()) = 'owner');

grant select (id, tipo, publicado) on public.portal_conteudos to anon;
grant select, delete on public.portal_conteudos to authenticated;
grant insert (id, tipo, status, dados), update (status, dados) on public.portal_conteudos to authenticated;
create policy visitante on public.portal_conteudos for select to anon using (publicado is not null);
create policy equipe_ver on public.portal_conteudos for select to authenticated using ((select portal_priv.papel()) is not null);
create policy equipe_criar on public.portal_conteudos for insert to authenticated with check ((select portal_priv.papel()) is not null);
create policy equipe_editar on public.portal_conteudos for update to authenticated using ((select portal_priv.papel()) is not null) with check ((select portal_priv.papel()) is not null);
create policy owner_apagar on public.portal_conteudos for delete to authenticated using ((select portal_priv.papel()) = 'owner');

grant select on public.portal_historico to authenticated;
create policy equipe_ver on public.portal_historico for select to authenticated using ((select portal_priv.papel()) is not null);

-- Arquivos da biblioteca: leitura pública, envio só pela equipe, sem HTML nem SVG.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portal-biblioteca', 'portal-biblioteca', true, 10485760, array['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'audio/mpeg',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.openxmlformats-officedocument.presentationml.presentation']);
create policy portal_enviar on storage.objects for insert to authenticated with check (bucket_id = 'portal-biblioteca' and (select portal_priv.papel()) is not null);
create policy portal_ver on storage.objects for select to authenticated using (bucket_id = 'portal-biblioteca' and (select portal_priv.papel()) is not null);
create policy portal_apagar on storage.objects for delete to authenticated using (bucket_id = 'portal-biblioteca' and (select portal_priv.papel()) in ('owner', 'revisor'));
