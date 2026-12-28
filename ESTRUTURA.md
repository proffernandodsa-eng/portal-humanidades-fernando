# Estrutura do portal

Site estático (HTML, CSS e JavaScript puro, sem build) com painel administrativo no Supabase. No ar em https://portal-de-humanidades.vercel.app

Veja também: [guia de uso do painel](docs/guia-do-painel.md) e [histórico de mudanças](docs/historico.md). `docs/prompt-site-completo.md` é a especificação original, guardada como referência; onde ela difere do site, vale este arquivo.

| Arquivo | Conteúdo |
|---|---|
| `index.html` | Cabeçalho, menu, rodapé (termos e crédito) e ordem dos scripts |
| `assets/app.js` | Endereços (`#/...`), páginas, busca, imagens e aplicação do que foi publicado no painel |
| `assets/data.js` | Progressão, matriz do 6º ao 9º, séries, planejamento, PPI e listas dos filtros |
| `assets/conteudo.js` | Resumos, habilidades, atividades e fontes |
| `assets/topicos-{fil,soc,er}.js` | Texto original dos 73 capítulos (cerca de 1.050 a 1.500 palavras cada). Parágrafo que começa com `## ` vira subtítulo e entra na lista "Neste capítulo" |
| `assets/glossario.js` | Definições dos termos dos glossários |
| `assets/exercicios.js` | Exercícios autorais dos capítulos com menos de três questões de vestibular; só aparecem na página do capítulo |
| `assets/imagens.js` | Artigos da Wikipédia que ilustram cada capítulo |
| `assets/imagens-dados.js` | Endereço, autor e licença de cada imagem (artigos novos são buscados na hora) |
| `assets/legal.js` | Termos de uso e política de privacidade |
| `assets/admin.js`, `assets/config.js` | Painel e conexão com o Supabase (carregados só em `#/admin`) |
| `assets/provas.js` | Matrizes, montagem de provas e todos os PDFs do painel |
| `assets/vendor/pdfmake.js`, `assets/vendor/fontes` | pdfmake 0.3.16 e fontes livres equivalentes a Arial e Times (baixados só ao gerar um PDF; licenças em `LICENCAS.txt`) |
| `assets/vendor/supabase.js` | supabase-js 2.120.1, idêntico ao pacote oficial |
| `supabase/migrations`, `supabase/functions` | Banco, permissões, fluxo editorial e função de convites |
| `vercel.json` | Cabeçalhos de segurança (CSP etc.) |
| `tests/site.test.js` | Teste do site inteiro: `node tests/site.test.js [url]` (requer Playwright) |

## Administração
- **Papéis:** editor (rascunho e revisão), revisor (também aprova, publica e arquiva), administrador (tudo, mais equipe, exclusão e configurações). As regras valem no banco, não só na tela.
- **Entrada:** e-mail e senha, com link de convite de uso único. Difere do link mágico da especificação porque o envio de e-mail padrão do Supabase só atende membros da organização. Só quem está na equipe consegue ter conta.
- **Conteúdo:** uma tabela só, `portal_conteudos`. `dados` é a versão de trabalho e `publicado` é a cópia que o visitante lê; por isso um rascunho novo não tira do ar o que já foi publicado.
- **Questões:** o formulário tem exemplo pronto, um campo por alternativa e a opção de colar a questão inteira (função `separar` em `admin.js`). `capitulo` (ex.: `top:fil1:0`) põe a questão também na página do capítulo; `imagem` é um arquivo do bucket `portal-biblioteca`, e a linha `[imagem]` no enunciado marca o lugar dela.
- **Publicar várias:** na aba Questões, revisor e administrador marcam as questões e publicam juntas. Cada uma é publicada separadamente; as que tiverem erro ficam de fora, com o motivo.
- **Matrizes e provas:** tipos `matriz` e `prova`, sempre rascunho (o banco impede publicar): só a equipe vê. A matriz guarda cabeçalho, papel, margens, letra, espaçamento, colunas e rodapé; a prova guarda os blocos (questão, pergunta aberta, texto de apoio) e a matriz escolhida. O banco de questões também aparece na aba Matrizes (`bancoNaMatriz` em `provas.js`): as questões marcadas abrem uma prova nova já com a matriz.
- **Matriz padrão da escola:** fica em `portal_modelos`, só no banco (a equipe lê, ninguém grava pelo site), porque o repositório é público. Aparece primeiro na aba Matrizes e já vem escolhida em prova nova; ao ser editada, a cópia salva em `portal_conteudos` com o mesmo id passa a valer. O cabeçalho "Quadro completo" reúne logotipo, dados, nota, estudante e instruções.
- **Classificação BNCC:** `habilidade` guarda o código (ex.: `EF06ER01`) e `competencia` (1 a 6, só Ensino Religioso) a competência específica; os textos estão em `D.compER` e a função `D.bncc(q)` em `data.js`. Aparece no cartão da questão, no banco, na prova em edição e no gabarito em PDF. A BNCC não liga habilidade a competência: essa ligação é proposta do portal.
- **Gerar por série e conteúdo:** no topo da aba Provas. Sorteia questões do banco (campo `capitulo`) e perguntas abertas do "Revise o capítulo", dividindo entre os conteúdos marcados. O botão Trocar substitui uma questão por outra do mesmo conteúdo. Os mesmos filtros existem no banco da aba Matrizes e em "Acrescentar do portal".
- **PDF:** gerado no navegador, sem servidor. As fontes têm só os caracteres latinos usuais; o hífen inseparável (U+2011) aponta para o hífen comum, porque `provas.js` o usa para evitar espaços errados no texto justificado.
- **Questões do capítulo:** a página do capítulo junta as questões publicadas com o `capitulo` dele e as de `exercicios.js` (`mostrarQuestoes` em `app.js`). O índice "Neste capítulo" tem um atalho para elas. Se a rede falhar, aparece um aviso com o botão Tentar de novo.
- **Carregamento:** as questões são baixadas à parte: o capítulo busca só as dele; o banco e a busca baixam todas, uma vez, e mostram 10 por vez.
- **Importação de 28/12/2026:** 308 questões (ENEM, ENEM PPL, Fuvest e Unicamp) entraram como rascunho, com autor "importação do PDF". A regra do banco foi aberta só para isso (migrações `importacao_temporaria_abrir` e `importacao_temporaria_fechar`) e voltou ao texto original.
- **Ensino Religioso:** 64 questões autorais feitas com IA (`questao:er6-0-01` etc.), 16 por ano, com as 30 habilidades. Entraram por uma rota temporária, já fechada, e foram publicadas a pedido do professor.
- **Migrações só no banco:** as quatro `importacao_*temporaria_*` não estão no repositório, porque só abriram e fecharam as importações.
- **Primeiro administrador:** cadastrado direto no banco. Nunca pôr e-mails, convites ou chaves secretas no repositório, que é público.

## Publicação
1. Rodar `node tests/site.test.js`.
2. Conferir que nada privado entrou no commit: e-mails, chaves secretas, nome ou logotipo da escola, rascunhos de questões.
3. Ao mudar um arquivo de `assets`, aumentar o `?v=` no `index.html`, se quiser forçar a troca (o cache já é revalidado a cada visita).
4. Publicar na Vercel, projeto `portal-de-humanidades`. Enquanto não há ligação com o GitHub, a publicação baixa o commit pelo código dele. O endereço `portal-humanidades-fernando.vercel.app` redireciona para o atual.

## Pendências
- Preencher o planejamento 2027, a biblioteca e o e-mail público de contato (painel, aba Configurações).
- Revisão humana do que foi feito com IA: textos ampliados dos 73 capítulos (datas e números não foram checados um a um), 64 questões de Ensino Religioso e 42 exercícios de `exercicios.js`.
- Revisão pedagógica do glossário e das imagens, e revisão jurídica dos termos.
- Os 42 exercícios só mudam no código; o painel não os edita, e eles não entram no banco nem no gerador de provas.
- Ligar a proteção contra senhas vazadas no Supabase. O plano gratuito pausa o projeto quando fica sem uso.
- Ligar a Vercel ao GitHub para publicar a cada push.
