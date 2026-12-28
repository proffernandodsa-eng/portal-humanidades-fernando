(function () {
  "use strict";
  var D = window.PORTAL, main = document.getElementById("main");
  var own = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var ul = function (a) { return "<ul>" + a.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>"; };
  var ol = function (a) { return "<ol>" + a.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ol>"; };
  var crumbs = function (items) {
    return '<nav class="crumbs" aria-label="Você está em"><a href="#/">Início</a>' + items.map(function (i) {
      return " › " + (i[1] ? '<a href="' + i[1] + '">' + esc(i[0]) + "</a>" : '<span aria-current="page">' + esc(i[0]) + "</span>");
    }).join("") + "</nav>";
  };
  var card = function (href, kicker, title, text) {
    return '<a class="card" href="' + href + '"><span class="kicker">' + esc(kicker) + "</span><h3>" + esc(title) + "</h3>" + (text ? "<p>" + esc(text) + "</p>" : "") + "</a>";
  };
  var hero = function (kicker, title, text) {
    return '<section class="hero"><span class="kicker">' + esc(kicker) + "</span><h1>" + esc(title) + "</h1>" + (text ? '<p class="lead">' + esc(text) + "</p>" : "") + "</section>";
  };
  var searchForm = function (q) {
    return '<form class="search" role="search" action="#/busca"><label for="q">Buscar por tema ou habilidade BNCC</label><div><input id="q" name="q" type="search" placeholder="Ex.: EF08ER05, Estado laico, mito" value="' + esc(q || "") + '"><button type="submit">Buscar</button></div></form>';
  };
  var codes = function (c) { return c ? '<p class="codes">' + c.split(" ").map(function (x) { return "<code>" + esc(x) + "</code>"; }).join(" ") + "</p>" : ""; };
  var acts = function (key) {
    var a = (D.atividades || {})[key];
    return a ? '<section><h2>Atividades</h2><div class="grid">' + a.map(function (x) { return '<article class="card static act"><span class="kicker">' + esc(x[1]) + "</span><h3>" + esc(x[0]) + "</h3><p>" + esc(x[2]) + '</p><p class="src">Fonte: ' + esc(x[3]) + "</p></article>"; }).join("") + '</div><p class="muted">Atividades autorais inspiradas nas obras citadas. Veja todas as <a href="#/fontes">fontes</a>.</p></section>' : "";
  };
  var empty = function (t) { return '<div class="empty" role="status">' + esc(t) + "</div>"; };

  // Índice de busca construído a partir dos dados (refeito quando chega conteúdo publicado pelo painel).
  var index = [];
  function buildIndex() {
  index = [];
  Object.keys(D.er).forEach(function (a) {
    var y = D.er[a], h = "#/ensino-religioso/" + a;
    index.push([a + "º ano · Ensino Religioso", y.titulo + " — " + y.foco, h]);
    y.conteudos.forEach(function (c, i) { index.push([a + "º ano · Ensino Religioso", c, h + "/" + (i + 1)]); });
    y.hab.forEach(function (x) { index.push([x[0] + " · " + a + "º ano", x[1], h]); });
  });
  D.progressao.forEach(function (r) { index.push([r[0] + " ano · Progressão vertical", r[2] + " — " + r[3], "#/ensino-religioso/progressao"]); });
  [["fil", "Filosofia", "filosofia"], ["soc", "Sociologia", "sociologia"]].forEach(function (c) {
    Object.keys(D[c[0]]).forEach(function (s) {
      D[c[0]][s][1].forEach(function (u, i) { index.push([c[1] + " · " + s + "ª série", u, "#/" + c[2] + "/" + s + "/" + (i + 1)]); });
    });
  });
  Object.keys(D.atividades || {}).forEach(function (k) {
    var h = k.indexOf("er") === 0 ? "#/ensino-religioso/" + k.slice(2) : "#/" + (k.indexOf("fil") === 0 ? "filosofia/" : "sociologia/") + k.slice(3);
    D.atividades[k].forEach(function (x) { index.push(["Atividade · " + x[1], x[0] + " — " + x[2], h]); });
  });
  Object.keys(D.top || {}).forEach(function (k) {
    var comp = k.replace(/\d/g, ""), n = k.replace(/\D/g, ""), base = comp === "er" ? "#/ensino-religioso/" : comp === "fil" ? "#/filosofia/" : "#/sociologia/";
    D.top[k].forEach(function (x, i) { var title = comp === "er" ? D.er[n].conteudos[i] : D[comp][n][1][i]; index.push(["Resumo · " + title, x.t.join(" ").replace(/## /g, "") + " " + x.c.join(" "), base + n + "/" + (i + 1)]); });
  });
  (D.recursos || []).forEach(function (x) { index.push(["Biblioteca · " + x.categoria, x.titulo + " — " + (x.descricao || ""), "#/biblioteca"]); });
  (D.questoes || []).forEach(function (x) { index.push(["Questão · " + x.componente, String(x.enunciado || "").replace(/\s*\[imagem\]\s*/g, " "), "#/banco-de-questoes?q=" + encodeURIComponent(x.tema || "")]); });
  }
  var norm = function (s) { return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); };

  var pages = {
    "": function () {
      return '<section class="hero home"><span class="kicker">Currículo · Planejamento · Recursos</span><h1>Portal de Humanidades e Formação Integral</h1><p class="lead">Conteúdos, planejamentos, recursos didáticos e banco de questões de Filosofia, Sociologia e Ensino Religioso, articulados ao Paradigma Pedagógico Inaciano.</p>' + searchForm() + "</section>" +
        '<section><h2>Ensino Fundamental II</h2><div class="grid">' + card("#/ensino-religioso", "6º ao 9º ano", "Ensino Religioso", "Matriz por ano, habilidades BNCC, progressão vertical do 1º ao 9º ano e modelo de planejamento 2027.") + "</div></section>" +
        '<section><h2>Ensino Médio</h2><div class="grid">' + card("#/filosofia", "1ª a 3ª série", "Filosofia", "Da atitude filosófica aos problemas do presente.") + card("#/sociologia", "1ª a 3ª série", "Sociologia", "Olhar sociológico, desigualdades, poder e cidadania.") + "</div></section>" +
        '<section><h2>Transversal</h2><div class="grid">' + card("#/formacao-integral", "PPI", "Formação Integral e Pedagogia Inaciana", "Contexto, experiência, reflexão, ação e avaliação.") + card("#/atividades", Object.keys(D.atividades).reduce(function (n, k) { return n + D.atividades[k].length; }, 0) + " atividades", "Atividades", "Todas as atividades com fonte, por disciplina.") + card("#/banco-de-questoes", "ENEM e vestibulares", "Banco de questões", "Questões com fonte, gabarito e habilidade.") + card("#/biblioteca", "Recursos", "Biblioteca", "Imagens, mapas mentais, vídeos e textos.") + "</div></section>";
    },
    "ensino-religioso": function () {
      return crumbs([["Ensino Religioso"]]) + hero("Ensino Fundamental II · 6º ao 9º ano", "Ensino Religioso", "Estudo plural e respeitoso dos fenômenos religiosos e das filosofias de vida, com base nas habilidades da BNCC, sem exigir adesão a nenhuma crença.") +
        searchForm() +
        '<section><h2>Anos</h2><div class="grid">' + [6, 7, 8, 9].map(function (a) { return card("#/ensino-religioso/" + a, a + "º ano · " + D.er[a].hab.length + " habilidades", D.er[a].titulo, D.er[a].foco); }).join("") + "</div></section>" +
        '<section><h2>Organização do componente</h2><div class="grid">' + card("#/ensino-religioso/progressao", "1º ao 9º ano", "Progressão vertical", "Como a aprendizagem se aprofunda de uma série para outra, sem repetir conteúdos.") + card("#/ensino-religioso/planejamento", "2027", "Planejamento anual", "Fundamentos curriculares e as três etapas do ano letivo.") + card("#/ensino-religioso/unidade", "Modelo", "Estrutura de cada unidade", "Os itens obrigatórios de toda unidade didática.") + "</div></section>" +
        '<aside class="note"><strong>Ensino Religioso não é Formação Cristã.</strong> Experiências de adesão religiosa ficam na área <a href="#/formacao-integral">Formação Integral</a>, identificadas como tal, e não entram na avaliação curricular.</aside>';
    },
    "ensino-religioso/progressao": function () {
      var verbs = D.progressao.map(function (r) { return '<li><b>' + esc(r[0]) + "</b> " + esc(r[5]) + "</li>"; }).join("");
      return crumbs([["Ensino Religioso", "#/ensino-religioso"], ["Progressão vertical"]]) + hero("1º ao 9º ano", "Progressão vertical", "Aprofundamentos de uma série para outra, para evitar repetição de conteúdos e mostrar que a aprendizagem se aprofunda.") +
        '<section><h2>Escada de progressão</h2><ol class="steps" aria-label="Verbos de progressão por ano">' + verbs + "</ol></section>" +
        '<section><h2>Quadro completo</h2><div class="table-wrap" tabindex="0" role="region" aria-label="Quadro de progressão, role para os lados"><table><caption class="sr">Progressão vertical do Ensino Religioso</caption><thead><tr><th scope="col">Ano</th><th scope="col">Eixo / Unidade temática</th><th scope="col">Conteúdos essenciais</th><th scope="col">Aprendizagens esperadas</th><th scope="col">Habilidades BNCC</th><th scope="col">Progressão</th></tr></thead><tbody>' +
        D.progressao.map(function (r) {
          var n = parseInt(r[0], 10), link = D.er[n] ? '<a href="#/ensino-religioso/' + n + '">' + esc(r[0]) + "</a>" : esc(r[0]);
          return "<tr" + (D.er[n] ? ' class="hl"' : "") + '><th scope="row">' + link + "</th><td>" + esc(r[1]) + "</td><td>" + esc(r[2]) + "</td><td>" + esc(r[3]) + "</td><td><code>" + esc(r[4]) + "…</code></td><td><b>" + esc(r[5]) + "</b></td></tr>";
        }).join("") + "</tbody></table></div><p class=\"muted\">Linhas destacadas: anos com matriz detalhada neste portal (6º ao 9º).</p></section>";
    },
    "ensino-religioso/planejamento": function () {
      return crumbs([["Ensino Religioso", "#/ensino-religioso"], ["Planejamento anual"]]) + hero("Planejamento curricular de ensino · 2027", "Planejamento anual de Ensino Religioso", "Modelo institucional organizado em fundamentos curriculares e três etapas.") + planHTML(D.plano) +
        (D.plano ? "" : '<aside class="note">Os campos deste planejamento ainda serão preenchidos pelo professor.</aside>');
    },
    "ensino-religioso/unidade": function () {
      return crumbs([["Ensino Religioso", "#/ensino-religioso"], ["Estrutura da unidade"]]) + hero("Modelo didático", "Estrutura de cada unidade", "Itens que toda unidade de Ensino Religioso deve conter.") + '<section class="cols">' + ol(D.erUnidade) + "</section>" + ppiBlock();
    },
    "filosofia": function () { return subject("fil", "Filosofia"); },
    "sociologia": function () { return subject("soc", "Sociologia"); },
    "formacao-integral": function () {
      return crumbs([["Formação Integral"]]) + hero("Identidade inaciana", "Formação Integral e Pedagogia Inaciana", "Referência transversal de planejamento e experiência educativa.") + ppiBlock() +
        '<section><h2>Três eixos de Formação Humana e Cristã</h2><div class="grid">' + D.eixos.map(function (e) { return '<div class="card static"><h3>' + esc(e[0]) + "</h3><p>" + esc(e[1]) + "</p></div>"; }).join("") + "</div></section>" +
        "<section><h2>Preferências Apostólicas Universais</h2>" + ul(D.paus) + '<p class="muted">Marcadores opcionais: usar só quando houver relação real com o conteúdo.</p></section>' +
        "<section><h2>Referenciais inacianos</h2>" + ul(D.referenciais) + "</section>";
    },
    "banco-de-questoes": function (q) {
      var qs = D.questoes || [], unicos = function (k) { return qs.map(function (x) { return x[k]; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; }).sort(); };
      // Só aparecem filtros e opções que existem nas questões publicadas.
      var sel = function (id, label, opts) { return opts.length < 2 ? "" : '<label>' + esc(label) + '<select id="' + id + '"><option value="">Todos</option>' + opts.map(function (o) { return "<option>" + esc(o) + "</option>"; }).join("") + "</select></label>"; };
      return crumbs([["Banco de questões"]]) + hero("ENEM e vestibulares", "Banco de questões", "Questões de provas oficiais, com o link da prova, o gabarito e uma resolução comentada.") +
        (qs.length ? '<form class="filters" aria-label="Filtros"><label>Palavra<input id="f-q" type="search" placeholder="Ex.: Kant, trabalho, racismo" value="' + esc(q) + '"></label>' + sel("f-exame", "Prova", unicos("exame")) + sel("f-ano", "Ano", unicos("ano").reverse()) + sel("f-comp", "Componente", unicos("componente")) + sel("f-dif", "Dificuldade", D.dificuldades.filter(function (x) { return unicos("dificuldade").indexOf(x) > -1; })) + sel("f-fmt", "Formato", unicos("formato")) + "</form>" : "") +
        '<div id="q-list">' + questionList({ q: q }) + "</div>";
    },
    "biblioteca": function () {
      return crumbs([["Biblioteca"]]) + hero("Recursos", "Biblioteca de recursos") + D.categorias.map(function (t) {
        var rs = (D.recursos || []).filter(function (x) { return x.categoria === t; });
        return "<section><h2>" + esc(t) + "</h2>" + (rs.length ? '<div class="grid">' + rs.map(resourceCard).join("") + "</div>" : '<p class="muted">Nenhum recurso publicado ainda.</p>') + "</section>";
      }).join("") +
        '<aside class="note">Cada recurso registra autor, fonte, licença, data e texto alternativo. Só entram imagens originais, licenciadas ou autorizadas.</aside>';
    },
    "admin": function () {
      return crumbs([["Área administrativa"]]) + hero("Acesso restrito", "Área administrativa", "Crie, revise, publique e arquive os conteúdos do portal pelo navegador.") + '<div id="admin-root"></div>' +
        "<section><h2>Fluxo editorial</h2><p class=\"flow\">Rascunho → Em revisão → Aprovado → Publicado → Arquivado</p><p class=\"muted\">Editores criam e enviam para revisão; revisores e administradores publicam. Toda alteração fica no histórico com autor e data.</p></section>";
    },
    "atividades": function (q, c) {
      var names = { fil: "Filosofia", soc: "Sociologia", er: "Ensino Religioso" }, A = D.atividades || {}, total = 0;
      var keys = Object.keys(A).filter(function (k) { return !c || k.indexOf(c) === 0; });
      var tabs = '<nav class="tabs" aria-label="Filtrar por componente"><a href="#/atividades"' + (!c ? ' aria-current="true"' : "") + ">Todas</a>" + Object.keys(names).map(function (n) { return '<a href="#/atividades?c=' + n + '"' + (c === n ? ' aria-current="true"' : "") + ">" + names[n] + "</a>"; }).join("") + "</nav>";
      var body = keys.map(function (k) {
        var comp = k.replace(/\d/g, ""), n = k.replace(/\D/g, ""), label = names[comp] + " · " + n + (comp === "er" ? "º ano" : "ª série"), href = comp === "er" ? "#/ensino-religioso/" + n : "#/" + (comp === "fil" ? "filosofia/" : "sociologia/") + n;
        total += A[k].length;
        return '<section><h2><a href="' + href + '">' + esc(label) + '</a></h2><div class="grid">' + A[k].map(function (x) { return '<article class="card static act"><span class="kicker">' + esc(x[1]) + "</span><h3>" + esc(x[0]) + "</h3><p>" + esc(x[2]) + '</p><p class="src">Fonte: ' + esc(x[3]) + "</p></article>"; }).join("") + "</div></section>";
      }).join("");
      return crumbs([["Atividades"]]) + hero("Banco de atividades", "Atividades", "Atividades autorais para Filosofia, Sociologia e Ensino Religioso, cada uma com tipo, habilidade e fonte de referência.") + tabs + '<p class="muted" role="status">' + total + " atividade(s)</p>" + body;
    },
    "fontes": function () {
      return crumbs([["Fontes"]]) + hero("Referências", "Fontes e referências", "Documentos oficiais, obras em domínio público e livros didáticos usados como base para conteúdos e atividades.") +
        (D.fontes || []).map(function (g) { return "<section><h2>" + esc(g[0]) + "</h2><ul>" + g[1].map(function (f) { return "<li>" + (f[1] ? '<a href="' + esc(f[1]) + '" target="_blank" rel="noopener">' + esc(f[0]) + "</a>" : esc(f[0])) + "</li>"; }).join("") + "</ul></section>"; }).join("") +
        '<aside class="note">As atividades do portal são autorais e indicam a obra que as inspirou. Textos e exercícios de livros didáticos não são reproduzidos, por direitos autorais.</aside>';
    },
    "busca": function (q) {
      q = (q || "").trim();
      var t = norm(q), res = t.length < 2 ? [] : index.filter(function (i) { return norm(i[0] + " " + i[1]).indexOf(t) > -1; });
      return crumbs([["Busca"]]) + hero("Busca", q ? "Resultados para “" + q + "”" : "Buscar no portal") + searchForm(q) +
        (q.length < 2 ? empty("Digite pelo menos 2 caracteres.") : res.length ? '<p class="muted" role="status">' + res.length + " resultado(s)" + (res.length > 80 ? ", mostrando os 80 primeiros" : "") + "</p><ul class=\"results\">" + res.slice(0, 80).map(function (r) { return '<li><a href="' + r[2] + '"><span class="kicker">' + esc(r[0]) + "</span>" + esc(r[1].length > 220 ? r[1].slice(0, 220) + "…" : r[1]) + "</a></li>"; }).join("") + "</ul>" : empty("Nada encontrado. Tente outro termo ou um código como EF07ER05."));
    },
    "termos": function () { return legal("termos"); },
    "privacidade": function () { return legal("privacidade"); }
  };
  function legal(k) {
    var d = window.PORTAL_LEGAL[k], contato = (D.config || {}).contato;
    return crumbs([[d.titulo]]) + hero("Versão de " + window.PORTAL_LEGAL.data, d.titulo, d.resumo) + '<div class="legal">' + d.secoes.map(function (x, i) {
      return "<section><h2>" + (i + 1) + ". " + esc(x[0]) + "</h2>" + x.slice(1).map(function (p) { return Array.isArray(p) ? ul(p) : "<p>" + esc(p) + "</p>"; }).join("") + "</section>";
    }).join("") + "<section><h2>" + (d.secoes.length + 1) + ". Contato</h2><p>" + (contato ? 'Dúvidas, pedidos sobre dados pessoais e avisos de direitos autorais: <a href="mailto:' + esc(contato) + '">' + esc(contato) + "</a>." : "Dúvidas, pedidos sobre dados pessoais e avisos de direitos autorais podem ser feitos diretamente ao professor Fernando, na escola.") + "</p></section></div>";
  }
  function planHTML(v) {
    var P = D.planejamento, val = function (tag, x, vazio) { return x ? "<" + tag + ' class="pre">' + esc(x) + "</" + tag + ">" : "<" + tag + ' class="pending">' + vazio + "</" + tag + ">"; };
    v = v || {};
    return '<section><h2>Fundamentos curriculares</h2><dl class="fields">' + P.fundamentos.map(function (f, i) { return "<dt>" + esc(f) + "</dt>" + val("dd", (v.fundamentos || [])[i], "A preencher"); }).join("") + "</dl></section>" +
      P.etapas.map(function (e, i) {
        return "<section><h2>" + esc(e) + '</h2><div class="table-wrap" tabindex="0" role="region" aria-label="Quadro da ' + (i + 1) + 'ª etapa, role para os lados"><table class="plan"><thead><tr>' + P.colunas.map(function (c) { return '<th scope="col">' + esc(c) + "</th>"; }).join("") + "</tr></thead><tbody><tr>" + P.colunas.map(function (c, j) { return val("td", ((v.etapas || [])[i] || [])[j], "—"); }).join("") + "</tr></tbody></table></div></section>";
      }).join("");
  }
  function resourceCard(x) {
    var href = x.arquivo ? D.arquivos + x.arquivo.split("/").map(encodeURIComponent).join("/") : /^https:\/\//.test(x.url || "") ? x.url : "";
    var img = x.arquivo && /\.(png|jpe?g|webp)$/i.test(x.arquivo);
    return '<article class="card static act">' + (img ? '<img class="thumb" loading="lazy" src="' + esc(href) + '" alt="' + esc(x.alt || x.titulo) + '">' : "") + "<h3>" + esc(x.titulo) + "</h3>" + (x.descricao ? "<p>" + esc(x.descricao) + "</p>" : "") +
      '<p class="src">' + esc(x.autor) + " · " + esc(x.fonte) + " · " + esc(x.licenca) + "</p>" + (href ? '<p><a href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">Abrir recurso<span class="sr">: ' + esc(x.titulo) + " (nova aba)</span></a></p>" : "") + "</article>";
  }

  function topic(k, n, i, title, back, backLabel, kicker, codesStr) {
    var x = ((D.top || {})[k + n] || [])[i];
    if (!x) return null;
    if (!codesStr) codesStr = (x.t.join(" ").match(/EF\d\dER\d\d/g) || []).filter(function (c, j, a) { return a.indexOf(c) === j; }).join(" ");
    var list = k === "er" ? D.er[n].conteudos : D[k][n][1], base = back + "/", parts = backLabel.split(" · ");
    var imgs = ((D.img || {})[k + n] || [])[i] || [];
    var fig = function (t, cls) { return '<figure class="fig ' + cls + '" data-wiki="' + esc(t) + '"><div class="ph" aria-hidden="true"></div><figcaption>' + esc(t) + "</figcaption></figure>"; };
    var body = x.t.map(function (p, j) {
      var f = imgs[j + 1] ? fig(imgs[j + 1], j % 2 ? "left" : "right") : "";
      return f + (/^## /.test(p) ? '<h2 id="s-' + j + '" tabindex="-1">' + esc(p.slice(3)) + "</h2>" : "<p" + (j === 0 ? ' class="dropcap"' : "") + ">" + esc(p) + "</p>");
    }).join("");
    var secs = x.t.map(function (p, j) { return /^## /.test(p) ? '<li><a href="#s-' + j + '">' + esc(p.slice(3)) + "</a></li>" : ""; }).join("") + '<li><a href="#q-cap"><b>Questões do capítulo</b></a></li>', min = Math.max(1, Math.round(x.t.join(" ").split(/\s+/).length / 160));
    var toc = secs ? '<details class="toc"' + (window.innerWidth > 700 ? " open" : "") + "><summary>Neste capítulo · cerca de " + min + " min de leitura</summary><ol>" + secs + "</ol></details>" : "";
    return crumbs([[parts[0], back.replace(/\/\d$/, "")], [parts[1], back], [title]]) +
      '<article class="book"><header class="chapter"><span class="ch-kicker">' + esc(kicker) + '</span><span class="ch-num">Capítulo ' + (i + 1) + '</span><h1>' + esc(title) + '</h1><div class="ornament" aria-hidden="true">❦</div>' + (codesStr ? '<p class="bncc-note"><b>Habilidades BNCC:</b> ' + codesStr.split(" ").map(function (c) { return "<code>" + esc(c) + "</code>"; }).join(" ") + "</p>" : "") + "</header>" +
      (imgs[0] ? fig(imgs[0], "lead") : "") + toc + '<div class="book-text">' + body + "</div>" +
      '<aside class="side glossary"><h2>Glossário</h2><dl>' + x.c.map(function (c) { var q = c.split(/: | — /); if (!q[1] && own(D.glossario, c)) q[1] = D.glossario[c]; return "<dt>" + esc(q[0]) + "</dt>" + (q[1] ? "<dd>" + esc(q.slice(1).join(": ")) + "</dd>" : ""); }).join("") + "</dl></aside>" +
      '<aside class="side review"><h2>Revise o capítulo</h2>' + ol(x.r) + "</aside>" +
      '<section class="refs"><h2>Para saber mais</h2>' + ul(x.f) + '<p class="credit">Imagens: Wikimedia Commons, com licenças livres indicadas na página de cada arquivo.</p></section>' +
      '<footer class="page-foot"><span>' + esc(parts[0]) + " · " + esc(parts[1]) + '</span><span class="pg">' + (i + 1) + " / " + list.length + "</span></footer></article>" + '<section id="q-cap" data-cap="top:' + k + n + ":" + i + '" tabindex="-1"><h2>Questões do capítulo</h2><p class="muted" role="status">Carregando questões…</p></section>' +
      '<nav class="pager" aria-label="Outros capítulos">' + (i > 0 ? '<a href="#' + base.slice(1) + i + '">← ' + esc(list[i - 1]) + "</a>" : '<a href="' + back + '">← ' + esc(parts[1]) + "</a>") + (i + 1 < list.length ? '<a href="#' + base.slice(1) + (i + 2) + '">' + esc(list[i + 1]) + " →</a>" : '<a href="' + back + '">Voltar ao sumário →</a>') + "</nav>";
  }
  // Busca no navegador a imagem livre de cada artigo da Wikipédia indicado; sem resposta, a figura some.
  function loadImages(root) {
    var figs = [].slice.call((root || main).querySelectorAll("figure[data-wiki]"));
    if (!figs.length) return;
    var drop = function (f) { f.parentNode && f.parentNode.removeChild(f); };
    var fill = function (f, i) {
      var img = new Image();
      img.alt = i.t; img.loading = "lazy"; img.decoding = "async"; img.referrerPolicy = "no-referrer"; img.onerror = function () { if (img.again) return drop(f); img.again = true; setTimeout(function () { img.src = i.s; }, 1500); }; img.src = i.s;
      f.replaceChild(img, f.querySelector(".ph"));
      f.querySelector("figcaption").innerHTML = esc(i.t) + ' <a class="lic" href="https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(i.f) + '" target="_blank" rel="noopener">' + esc([i.a, i.l].filter(Boolean).join(", ") || "Wikimedia Commons") + "</a>";
    };
    figs = figs.filter(function (f) { var t = f.getAttribute("data-wiki"); if (!own(D.imgInfo || {}, t)) return true; fill(f, D.imgInfo[t]); });
    if (!figs.length) return;
    var titles = figs.map(function (f) { return f.getAttribute("data-wiki"); });
    var url = "https://pt.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1&prop=pageimages&piprop=thumbnail%7Cname&pithumbsize=640&pilicense=free&titles=" + encodeURIComponent(titles.join("|"));
    fetch(url).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).then(function (d) {
      var q = d.query || {}, map = {};
      (q.normalized || []).concat(q.redirects || []).forEach(function (m) { map[m.from] = m.to; });
      var pages = {};
      Object.keys(q.pages || {}).forEach(function (id) { pages[q.pages[id].title] = q.pages[id]; });
      figs.forEach(function (f) {
        var t = f.getAttribute("data-wiki"), pg = pages[map[map[t]] || map[t] || t];
        if (!pg || !pg.thumbnail) return drop(f);
        fill(f, { t: pg.title, s: pg.thumbnail.source, f: pg.pageimage });
      });
    }).catch(function () { figs.forEach(drop); });
  }
  // A linha [imagem] no enunciado marca onde a figura entra; sem ela, a figura abre a questão.
  function questionText(q) {
    var p = String(q.enunciado || "").split(/\s*\[imagem\]\s*/), img = q.imagem ? '<img class="q-img" loading="lazy" src="' + esc(D.arquivos + encodeURIComponent(q.imagem)) + '" alt="' + esc(q.imagemAlt || "Imagem da questão") + '">' : "";
    if (p.length < 2) p.unshift("");
    return p.map(function (t, i) { return (i === 1 ? img : "") + (t ? '<p class="pre">' + esc(t) + "</p>" : ""); }).join("");
  }
  function questionCard(q) {
    return '<article class="card static q"><span class="kicker">' + esc([q.componente, q.exame, q.ano, q.dificuldade, q.formato].filter(Boolean).join(" · ")) + "</span>" + (q.tema ? "<h3>" + esc(q.tema) + "</h3>" : "") + questionText(q) +
      (q.alternativas && q.alternativas.length ? '<ol type="A">' + q.alternativas.map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("") + "</ol>" : "") +
      "<details><summary>Ver gabarito e resolução</summary>" + (q.gabarito ? "<p><b>Gabarito: " + esc(q.gabarito) + "</b></p>" : "") + (q.explicacao ? '<p class="pre">' + esc(q.explicacao) + "</p>" : "") + (D.bncc(q)[1] ? '<p class="pre muted"><b>BNCC</b> ' + esc(D.bncc(q)[1]) + "</p>" : "") + '<p class="src">Fonte: ' + esc(q.fonte || "—").replace(/https:\/\/(?:&amp;|[^\s|&<])+/g, '<a href="$&" target="_blank" rel="noopener noreferrer">$&</a>') + " · " + esc(q.licenca || "") + "</p></details></article>";
  }
  var POR_VEZ = 10, filtradas = [];
  function questionList(f) {
    if (!D.questoes) return '<p class="muted" role="status">Carregando questões…</p>';
    var t = norm(f.q || "").split(/\s+/).filter(Boolean);
    filtradas = D.questoes.filter(function (q) {
      if ((f.exame && q.exame !== f.exame) || (f.ano && q.ano !== f.ano) || (f.comp && q.componente !== f.comp) || (f.dif && q.dificuldade !== f.dif) || (f.fmt && q.formato !== f.fmt)) return false;
      if (!t.length) return true;
      var texto = norm([q.exame, q.ano, q.componente, q.tema, q.enunciado, (q.alternativas || []).join(" ")].join(" "));
      return t.every(function (p) { return texto.indexOf(p) > -1; });
    });
    if (!filtradas.length) return empty(D.questoes.length ? "Nenhuma questão com esses filtros." : "Nenhuma questão publicada ainda. Toda questão passa por conferência de gabarito, fonte e licença antes de aparecer aqui.");
    return '<p class="muted" role="status">' + filtradas.length + (filtradas.length === 1 ? " questão" : " questões") + "</p>" + filtradas.slice(0, POR_VEZ).map(questionCard).join("") + maisBotao(POR_VEZ);
  }
  function maisBotao(n) { var r = filtradas.length - n; return r > 0 ? '<p class="mais"><button type="button" data-mais="' + n + '">Mostrar mais ' + Math.min(r, POR_VEZ) + "</button> <span class=\"muted\">" + n + " de " + filtradas.length + "</span></p>" : ""; }
  // As imagens chegam depois e empurram o texto: por até 3 s, mantém a seção no lugar, a menos que a pessoa role a página.
  function irPara(h) {
    var fim = Date.now() + 3000, eventos = ["wheel", "touchstart", "keydown", "mousedown"], t;
    var parar = function () { clearInterval(t); eventos.forEach(function (n) { window.removeEventListener(n, parar); }); };
    eventos.forEach(function (n) { window.addEventListener(n, parar, { passive: true }); });
    h.scrollIntoView({ block: "start" });
    t = setInterval(function () { if (Date.now() > fim || !h.isConnected) parar(); else h.scrollIntoView({ block: "start" }); }, 150);
  }
  document.addEventListener("click", function (e) {
    var sec = e.target.closest && e.target.closest(".toc a");
    if (sec) { e.preventDefault(); var h = document.getElementById(sec.getAttribute("href").slice(1)); irPara(h); h.focus({ preventScroll: true }); return; }
    if (e.target.closest && e.target.closest("[data-denovo]")) return void mostrarQuestoes("");
    var b = e.target.closest && e.target.closest("[data-mais]"); if (!b) return;
    var n = +b.getAttribute("data-mais"), box = b.closest("#q-list, #q-cap"), p = b.closest(".mais");
    p.insertAdjacentHTML("beforebegin", filtradas.slice(n, n + POR_VEZ).map(questionCard).join("")); p.outerHTML = maisBotao(n + POR_VEZ);
    var novo = box.querySelectorAll(".q")[n]; novo.setAttribute("tabindex", "-1"); novo.focus({ preventScroll: true });
  });
  function filtrar(e) {
    if (!e.target.closest || !e.target.closest(".filters")) return;
    var v = function (id) { var el = document.getElementById(id); return el ? el.value : ""; };
    var box = document.getElementById("q-list"); if (box) box.innerHTML = questionList({ q: v("f-q"), exame: v("f-exame"), ano: v("f-ano"), comp: v("f-comp"), dif: v("f-dif"), fmt: v("f-fmt") });
  }
  document.addEventListener("change", filtrar);
  document.addEventListener("input", function (e) { if (e.target.id === "f-q") filtrar(e); });
  // As questões pesam mais que o resto do site: a página do capítulo baixa só as dela; o banco e a busca baixam todas, uma vez.
  var baixadas = {};
  function questoes(cap) {
    if (D.questoes) return Promise.resolve(cap ? D.questoes.filter(function (q) { return q.capitulo === cap; }) : D.questoes);
    if (!baixadas[cap]) {
      baixadas[cap] = publicados("tipo=eq.questao&publicado=not.is.null" + (cap ? "&publicado->>capitulo=eq." + encodeURIComponent(cap) : "")).then(function (rs) {
        return rs.map(function (r) { return r.publicado; }).filter(Boolean).sort(function (a, b) { return String(b.ano || "").localeCompare(String(a.ano || "")) || String(a.exame || "").localeCompare(String(b.exame || "")); });
      });
      baixadas[cap].catch(function () { delete baixadas[cap]; });
    }
    return baixadas[cap];
  }
  function mostrarQuestoes(path) {
    var box = document.getElementById("q-cap"), onde = location.hash;
    if (box) {
      var cap = box.getAttribute("data-cap"), extras = (D.ex || {})[cap.slice(4)] || [];
      var mostrar = function (qs, aviso) {
        if (!box.isConnected) return;
        filtradas = qs.concat(extras);
        box.innerHTML = "<h2>Questões do capítulo" + (filtradas.length ? " (" + filtradas.length + ")" : "") + "</h2>" + filtradas.slice(0, POR_VEZ).map(questionCard).join("") + maisBotao(POR_VEZ) +
          (aviso ? '<p role="alert">Não foi possível carregar as questões do banco. Verifique a internet. <button type="button" data-denovo>Tentar de novo</button></p>' : filtradas.length ? "" : empty("Ainda não há questões publicadas para este capítulo."));
      };
      return questoes(cap).then(function (qs) { mostrar(qs); }, function () { mostrar([], true); });
    }
    if (D.questoes || (path !== "banco-de-questoes" && path !== "busca")) return;
    questoes("").then(function (qs) {
      if (D.questoes) return;
      D.questoes = qs; buildIndex();
      if (location.hash !== onde) return /^#\/(banco-de-questoes|busca)/.test(location.hash) ? render(true) : null;
      var campo = document.activeElement, id = campo && campo.tagName === "INPUT" ? campo.id : "", texto = id ? campo.value : "";
      render(true);
      if (id && (campo = document.getElementById(id))) { campo.value = texto; campo.focus(); }
    }).catch(function () {
      var b = document.getElementById("q-list"); if (b) b.innerHTML = empty("Não foi possível carregar as questões. Verifique a conexão e abra a página de novo.");
    });
  }
  function ppiBlock() {
    return '<section><h2>Paradigma Pedagógico Inaciano</h2><ol class="ppi">' + D.ppi.map(function (p) { return "<li><h3>" + esc(p[0]) + "</h3><p>" + esc(p[1]) + "</p></li>"; }).join("") + "</ol></section>";
  }
  function subject(k, name) {
    var slug = name.toLowerCase();
    return crumbs([[name]]) + hero("Ensino Médio · Ciências Humanas e Sociais Aplicadas", name, "Proposta de organização inicial, revisável. Habilidades vinculadas aos códigos da área (EM13CHS101 a EM13CHS606).") +
      '<div class="grid">' + Object.keys(D[k]).map(function (s) { return card("#/" + slug + "/" + s, s + "ª série · " + D[k][s][1].length + " unidades", D[k][s][0]); }).join("") + "</div>" +
      "<section><h2>Modelo obrigatório de aula</h2>" + ul(D.modeloAula[k]) + "</section>";
  }
  function serie(k, name, s) {
    var d = D[k][s], slug = name.toLowerCase();
    if (!d) return null;
    return crumbs([[name, "#/" + slug], [s + "ª série"]]) + hero(name + " · " + s + "ª série", d[0]) + '<p><a class="btn" href="#/atividades?c=' + k + '">Ver atividades</a></p><section><h2>Unidades</h2><ol class="units">' + d[1].map(function (u, i) { var inf = ((D[k + "Info"] || {})[s] || [])[i] || []; return '<li><h3><a href="#/' + slug + "/" + s + "/" + (i + 1) + '">' + esc(u) + "</a></h3>" + (inf[0] ? "<p>" + esc(inf[0]) + "</p>" : "") + codes(inf[1]) + "</li>"; }).join("") + "</ol></section>" + acts(k + s) + ppiBlock();
  }
  function erYear(a) {
    var y = D.er[a];
    if (!y) return null;
    var p = D.progressao[a - 1];
    return crumbs([["Ensino Religioso", "#/ensino-religioso"], [a + "º ano"]]) + hero("Ensino Religioso · " + a + "º ano", y.titulo, y.foco) +
      '<aside class="note"><strong>Progressão:</strong> ' + esc(p[5]) + ". Eixo: " + esc(p[1]) + '. <a href="#/ensino-religioso/progressao">Ver quadro do 1º ao 9º ano</a></aside>' +
      '<p><a class="btn" href="#/atividades?c=er">Ver atividades</a></p>' + '<section><h2>Conteúdos</h2><ol class="units">' + y.conteudos.map(function (c, i) { var e = ((D.erInfo || {})[a] || [])[i]; return '<li><h3><a href="#/ensino-religioso/' + a + "/" + (i + 1) + '">' + esc(c) + "</a></h3>" + (e ? "<p>" + esc(e) + "</p>" : "") + "</li>"; }).join("") + "</ol></section>" + acts("er" + a) +
      '<section><h2>Habilidades BNCC</h2><dl class="skills">' + y.hab.map(function (h) { return '<dt id="' + h[0] + '"><code>' + h[0] + "</code></dt><dd>" + esc(h[1]) + "</dd>"; }).join("") + "</dl></section>" +
      '<nav class="pager" aria-label="Outros anos">' + (D.er[a - 1] ? '<a href="#/ensino-religioso/' + (a - 1) + '">← ' + (a - 1) + "º ano</a>" : "<span></span>") + (D.er[a + 1] ? '<a href="#/ensino-religioso/' + (a + 1) + '">' + (a + 1) + "º ano →</a>" : "") + "</nav>";
  }

  function render(keep) {
    keep = keep === true;
    var h = location.hash.replace(/^#\/?/, ""), qi = h.indexOf("?"), path = (qi > -1 ? h.slice(0, qi) : h).replace(/\/$/, ""), q = "";
    if (qi > -1) { q = new URLSearchParams(h.slice(qi + 1)).get("q") || ""; }
    var m, html = null;
    if (own(pages, path)) html = pages[path](q, qi > -1 ? new URLSearchParams(h.slice(qi + 1)).get("c") || "" : "");
    else if ((m = path.match(/^ensino-religioso\/(\d)$/))) html = erYear(+m[1]);
    else if ((m = path.match(/^(filosofia|sociologia)\/(\d)$/))) html = serie(m[1] === "filosofia" ? "fil" : "soc", m[1] === "filosofia" ? "Filosofia" : "Sociologia", m[2]);
    else if ((m = path.match(/^ensino-religioso\/(\d)\/(\d+)$/)) && D.er[m[1]]) html = topic("er", m[1], +m[2] - 1, D.er[m[1]].conteudos[+m[2] - 1] || "", "#/ensino-religioso/" + m[1], "Ensino Religioso · " + m[1] + "º ano", "Ensino Religioso · " + m[1] + "º ano", "");
    else if ((m = path.match(/^(filosofia|sociologia)\/(\d)\/(\d+)$/))) { var kk = m[1] === "filosofia" ? "fil" : "soc", nm = m[1] === "filosofia" ? "Filosofia" : "Sociologia", ss = D[kk][m[2]], ii = +m[3] - 1; html = ss ? topic(kk, m[2], ii, ss[1][ii] || "", "#/" + m[1] + "/" + m[2], nm + " · " + m[2] + "ª série", nm + " · " + m[2] + "ª série", (((D[kk + "Info"] || {})[m[2]] || [])[ii] || [])[1]) : null; }
    if (html == null) html = hero("Erro 404", "Página não encontrada", "O endereço não existe ou foi movido.") + '<p><a class="btn" href="#/">Voltar ao início</a></p>';
    main.innerHTML = html;
    var t = main.querySelector("h1");
    document.title = (t && path ? t.textContent + " · " : "") + "Portal de Humanidades e Formação Integral";
    document.querySelectorAll("#nav a").forEach(function (a) {
      var on = path && a.getAttribute("href").slice(2) === path.split("/")[0];
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    if (!keep) { document.body.classList.remove("nav-open"); btn.setAttribute("aria-expanded", "false"); window.scrollTo(0, 0); }
    if (render.started && !keep) main.focus({ preventScroll: true });
    render.started = true;
    loadImages();
    mostrarQuestoes(path);
    if (path === "admin") openAdmin();
  }

  document.addEventListener("submit", function (e) {
    if (e.target.matches(".search")) {
      e.preventDefault();
      location.hash = "#/busca?q=" + encodeURIComponent(e.target.q.value);
    } else if (e.target.matches(".filters")) e.preventDefault();
  });
  document.querySelector(".skip").addEventListener("click", function (e) { e.preventDefault(); main.focus(); });
  var btn = document.querySelector(".menu-btn");
  btn.addEventListener("click", function () {
    var open = document.body.classList.toggle("nav-open");
    btn.setAttribute("aria-expanded", String(open));
  });
  // O painel e a biblioteca do Supabase só são baixados por quem abre a área administrativa.
  function openAdmin() {
    if (window.PortalAdmin) return window.PortalAdmin.mount();
    if (openAdmin.loading) return;
    openAdmin.loading = true;
    var load = function (src, next) { var s = document.createElement("script"); s.src = src; s.onload = next; s.onerror = function () { openAdmin.loading = false; var r = document.getElementById("admin-root"); if (r) r.innerHTML = empty("Não foi possível abrir o painel. Recarregue a página."); }; document.head.appendChild(s); };
    load("assets/vendor/supabase.js", function () { load("assets/provas.js?v=2", function () { load("assets/admin.js?v=2", function () { window.PortalAdmin.mount(); }); }); });
  }

  // Aplica ao site o que foi publicado no painel; sem resposta, segue o conteúdo original.
  var original = JSON.stringify({ top: D.top, img: D.img, atividades: D.atividades });
  function applyPublished(rows) {
    var o = JSON.parse(original);
    D.top = o.top; D.img = o.img; D.atividades = o.atividades; D.recursos = []; D.plano = null; D.config = {};
    rows.forEach(function (r) {
      var p = r.id.split(":"), d = r.publicado;
      if (!d) return;
      if (r.tipo === "topico" && own(D.top, p[1]) && D.top[p[1]][+p[2]]) { D.top[p[1]][+p[2]] = { t: d.t || [], c: d.c || [], r: d.r || [], f: d.f || [] }; if (d.imgs && D.img[p[1]]) D.img[p[1]][+p[2]] = d.imgs; }
      else if (r.tipo === "atividades" && own(D.atividades, p[1])) D.atividades[p[1]] = d.itens || [];
      else if (r.tipo === "planejamento") D.plano = d;
      else if (r.tipo === "recurso") D.recursos.push(d);
      else if (r.tipo === "config") D.config = d;
    });
    buildIndex();
  }
  function publicados(filtro) {
    var C = window.PORTAL_CFG || {};
    if (!C.url) return Promise.resolve([]);
    var all = [], page = function (from) {
      return fetch(C.url + "/rest/v1/portal_conteudos?select=id,tipo,publicado&" + filtro + "&order=id&offset=" + from + "&limit=1000", { headers: { apikey: C.key } }).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).then(function (d) { all = all.concat(d); return d.length === 1000 ? page(from + 1000) : all; });
    };
    return page(0);
  }
  // Responde se chegou algo que muda a tela.
  function refresh(tudo) {
    if (tudo !== false) { D.questoes = null; baixadas = {}; }
    return publicados("tipo=neq.questao&publicado=not.is.null").then(function (rs) { var antes = D.recursos; applyPublished(rs); return rs.length > 0 || (antes || []).length > 0; }).catch(function () { return false; /* mantém o conteúdo original */ });
  }

  // Pré-visualização usada pelo painel.
  function preview(tipo, id, d) {
    var p = id.split(":"), html;
    if (tipo === "questao") return questionCard(d);
    if (tipo === "recurso") return resourceCard(d);
    if (tipo === "planejamento") return planHTML(d);
    var bag = tipo === "topico" ? D.top : D.atividades, key = p[1], old = bag[key], oldImg = D.img[key];
    if (tipo === "atividades") { bag[key] = d.itens; html = acts(key); bag[key] = old; return html; }
    var c = key.replace(/\d/g, ""), n = key.replace(/\D/g, ""), i = +p[2], nome = { fil: "Filosofia", soc: "Sociologia", er: "Ensino Religioso" }[c], rot = nome + " · " + n + (c === "er" ? "º ano" : "ª série");
    bag[key] = old.slice(); bag[key][i] = d; D.img[key] = (oldImg || []).slice(); D.img[key][i] = d.imgs || [];
    html = topic(c, n, i, c === "er" ? D.er[n].conteudos[i] : D[c][n][1][i], "#/", rot, rot, c === "er" ? "" : D[c + "Info"][n][i][1]);
    bag[key] = old; D.img[key] = oldImg;
    return html.slice(html.indexOf("<article"), html.lastIndexOf("</article>") + 10);
  }
  window.PortalApp = { refresh: refresh, preview: preview, loadImages: loadImages, esc: esc, norm: norm };

  D.arquivos = (window.PORTAL_CFG || {}).url + "/storage/v1/object/public/portal-biblioteca/";
  buildIndex();
  window.addEventListener("hashchange", render);
  render();
  refresh(false).then(function (mudou) { if (mudou && !/^#\/admin/.test(location.hash) && !/^(INPUT|SELECT)$/.test((document.activeElement || {}).tagName)) render(true); });
})();
