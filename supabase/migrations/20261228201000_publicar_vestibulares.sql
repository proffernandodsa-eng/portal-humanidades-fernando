-- 1) A observação da equipe não vai para a cópia pública. 2) Publica as 308 questões do PDF e arquiva as 9 que só citavam a prova,
-- a pedido do professor. A licença para o lote existe só dentro desta transação; no fim, o gatilho volta à regra normal.
do $m$
declare base text; lote text; n integer;
begin
  base := replace(pg_get_functiondef('portal_priv.fluxo'::regproc), 'new.publicado := new.dados;', 'new.publicado := new.dados - ''obs'';');
  if base not like '%new.dados - ''obs''%' then raise exception 'texto do gatilho não encontrado'; end if;
  lote := replace(base, 'if p is null then raise', 'if p is null and current_user <> ''postgres'' then raise');
  lote := replace(lote, '(select auth.jwt()) ->> ''email'';', '''publicação em lote, a pedido do professor'';');
  if lote not like '%current_user%' or lote not like '%publicação em lote%' then raise exception 'texto do gatilho não encontrado'; end if;
  execute lote;
  update public.portal_conteudos set status = 'publicado' where tipo = 'questao' and status = 'rascunho' and atualizado_por = 'importação do PDF' and versao = 1;
  get diagnostics n = row_count;
  if n <> 308 then raise exception 'esperava 308, encontrei %', n; end if;
  update public.portal_conteudos set status = 'arquivado' where tipo = 'questao' and status = 'revisao' and publicado is null
    and jsonb_array_length(dados -> 'alternativas') = 1 and dados ->> 'enunciado' like 'Referência a questão oficial: ENEM 2019%';
  get diagnostics n = row_count;
  if n <> 9 then raise exception 'esperava 9, encontrei %', n; end if;
  execute base;
end $m$;
