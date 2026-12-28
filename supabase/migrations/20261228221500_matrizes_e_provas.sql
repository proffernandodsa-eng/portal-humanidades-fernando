-- Matrizes de cabeçalho e provas: só a equipe vê; o banco recusa qualquer publicação.
alter table public.portal_conteudos drop constraint portal_conteudos_tipo_check;
alter table public.portal_conteudos add constraint portal_conteudos_tipo_check
  check (tipo in ('topico', 'atividades', 'planejamento', 'questao', 'recurso', 'config', 'matriz', 'prova'));
alter table public.portal_conteudos add constraint portal_conteudos_privado_check
  check (tipo not in ('matriz', 'prova') or (status = 'rascunho' and publicado is null));
