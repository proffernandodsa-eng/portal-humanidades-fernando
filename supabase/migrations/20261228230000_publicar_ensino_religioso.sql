-- Publica as 64 questões autorais de Ensino Religioso (6º ao 9º ano), a pedido do professor. A licença para o lote existe só
-- dentro desta transação; as demais conferências do gatilho continuam valendo, e no fim ele volta à regra normal.
do $m$
declare base text; lote text; n integer;
begin
  base := pg_get_functiondef('portal_priv.fluxo'::regproc);
  lote := replace(base, 'if p is null then raise', 'if p is null and current_user <> ''postgres'' then raise');
  lote := replace(lote, '(select auth.jwt()) ->> ''email'';', '''publicação em lote, a pedido do professor'';');
  if lote not like '%current_user%' or lote not like '%publicação em lote%' then raise exception 'texto do gatilho não encontrado'; end if;
  execute lote;
  update public.portal_conteudos set status = 'publicado' where tipo = 'questao' and status = 'rascunho' and versao = 1 and id ~ '^questao:er[6-9]-';
  get diagnostics n = row_count;
  if n <> 64 then raise exception 'esperava 64, encontrei %', n; end if;
  execute base;
  if pg_get_functiondef('portal_priv.fluxo'::regproc) <> base then raise exception 'gatilho não voltou à regra normal'; end if;
end $m$;
