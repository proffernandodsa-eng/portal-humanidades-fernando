// Área administrativa: entrada por senha, convites, editores, fluxo editorial, histórico e equipe.
// As permissões valem no banco (RLS e gatilhos); aqui só se escondem os botões que a pessoa não pode usar.
(function () {
  "use strict";
  const D = window.PORTAL, CFG = window.PORTAL_CFG, App = window.PortalApp, esc = (s) => App.esc(s == null ? "" : s);
  const sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { storage: window.sessionStorage, detectSessionInUrl: false } });
  const STATUS = { rascunho: "Rascunho", revisao: "Em revisão", aprovado: "Aprovado", publicado: "Publicado", arquivado: "Arquivado" };
  const PAPEL = { owner: "Administrador", revisor: "Revisor", editor: "Editor" };
  const NOME = { fil: "Filosofia", soc: "Sociologia", er: "Ensino Religioso" };
  const ACOES = { rascunho: "Salvar rascunho", revisao: "Enviar para revisão", aprovado: "Aprovar", publicado: "Publicar", arquivado: "Arquivar" };
  const $ = (id) => document.getElementById(id);
  const lines = (s) => String(s || "").split("\n").map((x) => x.trim()).filter(Boolean);
  const quando = (d) => new Date(d).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
  let me = null, convite = "", sujo = false, ocioso = 0;

  const msg = (t, kind) => { const m = $("adm-msg"); if (m) { m.textContent = t; m.className = "adm-msg " + (kind || ""); } };
  // Mensagens do banco escritas por nós chegam em português (código P0001); as demais viram um texto simples.
  const erro = (e) => msg(e.code === "P0001" ? e.message : e.code === "23505" ? "Esse registro já existe." : e.code === "42501" ? "Você não tem permissão para isso." : "Não foi possível concluir. Verifique a conexão e tente de novo.", "err");
  const podeSair = () => !sujo || window.confirm("Há alterações não salvas. Sair mesmo assim?");
  window.addEventListener("beforeunload", (e) => { if (sujo) e.preventDefault(); });

  // ---------- Entrada ----------
  async function mount() {
    const el = $("admin-root"), t = location.hash.match(/[?&]convite=([0-9a-f]{64})/);
    if (!el) return;
    if (t) { convite = t[1]; history.replaceState(null, "", location.pathname + "#/admin"); }
    if (convite) return aceitarView(el);
    sujo = false;
    el.innerHTML = '<p class="muted" role="status">Carregando…</p>';
    const { data } = await sb.auth.getSession();
    if (!data.session) return loginView(el);
    const { data: eu, error } = await sb.from("portal_admins").select("email,papel").eq("user_id", data.session.user.id).maybeSingle();
    if (error) { el.innerHTML = '<p id="adm-msg"></p>'; return erro(error); }
    if (!eu) { await sb.auth.signOut(); loginView(el); return msg("Esta conta não faz parte da equipe.", "err"); }
    me = eu; vigiar(); dashboard("inicio");
  }
  async function sair(texto) { clearTimeout(ocioso); me = null; sujo = false; await sb.auth.signOut(); await mount(); if (texto) msg(texto); }
  function vigiar() { clearTimeout(ocioso); if (me) ocioso = setTimeout(() => sair("Sessão encerrada por falta de uso."), 30 * 60 * 1000); }
  ["click", "keydown"].forEach((e) => document.addEventListener(e, vigiar));

  function loginView(el) {
    el.innerHTML = '<form id="adm-login" class="adm-card"><h2>Entrar</h2><label for="adm-email">E-mail</label><input id="adm-email" type="email" autocomplete="username" required>' +
      '<label for="adm-senha">Senha</label><input id="adm-senha" type="password" autocomplete="current-password" required><button type="submit">Entrar</button>' +
      '<p id="adm-msg" class="adm-msg" role="status" aria-live="polite"></p><p class="muted">Primeiro acesso ou senha esquecida? Peça um link de convite ao administrador.</p></form>';
    $("adm-login").onsubmit = async (e) => {
      e.preventDefault(); msg("Entrando…");
      const { error } = await sb.auth.signInWithPassword({ email: $("adm-email").value.trim().toLowerCase(), password: $("adm-senha").value });
      if (error) return msg(error.status === 429 ? "Muitas tentativas. Aguarde alguns minutos." : error.status === 400 ? "E-mail ou senha incorretos." : "Não foi possível entrar. Tente de novo.", "err");
      mount();
    };
  }
  const senhaCampos = '<label for="s-1">Nova senha (12 caracteres ou mais)</label><input id="s-1" type="password" autocomplete="new-password" minlength="12" maxlength="72" required><label for="s-2">Repita a senha</label><input id="s-2" type="password" autocomplete="new-password" required>';
  function novaSenha() {
    const s = $("s-1").value;
    if (s.length < 12) return msg("Use pelo menos 12 caracteres.", "err");
    if (s !== $("s-2").value) return msg("As senhas não são iguais.", "err");
    return s;
  }
  function aceitarView(el) {
    el.innerHTML = '<form id="adm-aceitar" class="adm-card"><h2>Criar sua senha</h2><p class="muted">Este link vale uma vez. Uma frase longa é uma boa senha.</p>' + senhaCampos + '<button type="submit">Salvar e entrar</button><p id="adm-msg" class="adm-msg" role="status" aria-live="polite"></p><p><button type="button" class="btn-sec" id="adm-volta">Já tenho senha</button></p></form>';
    $("adm-volta").onclick = () => { convite = ""; mount(); };
    $("adm-aceitar").onsubmit = async (e) => {
      e.preventDefault();
      const s = novaSenha(); if (!s) return;
      msg("Salvando…");
      const r = await convidar({ acao: "aceitar", token: convite, senha: s });
      if (r.erro) return msg(r.erro, "err");
      convite = "";
      await sb.auth.signOut();
      await sb.auth.signInWithPassword({ email: r.email, password: s });
      mount();
    };
  }
  async function convidar(body) {
    const { data } = await sb.auth.getSession(), h = { "content-type": "application/json", apikey: CFG.key };
    if (data.session) h.authorization = "Bearer " + data.session.access_token;
    try { return await (await fetch(CFG.url + "/functions/v1/portal-convite", { method: "POST", headers: h, body: JSON.stringify(body) })).json(); } catch (e) { return { erro: "Sem conexão. Tente de novo." }; }
  }

  // ---------- Painel ----------
  const TABS = { inicio: ["Início", inicio], capitulos: ["Capítulos", capitulos], atividades: ["Atividades", atividades], questoes: ["Questões", questoes], biblioteca: ["Biblioteca", biblioteca], planejamento: ["Planejamento", planejamento], historico: ["Histórico", historico], equipe: ["Equipe", equipe, 1], config: ["Configurações", config, 1], senha: ["Minha senha", senha] };
  function dashboard(tab, abrir) {
    const el = $("admin-root"); if (!el) return;
    sujo = false;
    el.innerHTML = '<div class="adm-bar"><span>Conectado como <b>' + esc(me.email) + "</b> · " + PAPEL[me.papel] + '</span><button class="btn-sec" id="adm-out">Sair</button></div><nav class="tabs" aria-label="Seções do painel">' +
      Object.keys(TABS).filter((t) => !TABS[t][2] || me.papel === "owner").map((t) => '<a href="#/admin" data-tab="' + t + '"' + (t === tab ? ' aria-current="true"' : "") + ">" + TABS[t][0] + "</a>").join("") +
      '</nav><p id="adm-msg" class="adm-msg" role="status" aria-live="polite"></p><div id="adm-body"></div>';
    $("adm-out").onclick = () => { if (podeSair()) sair(); };
    el.querySelectorAll("[data-tab]").forEach((a) => { a.onclick = (e) => { e.preventDefault(); if (podeSair()) dashboard(a.dataset.tab); }; });
    TABS[tab][1]($("adm-body"), abrir);
  }

  const TOPICOS = [];
  ["fil", "soc", "er"].forEach((c) => Object.keys(D[c]).forEach((n) => (c === "er" ? D.er[n].conteudos : D[c][n][1]).forEach((t, i) => TOPICOS.push(["top:" + c + n + ":" + i, NOME[c] + " · " + n + (c === "er" ? "º ano" : "ª série") + " · " + (i + 1) + ". " + t]))));
  const ATIVIDADES = Object.keys(D.atividades).map((k) => ["atv:" + k, "Atividades · " + NOME[k.replace(/\d/g, "")] + " · " + k.replace(/\D/g, "") + (k.startsWith("er") ? "º ano" : "ª série")]);
  const ABA = { topico: "capitulos", atividades: "atividades", questao: "questoes", recurso: "biblioteca", planejamento: "planejamento", config: "config" };
  const rotulo = (id, d) => ((TOPICOS.concat(ATIVIDADES).find((t) => t[0] === id) || [])[1]) || (id.startsWith("plan:") ? "Planejamento 2027" : id.startsWith("config:") ? "Configurações" : (id.startsWith("questao:") ? "Questão · " : "Recurso · ") + ((d || {}).titulo || (d || {}).enunciado || "sem título").slice(0, 90));
  const selo = (s) => '<span class="st st-' + s + '">' + STATUS[s] + "</span>";

  async function inicio(box) {
    const { data, error } = await sb.from("portal_conteudos").select("id,tipo,status,dados,atualizado_por,atualizado_em").in("status", ["rascunho", "revisao", "aprovado"]).order("atualizado_em", { ascending: false }).limit(200);
    if (error) return erro(error);
    box.innerHTML = [["revisao", "Aguardando revisão"], ["aprovado", "Aprovados, prontos para publicar"], ["rascunho", "Rascunhos"]].map(([s, t]) => {
      const r = data.filter((x) => x.status === s);
      return "<h2>" + t + " (" + r.length + ")</h2>" + (r.length ? '<ul class="adm-list">' + r.map((x) => "<li>" + esc(rotulo(x.id, x.dados)) + ' <span class="muted">· ' + esc(x.atualizado_por) + " · " + quando(x.atualizado_em) + '</span> <button type="button" class="btn-sec" data-id="' + esc(x.id) + '" data-aba="' + ABA[x.tipo] + '">Abrir</button></li>').join("") + "</ul>" : '<p class="muted">Nada por aqui.</p>');
    }).join("");
    box.querySelectorAll("[data-id]").forEach((b) => { b.onclick = () => dashboard(b.dataset.aba, b.dataset.id); });
  }

  // Editor comum a todos os tipos. o = { id, tipo, padrao, campos(d), ler(), pronto?, voltar? }
  async function editor(box, o) {
    box.innerHTML = '<p class="muted">Carregando…</p>';
    const [a, h] = await Promise.all([sb.from("portal_conteudos").select("*").eq("id", o.id).maybeSingle(), sb.from("portal_historico").select("id,status,autor,criado_em,dados").eq("registro", o.id).order("id", { ascending: false }).limit(30)]);
    if (a.error) return erro(a.error);
    const row = a.data, versoes = (h.data || []).filter((v) => v.dados), original = !row && (o.tipo === "topico" || o.tipo === "atividades");
    const botoes = me.papel === "editor" ? ["rascunho", "revisao"] : ["rascunho", "revisao", "aprovado", "publicado"].concat(row && row.publicado ? ["arquivado"] : []);
    const desenhar = (d) => {
      box.innerHTML = '<p class="muted">Situação: ' + (row ? selo(row.status) + " · " + esc(row.atualizado_por) + " em " + quando(row.atualizado_em) + (row.publicado && row.status !== "publicado" ? " · o site mostra a última versão publicada" : "") : original ? "conteúdo original do site, ainda não editado." : "novo.") + "</p>" +
        '<form class="adm-card" id="adm-form">' + o.campos(d) + '<div class="adm-actions">' + botoes.map((s) => '<button type="button" data-st="' + s + '"' + (s === "publicado" ? "" : ' class="btn-sec"') + ">" + ACOES[s] + "</button>").join("") + (o.tipo === "config" ? "" : '<button type="button" class="btn-sec" id="adm-ver">Pré-visualizar</button>') +
        (row && o.voltar && me.papel === "owner" ? '<button type="button" class="btn-sec perigo" id="adm-del">Excluir</button>' : "") + (o.voltar ? '<button type="button" class="btn-sec" id="adm-voltar">Voltar à lista</button>' : "") + "</div></form>" +
        (versoes.length ? '<details class="adm-versoes"><summary>Versões anteriores (' + versoes.length + ')</summary><ul class="adm-list">' + versoes.map((v, i) => "<li>" + quando(v.criado_em) + " · " + esc(v.autor) + " · " + (STATUS[v.status] || "") + ' <button type="button" class="btn-sec" data-v="' + i + '">Trazer para o formulário</button></li>').join("") + "</ul></details>" : "");
      if (o.pronto) o.pronto(d);
      const f = $("adm-form");
      f.onsubmit = (e) => e.preventDefault();
      f.oninput = () => { sujo = true; };
      f.querySelectorAll("[data-st]").forEach((b) => { b.onclick = () => salvar(b.dataset.st, f); });
      if ($("adm-ver")) $("adm-ver").onclick = () => { const x = ler(); if (x) previa(o, x); };
      if ($("adm-voltar")) $("adm-voltar").onclick = () => { if (podeSair()) { sujo = false; o.voltar(); } };
      if ($("adm-del")) $("adm-del").onclick = async () => {
        if (!window.confirm("Excluir de vez? O texto continua no histórico.")) return;
        const r = await sb.from("portal_conteudos").delete().eq("id", o.id);
        if (r.error) return erro(r.error);
        if (row.dados.arquivo) await sb.storage.from("portal-biblioteca").remove([row.dados.arquivo]);
        sujo = false; await App.refresh(); await o.voltar(); msg("Excluído.", "ok");
      };
      box.querySelectorAll("[data-v]").forEach((b) => { b.onclick = () => { if (!podeSair()) return; desenhar(versoes[+b.dataset.v].dados); sujo = true; msg("Versão antiga no formulário. Salve ou publique para valer."); $("adm-form").scrollIntoView(); }; });
    };
    const ler = () => { try { return o.ler(); } catch (e) { msg(e.message, "err"); return null; } };
    async function salvar(st, f) {
      if (st === "arquivado" && !window.confirm(original || o.tipo === "topico" || o.tipo === "atividades" ? "Arquivar? O site volta a mostrar o conteúdo original." : "Arquivar? O conteúdo sai do site.")) return;
      const d = ler(); if (!d) return;
      const bs = f.querySelectorAll("button"); bs.forEach((b) => { b.disabled = true; });
      msg("Salvando…");
      const r = row ? await sb.from("portal_conteudos").update({ dados: d, status: st }).eq("id", o.id).eq("versao", row.versao).select("id") : await sb.from("portal_conteudos").insert({ id: o.id, tipo: o.tipo, dados: d, status: st }).select("id");
      bs.forEach((b) => { b.disabled = false; });
      if (r.error && r.error.code !== "23505") return erro(r.error);
      if (r.error || !r.data.length) return msg("Outra pessoa salvou este conteúdo enquanto você editava. Copie seu texto e abra o item de novo.", "err");
      sujo = false;
      if (st === "publicado" || st === "arquivado") await App.refresh();
      await editor(box, o);
      msg({ publicado: "Publicado! Já aparece no site.", arquivado: "Arquivado.", revisao: "Enviado para revisão.", aprovado: "Aprovado.", rascunho: "Rascunho salvo." }[st], "ok");
    }
    sujo = false;
    desenhar(row ? row.dados : o.padrao);
  }
  function previa(o, d) {
    const g = document.createElement("dialog");
    g.className = "previa"; g.setAttribute("aria-label", "Pré-visualização");
    g.innerHTML = '<p class="previa-bar"><strong>Pré-visualização</strong><button type="button" class="btn-sec">Fechar</button></p><div>' + App.preview(o.tipo, o.id, d) + "</div>";
    g.querySelector("button").onclick = () => g.close();
    g.onclose = () => g.remove();
    document.body.appendChild(g); g.showModal(); App.loadImages(g);
  }
  const area = (id, rot, v, rows) => '<label for="' + id + '">' + rot + '</label><textarea id="' + id + '" rows="' + (rows || 3) + '">' + esc(v) + "</textarea>";
  const campo = (id, rot, v, extra) => "<label>" + rot + '<input id="' + id + '" value="' + esc(v) + '" ' + (extra || "") + "></label>";
  const lista = (id, rot, itens, v) => "<label>" + rot + '<select id="' + id + '">' + itens.map((o) => "<option" + (o === v ? " selected" : "") + ">" + esc(o) + "</option>").join("") + "</select></label>";
  const val = (id) => $(id).value.trim();
  function escolher(box, rot, itens, abrir, montar) {
    box.innerHTML = '<label for="adm-sel">' + rot + '</label><select id="adm-sel">' + itens.map((t) => '<option value="' + t[0] + '"' + (t[0] === abrir ? " selected" : "") + ">" + esc(t[1]) + "</option>").join("") + '</select><div id="adm-ed"></div>';
    const s = $("adm-sel"); let atual = s.value;
    s.onchange = () => { if (!podeSair()) { s.value = atual; return; } atual = s.value; msg(""); montar($("adm-ed"), atual); };
    montar($("adm-ed"), atual);
  }

  function capitulos(box, abrir) {
    escolher(box, "Capítulo", TOPICOS, abrir, (b, id) => {
      const p = id.split(":"), x = D.top[p[1]][+p[2]];
      editor(b, {
        id, tipo: "topico", padrao: Object.assign({ imgs: (D.img[p[1]] || [])[+p[2]] || [] }, x),
        campos: (d) => area("f-t", "Texto do capítulo (deixe uma linha em branco entre parágrafos)", d.t.join("\n\n"), 14) + area("f-c", "Glossário (um por linha, no formato Termo: definição)", d.c.map((c) => /: /.test(c) || !D.glossario[c] ? c : c + ": " + D.glossario[c]).join("\n"), 5) + area("f-r", "Perguntas de revisão (uma por linha)", d.r.join("\n")) + area("f-f", "Referências (uma por linha)", d.f.join("\n")) + area("f-i", "Imagens: nome do artigo da Wikipédia em português (um por linha; o primeiro fica em destaque)", (d.imgs || []).join("\n")),
        ler: () => { const d = { t: val("f-t").split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean), c: lines(val("f-c")), r: lines(val("f-r")), f: lines(val("f-f")), imgs: lines(val("f-i")) }; if (!d.t.length) throw Error("O texto do capítulo não pode ficar vazio."); return d; }
      });
    });
  }
  function atividades(box, abrir) {
    escolher(box, "Conjunto de atividades", ATIVIDADES, abrir, (b, id) => editor(b, {
      id, tipo: "atividades", padrao: { itens: D.atividades[id.slice(4)] },
      campos: (d) => '<div id="f-ats">' + d.itens.map(umaAtividade).join("") + '</div><button type="button" class="btn-sec" id="f-mais">Adicionar atividade</button>',
      pronto: () => { $("f-mais").onclick = () => { $("f-ats").insertAdjacentHTML("beforeend", umaAtividade(["", "", "", ""])); sujo = true; $("f-ats").lastElementChild.querySelector("input").focus(); }; $("f-ats").onclick = (e) => { if (e.target.matches("[data-rm]")) { e.target.closest("fieldset").remove(); sujo = true; } }; },
      ler: () => { const itens = [...document.querySelectorAll("#f-ats fieldset")].map((f) => [...f.querySelectorAll("input,textarea")].map((i) => i.value.trim())); if (itens.some((i) => i.some((v) => !v))) throw Error("Preencha título, tipo, descrição e fonte de cada atividade."); return { itens }; }
    }));
  }
  const umaAtividade = (a) => '<fieldset><legend>Atividade</legend><div class="adm-grid"><label>Título<input value="' + esc(a[0]) + '"></label><label>Tipo<input value="' + esc(a[1]) + '"></label></div><label>Descrição<textarea rows="3">' + esc(a[2]) + '</textarea></label><label>Fonte<input value="' + esc(a[3]) + '"></label><button type="button" class="btn-sec" data-rm>Remover atividade</button></fieldset>';

  // Lista + editor, para questões e recursos.
  async function colecao(box, abrir, tipo, novo, montar) {
    const abre = (id) => { msg(""); editor(box, Object.assign({ id, tipo, voltar: () => colecao(box, null, tipo, novo, montar) }, montar)); };
    if (abrir) return abre(abrir);
    const { data, error } = await sb.from("portal_conteudos").select("id,status,dados").eq("tipo", tipo).order("atualizado_em", { ascending: false }).limit(500);
    if (error) return erro(error);
    box.innerHTML = '<p><button type="button" id="adm-novo">' + novo + '</button></p><label for="adm-filtro">Procurar</label><input id="adm-filtro" type="search"><ul class="adm-list">' + data.map((x) => "<li>" + selo(x.status) + " " + esc(rotulo(x.id, x.dados)) + ' <button type="button" class="btn-sec" data-id="' + esc(x.id) + '">Editar</button></li>').join("") + "</ul>" + (data.length ? "" : '<p class="muted">Nada cadastrado ainda.</p>');
    $("adm-novo").onclick = () => abre(tipo + ":" + crypto.randomUUID());
    $("adm-filtro").oninput = (e) => box.querySelectorAll("li").forEach((li) => { li.hidden = !li.textContent.toLowerCase().includes(e.target.value.toLowerCase()); });
    box.querySelectorAll("[data-id]").forEach((b) => { b.onclick = () => abre(b.dataset.id); });
  }
  function questoes(box, abrir) {
    return colecao(box, abrir, "questao", "Nova questão", {
      padrao: {},
      campos: (q) => area("q-en", "Enunciado", q.enunciado, 6) + area("q-al", "Alternativas (uma por linha, sem a letra; deixe vazio se for aberta)", (q.alternativas || []).join("\n"), 5) + '<div class="adm-grid">' + campo("q-gab", "Gabarito (letra)", q.gabarito, 'maxlength="1"') + lista("q-comp", "Componente", D.componentes, q.componente) + lista("q-fmt", "Formato", D.formatos, q.formato) + lista("q-dif", "Dificuldade", D.dificuldades, q.dificuldade) + campo("q-ex", "Exame", q.exame, 'placeholder="ENEM, UFMG, Autoral…"') + campo("q-ano", "Ano", q.ano, 'type="number" min="1990" max="2100"') + campo("q-hab", "Habilidade BNCC", q.habilidade) + "</div>" + area("q-exp", "Resolução comentada", q.explicacao, 4) + '<div class="adm-grid">' + campo("q-fon", "Fonte (link ou referência)", q.fonte) + campo("q-lic", "Licença ou direitos", q.licenca, 'placeholder="Autoral, uso autorizado…"') + "</div>",
      ler: () => { const q = { enunciado: val("q-en"), alternativas: lines(val("q-al")), gabarito: val("q-gab").toUpperCase(), componente: val("q-comp"), formato: val("q-fmt"), dificuldade: val("q-dif"), exame: val("q-ex"), ano: val("q-ano"), habilidade: val("q-hab").toUpperCase(), explicacao: val("q-exp"), fonte: val("q-fon"), licenca: val("q-lic") }; if (q.enunciado.length < 10) throw Error("Escreva o enunciado (pelo menos 10 caracteres)."); if (q.habilidade && !/^(EM13CHS[1-6]0[1-6]|EF0[6-9]ER0[1-8])$/.test(q.habilidade)) throw Error("Código BNCC inválido. Exemplos: EM13CHS101 ou EF06ER01."); return q; }
    });
  }
  const TIPOS = ["pdf", "png", "jpg", "jpeg", "webp", "mp3", "docx", "pptx"];
  function biblioteca(box, abrir) {
    return colecao(box, abrir, "recurso", "Novo recurso", {
      padrao: {},
      campos: (x) => '<div class="adm-grid">' + campo("r-tit", "Título", x.titulo) + lista("r-cat", "Categoria", D.categorias, x.categoria) + "</div>" + area("r-des", "Descrição", x.descricao) + '<div class="adm-grid">' + campo("r-aut", "Autor", x.autor) + campo("r-fon", "Fonte", x.fonte) + campo("r-lic", "Licença", x.licenca, 'placeholder="CC BY 4.0, autoral…"') + "</div>" + campo("r-url", "Link (https://…), se não for enviar arquivo", x.url, 'type="url"') + '<label for="r-file">Arquivo de até 10 MB (' + TIPOS.join(", ") + ')</label><input id="r-file" type="file" accept=".' + TIPOS.join(",.") + '"><input id="r-arq" type="hidden" value="' + esc(x.arquivo) + '"><p class="muted" id="r-atual">' + (x.arquivo ? "Arquivo enviado: " + esc(x.arquivo) : "Nenhum arquivo enviado.") + "</p>" + campo("r-alt", "Descrição da imagem para quem não enxerga (obrigatória em imagens)", x.alt),
      pronto: () => {
        $("r-file").onchange = async (e) => {
          const f = e.target.files[0]; if (!f) return;
          const ext = f.name.split(".").pop().toLowerCase();
          if (!TIPOS.includes(ext)) return msg("Tipo de arquivo não aceito.", "err");
          if (f.size > 10485760) return msg("O arquivo passa de 10 MB.", "err");
          msg("Enviando arquivo…");
          const nome = crypto.randomUUID() + "." + ext, r = await sb.storage.from("portal-biblioteca").upload(nome, f, { contentType: f.type });
          if (r.error) return msg("Não foi possível enviar o arquivo.", "err");
          if (!$("r-arq")) return;
          $("r-arq").value = nome; $("r-atual").textContent = "Arquivo enviado: " + f.name; sujo = true; msg("Arquivo enviado. Agora salve o recurso.", "ok");
        };
      },
      ler: () => { const x = { titulo: val("r-tit"), categoria: val("r-cat"), descricao: val("r-des"), autor: val("r-aut"), fonte: val("r-fon"), licenca: val("r-lic"), url: val("r-url"), arquivo: val("r-arq"), alt: val("r-alt") }; if (!x.titulo) throw Error("Dê um título ao recurso."); if (x.url && !/^https:\/\//.test(x.url)) throw Error("O link precisa começar com https://"); if (/\.(png|jpe?g|webp)$/.test(x.arquivo) && !x.alt) throw Error("Descreva a imagem para quem não enxerga."); return x; }
    });
  }
  function planejamento(box) {
    const P = D.planejamento;
    editor(box, {
      id: "plan:2027", tipo: "planejamento", padrao: { fundamentos: [], etapas: [] },
      campos: (d) => "<h2>Fundamentos curriculares</h2>" + P.fundamentos.map((f, i) => area("p-f" + i, esc(f), (d.fundamentos || [])[i])).join("") + P.etapas.map((e, i) => "<details" + (i ? "" : " open") + "><summary>" + esc(e) + "</summary>" + P.colunas.map((c, j) => area("p-" + i + "-" + j, esc(c), ((d.etapas || [])[i] || [])[j])).join("") + "</details>").join(""),
      ler: () => ({ fundamentos: P.fundamentos.map((f, i) => val("p-f" + i)), etapas: P.etapas.map((e, i) => P.colunas.map((c, j) => val("p-" + i + "-" + j))) })
    });
  }
  async function historico(box) {
    const { data, error } = await sb.from("portal_historico").select("registro,acao,status,autor,criado_em,dados").order("id", { ascending: false }).limit(200);
    if (error) return erro(error);
    box.innerHTML = data.length ? '<div class="table-wrap" tabindex="0" role="region" aria-label="Histórico de alterações"><table><thead><tr><th scope="col">Quando</th><th scope="col">Quem</th><th scope="col">O quê</th><th scope="col">Ação</th><th scope="col">Situação</th></tr></thead><tbody>' + data.map((x) => "<tr><td>" + quando(x.criado_em) + "</td><td>" + esc(x.autor || "sistema") + "</td><td>" + esc(x.registro.includes("@") ? "Equipe · " + x.registro : rotulo(x.registro, x.dados)) + "</td><td>" + esc(x.acao) + "</td><td>" + esc(STATUS[x.status] || PAPEL[x.status] || "—") + "</td></tr>").join("") + "</tbody></table></div>" : '<p class="muted">Nenhuma alteração registrada.</p>';
  }
  async function equipe(box, link) {
    const { data, error } = await sb.from("portal_admins").select("email,papel,user_id").order("criado_em");
    if (error) return erro(error);
    const papeis = (v) => Object.keys(PAPEL).map((p) => '<option value="' + p + '"' + (p === v ? " selected" : "") + ">" + PAPEL[p] + "</option>").join("");
    box.innerHTML = (link ? '<div class="note"><label for="eq-link"><strong>Link de acesso para ' + esc(link.email) + '</strong></label><input id="eq-link" readonly value="' + esc(link.url) + '"> <button type="button" id="eq-copiar">Copiar</button><p class="muted">Envie só para essa pessoa. Vale uma vez, por 7 dias, e não será mostrado de novo.</p></div>' : "") +
      '<ul class="adm-list">' + data.map((x) => { const e = esc(x.email); return "<li><b>" + e + "</b> " + (x.email === me.email ? "· " + PAPEL[x.papel] + " (você)" : '<select data-papel="' + e + '" aria-label="Papel de ' + e + '">' + papeis(x.papel) + "</select> " + (x.user_id ? "" : '<span class="muted">ainda não entrou</span> ') + '<button type="button" class="btn-sec" data-link="' + e + '">' + (x.user_id ? "Redefinir senha" : "Novo link") + '</button> <button type="button" class="btn-sec perigo" data-del="' + e + '">Remover</button>') + "</li>"; }).join("") + "</ul>" +
      '<form class="adm-card" id="adm-eq"><h2>Convidar pessoa</h2><div class="adm-grid"><label>E-mail<input id="eq-email" type="email" required></label><label>Papel<select id="eq-papel">' + papeis("editor") + '</select></label></div><p class="muted">Editor cria e envia para revisão. Revisor também aprova e publica. Administrador faz tudo, inclusive cuidar da equipe.</p><button type="submit">Adicionar e gerar link</button></form>';
    const gerar = async (email) => { const r = await convidar({ acao: "criar", email }); await equipe(box, r.token ? { email, url: location.origin + location.pathname + "#/admin?convite=" + r.token } : null); if (r.erro) msg(r.erro, "err"); else msg("Link criado.", "ok"); };
    if (link) window.scrollTo(0, 0);
    if (link) $("eq-copiar").onclick = () => navigator.clipboard.writeText(link.url).then(() => msg("Link copiado.", "ok"), () => $("eq-link").select());
    box.querySelectorAll("[data-link]").forEach((b) => { b.onclick = () => gerar(b.dataset.link); });
    box.querySelectorAll("[data-papel]").forEach((s) => { s.onchange = async () => { const r = await sb.from("portal_admins").update({ papel: s.value }).eq("email", s.dataset.papel); if (r.error) erro(r.error); else msg("Papel alterado.", "ok"); }; });
    box.querySelectorAll("[data-del]").forEach((b) => { b.onclick = async () => { if (!window.confirm("Remover " + b.dataset.del + " da equipe? O acesso termina na hora.")) return; const r = await sb.from("portal_admins").delete().eq("email", b.dataset.del); if (r.error) return erro(r.error); await equipe(box); msg("Removido.", "ok"); }; });
    $("adm-eq").onsubmit = async (e) => { e.preventDefault(); const email = val("eq-email").toLowerCase(), r = await sb.from("portal_admins").insert({ email, papel: val("eq-papel") }); if (r.error) return erro(r.error); gerar(email); };
  }
  function config(box) {
    editor(box, {
      id: "config:site", tipo: "config", padrao: {},
      campos: (d) => campo("c-mail", "E-mail de contato público (aparece nos termos e na política de privacidade)", d.contato, 'type="email"') + '<p class="muted">Prefira um e-mail diferente do que você usa para entrar no painel. Clique em Publicar para valer.</p>',
      ler: () => { const c = val("c-mail"); if (c && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c)) throw Error("E-mail inválido."); return { contato: c }; }
    });
  }
  function senha(box) {
    box.innerHTML = '<form class="adm-card" id="adm-s"><h2>Trocar senha</h2><label for="s-0">Senha atual</label><input id="s-0" type="password" autocomplete="current-password" required>' + senhaCampos + '<button type="submit">Trocar senha</button></form>';
    $("adm-s").onsubmit = async (e) => {
      e.preventDefault();
      const n = novaSenha(); if (!n) return;
      const atual = $("s-0").value, a = await sb.auth.signInWithPassword({ email: me.email, password: atual });
      if (a.error) return msg("A senha atual não confere.", "err");
      const r = await sb.auth.updateUser({ password: n, current_password: atual });
      if (r.error) return msg("Não foi possível trocar. Escolha outra senha.", "err");
      await sb.auth.signOut({ scope: "others" });
      $("adm-s").reset(); msg("Senha trocada.", "ok");
    };
  }
  window.PortalAdmin = { mount };
})();
