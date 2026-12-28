# Estrutura do portal

Site estático (HTML, CSS e JavaScript puro, sem build). Reconstruído a partir da versão anterior do portal.

| Arquivo | Conteúdo |
|---|---|
| `index.html` | Cabeçalho, menu, rodapé e ordem dos scripts |
| `assets/app.js` | Endereços (`#/...`), páginas, busca, capítulos e imagens |
| `assets/data.js` | Progressão, matriz do 6º ao 9º, séries, planejamento, PPI |
| `assets/conteudo.js` | Resumos, habilidades, atividades e fontes |
| `assets/topicos-{fil,soc,er}.js` | Texto dos 73 capítulos |
| `assets/imagens.js` | Artigos da Wikipédia que ilustram cada capítulo |
| `assets/admin.js`, `assets/config.js` | Painel e conexão com o Supabase (ainda desligada) |
| `assets/vendor/supabase.js` | supabase-js 2.120.1, idêntico ao pacote oficial |
| `tests/site.test.js` | Teste do site inteiro: `node tests/site.test.js` (requer Playwright) |
| `docs/prompt-site-completo.md` | Especificação do projeto |

## Pendências
- Administração: definir as funções, criar o projeto no Supabase e cadastrar o administrador principal.
- O filtro "Formato" do banco de questões ainda não filtra: falta o campo no cadastro.
- Preencher o planejamento 2027, as questões e a biblioteca.
- Revisão pedagógica dos textos e das imagens.
