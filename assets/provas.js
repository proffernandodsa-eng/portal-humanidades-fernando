// Matrizes de cabeçalho, montador de provas e exportação em PDF. Só o painel carrega este arquivo.
// Matrizes e provas são privadas: o banco recusa publicá-las.
window.PortalProvas = function (H) {
  "use strict";
  const D = window.PORTAL, App = window.PortalApp, { $, esc, msg, area, campo, lista, val, lines, falta, sb, colecao, EXEMPLO } = H;
  const CM = 28.3465, clone = (x) => JSON.parse(JSON.stringify(x));
  const num = (v) => { const n = parseFloat(String(v == null ? "" : v).replace(",", ".")); return isFinite(n) ? n : 0; };
  const br = (n) => String(Math.round(n * 100) / 100).replace(".", ",");
  const PAPEIS = { "A4 (21 × 29,7 cm)": [595.28, 841.89], "Carta (21,6 × 27,9 cm)": [612, 792], "Ofício (21,6 × 35,6 cm)": [612, 1008], "Ofício 2 (21,6 × 33 cm)": [612, 935.43] };
  const FONTES = { "Arial": "Sans", "Times New Roman": "Serif", "Calibri": "Humana" };
  const A4 = Object.keys(PAPEIS)[0], CAMPOS = "Nome | Nº\nDisciplina | Turma | Data\nProfessor(a) | Valor | Nota";
  const BASE = { nome: "", cabecalho: "Escrito aqui", imagem: "", escola: "", linhas: "", campos: CAMPOS, moldura: "Sim", repetir: "Só na primeira página", papel: A4, sup: "3", inf: "2", esq: "3", dir: "2", fonte: "Arial", tamanho: "12", titulo: "14", entrelinhas: "1,5", espaco: "14", alinhamento: "Justificado", colunas: "1", numeracao: "Questão 1", alternativas: "A)", rodape: "", paginas: "Sim", instrucoes: "", sigla: "", resposta: "Linhas" };
  const MODELOS = {
    "Normas ABNT (A4, margens 3/2 cm, fonte 12, espaço 1,5)": {},
    "Prova escolar (margens 2 cm, fonte 11, espaço 1,15)": { sup: "1,5", inf: "1,5", esq: "2", dir: "2", tamanho: "11", titulo: "13", entrelinhas: "1,15", espaco: "12" },
    "Prova compacta em duas colunas (fonte 10)": { sup: "1,5", inf: "1,5", esq: "1,5", dir: "1,5", tamanho: "10", titulo: "12", entrelinhas: "1,15", espaco: "10", colunas: "2" },
    "Fonte ampliada para baixa visão (fonte 18)": { sup: "2", inf: "2", esq: "2", dir: "2", tamanho: "18", titulo: "22", entrelinhas: "1,5", espaco: "20", alinhamento: "Esquerda" },
    "Avaliação com quadro completo: nota, estudante e instruções (Calibri 11, margens 1,27 cm)": { cabecalho: "Quadro completo", sup: "1,27", inf: "1,27", esq: "1,27", dir: "1,27", fonte: "Calibri", tamanho: "11", titulo: "12", entrelinhas: "1,08", espaco: "16", numeracao: "QUESTÃO 01", alternativas: "a)", resposta: "Linhas dentro de um quadro", paginas: "Não", instrucoes: "Esta avaliação contém {questões} questões e vale {valor} pontos. Confira este exemplar.\nUse caneta com tinta azul ou preta.\nQuestões resolvidas com lápis ou rasuradas não serão revisadas.\nFaça letra legível e responda às questões com palavras próprias.\nDê respostas completas, bem estruturadas e não abrevie palavras.\nEmpregue a norma-padrão da língua para responder às questões.\nQuestões objetivas rasuradas serão anuladas.\nRespeite os espaços destinados às respostas." }
  };
  const semCabecalho = Object.assign({}, BASE, { campos: "", moldura: "Não" });

  // ---------- Geração do PDF ----------
  let motor;
  const carregar = () => motor || (motor = new Promise((ok, ruim) => {
    const s = document.createElement("script"); s.src = "assets/vendor/pdfmake.js";
    s.onload = () => ok(window.pdfMake); s.onerror = () => { motor = null; s.remove(); ruim(Error("Não foi possível carregar o gerador de PDF. Verifique a conexão.")); };
    document.head.appendChild(s);
  }));
  // O gerador só aceita png e jpg: toda imagem passa por aqui e sai em jpg com fundo branco.
  const urlImg = (n) => /^data:image\//.test(n) ? n : D.arquivos + encodeURIComponent(n); // a matriz padrão traz o logotipo dentro dela
  async function imagem(nome) {
    try {
      let b;
      if (/^data:/.test(nome)) { b = new Image(); b.src = nome; await b.decode(); }
      else { const r = await fetch(urlImg(nome)); if (!r.ok) throw 0; b = await createImageBitmap(await r.blob()); }
      const k = Math.min(1, 1800 / Math.max(b.width, b.height)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k));
      const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height);
      return { url: c.toDataURL("image/jpeg", 0.92), w: c.width, h: c.height };
    } catch (e) { throw Error("Não foi possível carregar uma das imagens. Verifique a conexão e tente de novo."); }
  }
  function medidas(m) {
    const p = PAPEIS[m.papel] || PAPEIS[A4], esq = num(m.esq) * CM, dir = num(m.dir) * CM, larg = p[0] - esq - dir, col = m.colunas === "2" ? (larg - 20) / 2 : larg;
    return { pag: { width: p[0], height: p[1] }, sup: num(m.sup) * CM, inf: num(m.inf) * CM, esq, dir, larg, col, tam: num(m.tamanho) || 12, tit: num(m.titulo) || 14, just: m.alinhamento === "Esquerda" ? "left" : "justify" };
  }
  const grade = (forte) => ({ hLineWidth: () => forte ? 0.8 : 0, vLineWidth: () => forte ? 0.8 : 0, paddingLeft: () => 5, paddingRight: () => 5, paddingTop: () => 4, paddingBottom: () => 4 });
  // Campos do aluno: uma linha do texto vira uma linha do quadro; "|" separa os espaços. Nome e professor ganham mais largura.
  function quadro(m, M, dados, corpo) {
    const forte = m.moldura === "Sim", tam = Math.min(M.tam, 14), auto = [[/^(disciplina|componente|matéria)/i, dados.componente], [/^(turma|série|ano)\b/i, dados.turma], [/^data/i, dados.data], [/^prof/i, dados.professor], [/^valor/i, dados.valor]];
    return lines(m.campos).map((l, j) => {
      const cs = l.split("|").map((c) => c.trim()).filter(Boolean), peso = cs.map((c) => /^(nome|estudante|alun)/i.test(c) ? 5 : /^(prof|disciplina|componente|escola)/i.test(c) ? 3 : /^(n[º°.o]|nº)/i.test(c) ? 1 : 1.6), soma = peso.reduce((a, b) => a + b, 0), util = M.larg - cs.length * 10 - (forte ? (cs.length + 1) * 0.8 : 0);
      const ws = peso.map((p) => util * p / soma);
      return { table: { widths: ws, body: [cs.map((c, i) => {
        const rot = c.replace(/:.*$/, "").trim(), dado = (c.match(/:\s*(.+)$/) || [])[1] || (auto.find((a) => a[0].test(rot) && a[1]) || [])[1] || "";
        const t = [{ text: rot + ": ", bold: true }];
        if (dado) t.push(String(dado)); else if (!forte) t.push("_".repeat(Math.max(3, Math.floor((ws[i] - (rot.length + 2) * tam * 0.6) / (tam * 0.557)))));
        return { text: t, fontSize: tam, lineHeight: 1.1, alignment: "left", noWrap: !dado, border: [true, j === 0 && !corpo, true, true] };
      })] }, layout: grade(forte) };
    });
  }
  const comVirgula = (n) => br(num(n)) + (Number.isInteger(num(n)) ? ",0" : "");
  // Quadro completo: logotipo, dados da prova e nota; estudante, nº e turma; instruções numeradas.
  // Medidas tiradas do modelo da escola: linhas sem folga, "Nº" com traço fino e os demais em negrito.
  function quadroCompleto(m, M, img, d) {
    const t = M.tam, w = [0.203, 0.565, 0.099, 0.133].map((p) => M.larg * p - 11.5), n = (x) => ({ text: x, bold: true }), traco = (l) => "_".repeat(Math.max(3, Math.floor(l / (t * 0.5))));
    const par2 = (x, y, recuo) => ({ columns: [{ width: "53.6%", text: x }, { width: "*", text: y, margin: [recuo || 0, 0, 0, 0] }] }), caixa = (rot, l, forte) => ({ stack: [n(rot), { text: traco(l), bold: forte }], alignment: "center" });
    const inst = lines(d.regras), regra = { colSpan: 4, stack: [Object.assign(n("I N S T R U Ç Õ E S"), { alignment: "center" })].concat(inst.map((x, i) => ({ columns: [{ width: 18, text: (i + 1) + "." }, { width: "*", text: x }] }))) };
    return [{ fontSize: t, lineHeight: 1, table: { widths: w, dontBreakRows: true, body: [
      [img ? { image: img.url, fit: [w[0], 59], alignment: "center", verticalAlignment: "middle" } : { text: m.escola || "", bold: true, alignment: "center", verticalAlignment: "middle" },
        { stack: [{ text: [n("TIPO DE VERIFICAÇÃO"), ": " + d.titulo], fontSize: t - 1, margin: [0, 0, 0, 1] },
          par2([n("VALOR: " + (num(d.valor) ? comVirgula(d.valor) : traco(30))), " pontos"], [n("DATA: " + (d.data || "____/____/______"))]),
          par2([n("DISCIPLINA"), ": " + (d.componente || "")], [n("ANO/SÉRIE: " + (d.turma || ""))], t * 2),
          { text: [n("PROFESSOR: "), d.professor || ""] }] },
        { colSpan: 2, stack: [n("NOTA:"), " ", " ", n(traco((w[2] + w[3] + 11.5) * 0.9))], alignment: "center" }, {}],
      [{ colSpan: 2, columns: [{ width: t * 6.7, text: "ESTUDANTE:", bold: true, margin: [t * 0.5, t * 0.6, 0, 0] }, { width: "*", text: traco((w[0] + w[1]) * 0.75), bold: true, margin: [t * 0.5, t * 1.05, 0, 0] }] }, {}, caixa("Nº.", w[2] * 0.96), caixa("TURMA:", w[3] * 0.97, true)]
    ].concat(inst.length ? [[regra, {}, {}, {}]] : []) }, layout: { hLineWidth: () => 0.5, vLineWidth: () => 0.5, paddingLeft: () => 5.4, paddingRight: () => 5.4, paddingTop: () => 0.5, paddingBottom: () => 0.5 } }];
  }
  function cabecalho(m, M, img, dados) {
    if (m.cabecalho === "Quadro completo") {
      if (dados.regras != null) return quadroCompleto(m, M, img, dados);
      m = Object.assign({}, m, { campos: "" }); // gabarito e textos do site: só logotipo e nome da escola
    }
    const fora = [], forte = m.moldura === "Sim";
    if (m.cabecalho === "Imagem pronta" && img) fora.push({ image: img.url, fit: [M.larg, 230], alignment: "center", margin: [0, 0, 0, m.campos ? 4 : 0] });
    else {
      const txt = [];
      if (m.escola) txt.push({ text: m.escola, bold: true, fontSize: M.tit, alignment: "center", lineHeight: 1.1 });
      lines(m.linhas).forEach((l) => txt.push({ text: l, fontSize: Math.min(M.tam, 12), alignment: "center", lineHeight: 1.1 }));
      if (img || txt.length) {
        const logo = img && { image: img.url, fit: [70, 70], alignment: "center" };
        const ws = logo ? [70, M.larg - 70 - 20 - (forte ? 2.4 : 0)] : [M.larg - 10 - (forte ? 1.6 : 0)];
        const l = { stack: txt.length ? txt : [{ text: " " }], verticalAlignment: "middle", border: [!logo, true, true, true] };
        fora.push({ table: { widths: ws, body: [logo ? [Object.assign(logo, { verticalAlignment: "middle", border: [true, true, false, true] }), l] : [l]] }, layout: grade(forte) });
      }
    }
    return fora.concat(quadro(m, M, dados, fora.length > 0 && !(m.cabecalho === "Imagem pronta" && img)));
  }
  // O gerador abre espaço depois de hífen e barra ao justificar: o hífen vira o "inseparável" e linha com link fica à esquerda.
  const hifen = (t) => String(t).replace(/([\p{L}\d])-(?=[\p{L}\d])/gu, "$1\u2011");
  const par = (t, M) => /https?:|www\./.test(t) ? { text: t, alignment: "left" } : { text: hifen(t), alignment: M.just };
  const texto = (t, M, extra) => {
    const out = []; let vazio = 0;
    String(t || "").trim().split("\n").forEach((l) => { if (!l.trim()) { vazio = 1; return; } out.push(Object.assign(par(l.trim(), M), { margin: [0, vazio && out.length ? 6 : 0, 0, 0] }, extra)); vazio = 0; });
    return out;
  };
  const pautas = (n) => ({ table: { widths: ["*"], heights: 20, dontBreakRows: true, body: Array.from({ length: n }, () => [{ text: " ", fontSize: 8, border: [false, false, false, true] }]) }, layout: { hLineWidth: (i) => i ? 0.6 : 0, vLineWidth: () => 0, hLineColor: () => "#666", paddingTop: () => 0, paddingBottom: () => 0 }, margin: [0, 4, 0, 0] });
  const quadroPautas = (n) => { const lado = (e, i, f) => ({ text: "", border: [e, !i, !e, f] }); return { table: { widths: [0, "*", 0], heights: (i) => i < n ? 21 : 3, body: Array.from({ length: n + 1 }, (_, i) => [lado(true, i, i === n), { text: " ", fontSize: i < n ? 6 : 2, border: [false, !i, false, true] }, lado(false, i, i === n)]) }, layout: { hLineWidth: () => 0.6, vLineWidth: () => 0.6, paddingLeft: () => 2, paddingRight: () => 2, paddingTop: () => 0, paddingBottom: () => 0 }, margin: [0, 6, 0, 0] }; };
  const espacoResposta = (b, m) => { const n = Math.min(60, Math.round(num(b.linhas))); return n > 0 ? [m.resposta === "Linhas dentro de um quadro" ? quadroPautas(n) : pautas(n)] : []; };
  const COMANDOS = /(?<![\p{L}])(O QUE É|O QUE|POR QU[EÊ]|EXPLIQUE|CITE|DESCREVA|COMPARE|ANALISE|IDENTIFIQUE|JUSTIFIQUE|DIFERENCIE|RELACIONE|COMENTE|DEFINA|DISCORRA|APRESENTE|ELABORE|RESPONDA|ARGUMENTE|INTERPRETE|APONTE|INDIQUE|ESCREVA|RESUMA)(?![\p{L}])/gu;
  // Verbo de comando escrito em maiúsculas sai em negrito.
  const comandos = (no) => typeof no.text === "string" && no.text.search(COMANDOS) >= 0 ? Object.assign({}, no, { text: no.text.split(COMANDOS).map((x, i) => ({ text: x, bold: i % 2 === 1 || !!no.bold })) }) : no;
  const valeNota = (p) => num(p) > 0 ? " (" + br(num(p)) + (num(p) >= 2 ? " pontos)" : " ponto)") : "";
  const origem = (q) => q.exame && q.exame !== "Autoral" ? " (" + [q.exame, q.ano].filter(Boolean).join(" ") + ")" : "";
  const letra = (m, i) => { const L = "ABCDEFGH"[i]; return { "A)": L + ")", "a)": L.toLowerCase() + ")", "(A)": "(" + L + ")", "(   )": "(   ) " + L }[m.alternativas] || L + ")"; };
  const numerado = (b) => b.t !== "texto";
  async function montarBloco(b, n, m, M) {
    const nos = [], esp = num(m.espaco);
    if (!numerado(b)) {
      if (b.titulo) nos.push({ text: b.titulo, bold: true, alignment: "center", margin: [0, 0, 0, 4], headlineLevel: 1 });
      String(b.texto || "").split(/\n\s*\n/).forEach((p) => { if (/^## /.test(p)) nos.push({ text: p.slice(3), bold: true, margin: [0, 6, 0, 2], headlineLevel: 1 }); else nos.push(...texto(p, M, { margin: [0, 0, 0, 4] })); });
      return nos.concat({ text: "", margin: [0, 0, 0, esp] });
    }
    const q = b.t === "questao" ? b.q : { enunciado: b.texto, alternativas: [] }, junto = /^1/.test(m.numeracao), alta = m.numeracao === "QUESTÃO 01", rot = junto ? n + (m.numeracao === "1)" ? ")" : ".") : alta ? "QUESTÃO " + String(n).padStart(2, "0") : "Questão " + n;
    const corpo = [], partes = String(q.enunciado || "").split(/\s*\[imagem\]\s*/); if (partes.length < 2) partes.unshift("");
    if (b.titulo) corpo.push({ text: b.titulo, bold: true });
    // Pergunta aberta com itens: cada linha iniciada por a), b)… ganha o próprio espaço de resposta.
    const itens = b.t === "aberta" && /^\s*b\)\s/m.test(b.texto || "") ? String(b.texto).split(/^\s*(?=[a-h]\)\s)/m) : [];
    if (itens.length) partes.splice(0, 9, "", /^[a-h]\)\s/.test(itens[0]) ? "" : itens.shift());
    for (let i = 0; i < partes.length; i++) {
      if (i === 1 && q.imagem) { const im = await imagem(q.imagem), w = Math.min(M.col, im.w * 0.55, 380); corpo.push({ image: im.url, alto: w * im.h / im.w, fit: [w, 300], alignment: "center", margin: [0, 6, 0, 6] }); }
      corpo.push(...texto(partes[i], M));
    }
    if (b.t === "aberta") corpo.forEach((x, i) => { corpo[i] = comandos(x); });
    const dentro = alta && [origem(q).slice(2, -1).replace(/ (\d{4})$/, " – $1") || (m.sigla ? m.sigla + " – " + (m.anoProva || "") : ""), num(b.pontos) > 0 ? comVirgula(b.pontos) + (num(b.pontos) >= 2 ? " pontos" : " ponto") : ""].filter(Boolean).join(" – ");
    const cab = [{ text: rot, bold: true, decoration: alta ? "underline" : undefined }, { text: alta ? (dentro ? " (" + dentro + ")" : "") : valeNota(b.pontos) + origem(q), bold: !junto }];
    if (junto && corpo[0] && corpo[0].text) corpo[0] = Object.assign({}, corpo[0], { text: [cab[0], { text: cab[1].text + " " }, { text: corpo[0].text, bold: !!corpo[0].bold }] });
    else corpo.unshift({ text: cab, margin: [0, 0, 0, alta ? 7 : 3], headlineLevel: 1 });
    const n0 = corpo.length, alts = (q.alternativas || []).map((a, i) => ({ columns: [{ width: m.alternativas === "(   )" ? M.tam * 2.9 : M.tam * 1.8, text: letra(m, i) }, Object.assign({ width: "*" }, par(a, M))], columnGap: 2, margin: [alta ? 18 : 0, 2, 0, 0] }));
    if (alts.length) corpo.push({ stack: alts, unbreakable: true, margin: [0, 5, 0, 0] });
    else if (!itens.length) corpo.push(...espacoResposta(b, m));
    // Nada de número sozinho no fim da página: questão pequena fica inteira; na grande, o começo e o fim ficam unidos.
    const alt = (x) => x.image ? Math.min(300, x.alto || 300) + 12 : x.stack ? x.stack.reduce((s, y) => s + alt(y.columns[1]) + 2, 5) : x.table ? x.table.body.length * 21 : ((typeof x.text === "string" ? x.text : (x.text || []).map((y) => y.text).join("")).length * M.tam * 0.5 / M.col + 1) * M.tam * 1.15 * (num(m.entrelinhas) || 1.15);
    const cabe = (xs, k) => xs.reduce((s, x) => s + alt(x), 0) < M.pag.height * k, bloco = (xs) => cabe(xs, 0.52) ? [{ stack: xs, unbreakable: true }] : xs;
    if (itens.length) {
      const gs = itens.map((t, i) => [{ columns: [{ width: M.tam * 1.8, text: t.slice(0, 2), bold: true }, { width: "*", stack: texto(t.slice(2), M).map(comandos) }], columnGap: 2, margin: [alta ? 18 : 0, i ? 10 : 6, 0, 0] }].concat(espacoResposta(b, m)));
      const altG = (g) => 2 * M.tam * 2 + num(b.linhas) * 21, junta = (xs) => altG() < M.pag.height * 0.5 ? [{ stack: xs, unbreakable: true }] : xs;
      const comeco = cabe(corpo, 0.3) ? junta(corpo.concat(gs[0])) : corpo.concat(junta(gs[0]));
      return comeco.concat(...gs.slice(1).map(junta), { text: "", margin: [0, 0, 0, esp] });
    }
    if (cabe(corpo, 0.32)) return bloco(corpo).concat({ text: "", margin: [0, 0, 0, esp] });
    const fim = corpo.length > n0 ? corpo.splice(n0 - 1) : [];
    let ate = corpo.findIndex((x) => x.image || (typeof x.text === "string" && x.text.length > 40)) + 1; if (!ate) ate = corpo.length;
    return bloco(corpo.splice(0, ate)).concat(corpo, fim.length ? bloco(fim) : [], { text: "", margin: [0, 0, 0, esp] });
  }
  async function gerar(m, dados, nos, nome) {
    msg("Preparando o PDF…");
    m = Object.assign({}, BASE, m);
    const pdf = await carregar(), M = medidas(m), img = m.imagem ? await imagem(m.imagem) : null, cab = () => cabecalho(m, M, img, dados), tem = cab().length > 0, base = location.href.split("#")[0].replace(/[^/]*$/, "") + "assets/vendor/fontes/Portal" + (FONTES[m.fonte] || "Sans");
    pdf.setFonts({ Texto: { normal: base + "-Regular.ttf", bold: base + "-Bold.ttf", italics: base + "-Italic.ttf", bolditalics: base + "-Bold.ttf" } });
    const estilo = { font: "Texto", fontSize: M.tam, lineHeight: num(m.entrelinhas) || 1.15 };
    let alto = M.sup, topo = cab();
    if (m.repetir === "Em todas as páginas" && tem) {
      // Mede a altura do cabeçalho em um documento de teste, para reservar o espaço certo em cada página.
      let y = 0;
      await pdf.createPdf({ pageSize: M.pag, pageMargins: [M.esq, 0, M.dir, 0], defaultStyle: estilo, content: cab().concat({ text: ".", id: "fim" }), pageBreakBefore: (no) => { if (no.id === "fim") y = no.startPosition.top; return false; } }).getBuffer();
      if (y > M.pag.height * 0.45) throw Error("O cabeçalho ocupa quase metade da página. Escolha “Só na primeira página” ou diminua a imagem.");
      alto = M.sup + y + 10; topo = [];
    }
    let miolo = nos.corpo;
    if (m.colunas === "2" && !nos.uma) miolo = [{ columns: [{ width: "*", stack: miolo }, { width: "*", text: "" }], columnGap: 20, snakingColumns: true }];
    const doc = {
      pageSize: M.pag, pageMargins: [M.esq, alto, M.dir, Math.max(M.inf, 28)], defaultStyle: estilo, info: { title: nome, creator: "Portal de Humanidades" },
      header: topo.length || !tem ? undefined : () => ({ stack: cab(), margin: [M.esq, M.sup, M.dir, 0] }),
      footer: (p, t) => ({ columns: [{ width: "*", text: m.rodape || "" }, { width: "auto", text: m.paginas === "Sim" ? p + " / " + t : "" }], columnGap: 10, fontSize: 9, lineHeight: 1, margin: [M.esq, Math.max(4, Math.min(M.inf, 60) / 2 - 6), M.dir, 0] }),
      pageBreakBefore: (no, f) => { const seg = f.getFollowingNodesOnPage(); return no.headlineLevel === 1 && m.colunas !== "2" && no.startPosition.verticalRatio > 0.9 && no.startPosition.top > alto && !!seg; },
      content: topo.concat(topo.length ? { text: "", margin: [0, 0, 0, 10] } : [], nos.inicio || [], miolo)
    };
    const blob = await pdf.createPdf(doc).getBlob(), a = document.createElement("a"), u = URL.createObjectURL(blob);
    a.href = u; a.download = (App.norm(nome).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "documento") + ".pdf"; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 60000);
    msg("PDF pronto: " + a.download, "ok");
  }
  const seguro = (f) => async (...x) => { try { await f(...x); } catch (e) { msg(e.message && /^(Não|O|Escolha|Coloque)/.test(e.message) ? e.message : "Não foi possível gerar o PDF. Tente de novo.", "err"); if (window.console) console.error(e); } };
  const titulo = (t, M, sub) => [{ text: t, bold: true, fontSize: M.tit, alignment: "center", lineHeight: 1.15, margin: [0, 0, 0, sub ? 2 : 10] }].concat(sub ? { text: sub, alignment: "center", fontSize: Math.min(M.tam, 12), margin: [0, 0, 0, 10] } : []);

  async function provaPDF(p, m, comentado) {
    if (!p.blocos.length) throw Error("Coloque pelo menos uma questão ou um texto antes de gerar o PDF.");
    m = Object.assign({}, BASE, m); if (comentado) Object.assign(m, { tamanho: "11", titulo: "14", entrelinhas: "1,15" }); const M = medidas(m), total = p.blocos.reduce((s, b) => s + (numerado(b) ? num(b.pontos) : 0), 0);
    const dados = Object.assign({}, p, { valor: p.valor || (total ? br(total) : "") }), corpo = []; let n = 0;
    if (!comentado) {
      m.anoProva = (String(p.data || "").match(/\d{4}/) || [new Date().getFullYear()])[0];
      for (const b of p.blocos) corpo.push(...await montarBloco(b, numerado(b) ? ++n : 0, m, M));
      const regras = String(p.instrucoes || m.instrucoes || "").replace(/\{quest(õ|o)es\}/gi, n).replace(/\{valor\}/gi, num(dados.valor) ? br(num(dados.valor)) : "____"), inst = texto(regras, M);
      if (m.cabecalho === "Quadro completo") return gerar(m, Object.assign(dados, { regras }), { corpo }, p.titulo);
      return gerar(m, dados, { inicio: titulo(p.titulo, M).concat(inst.length ? { stack: [{ text: "Instruções", bold: true }].concat(inst), margin: [0, 0, 0, 12] } : []), corpo }, p.titulo);
    }
    const quest = p.blocos.filter(numerado), linhasT = [["Questão", "Resposta", "Valor", "Origem", "Conteúdo"].map((t) => ({ text: t, bold: true }))];
    quest.forEach((b, i) => { const q = b.q || {}; linhasT.push([String(i + 1), q.gabarito || "Aberta", num(b.pontos) ? br(num(b.pontos)) : "—", b.t === "questao" ? [q.exame, q.ano].filter(Boolean).join(" ") || "—" : b.cap ? "Revise o capítulo" : "Elaboração do professor", [nomeConteudo(b.cap || q.capitulo), D.bncc(q)[0]].filter(Boolean).join("\n") || "—"]); });
    corpo.push({ table: { headerRows: 1, widths: ["auto", "auto", "auto", "auto", "*"], body: linhasT }, layout: "lightHorizontalLines", fontSize: Math.min(M.tam, 12), lineHeight: 1.1, margin: [0, 0, 0, 14] });
    quest.forEach((b, i) => {
      const q = b.q || {}, ex = b.t === "questao" ? q.explicacao : b.resposta; if (!ex && !q.fonte) return;
      corpo.push({ text: "Questão " + (i + 1) + (q.gabarito ? " · " + q.gabarito : ""), bold: true, margin: [0, 6, 0, 2], headlineLevel: 1 }, ...texto(ex, M));
      if (q.fonte) corpo.push({ text: "Fonte: " + q.fonte, fontSize: 9, lineHeight: 1.1, margin: [0, 2, 0, 0] });
    });
    return gerar(Object.assign({}, m, { campos: "", repetir: "Só na primeira página" }), dados, { inicio: titulo("Gabarito · " + p.titulo, M), corpo, uma: true }, "Gabarito " + p.titulo);
  }
  function capituloNos(x, t, k, M) {
    const h = (s) => ({ text: s, bold: true, margin: [0, 10, 0, 3], headlineLevel: 1 }), li = (tag, xs) => ({ [tag]: xs.map((s) => ({ text: s, margin: [0, 0, 0, 2] })) }), g = x.c.map((c) => { const q = c.split(/: | — /); if (!q[1] && Object.prototype.hasOwnProperty.call(D.glossario, c)) q[1] = D.glossario[c]; return { text: [{ text: q[0], bold: true }, q[1] ? ": " + q.slice(1).join(": ") : ""] }; });
    return titulo(t, M, k).concat(x.t.map((p) => /^## /.test(p) ? h(p.slice(3)) : Object.assign(par(p, M), { margin: [0, 0, 0, 6] })), g.length ? [h("Glossário"), { ul: g }] : [], x.r.length ? [h("Revise o capítulo"), li("ol", x.r)] : [], x.f.length ? [h("Para saber mais"), li("ul", x.f)] : []);
  }
  // Escolhe o que baixar e com qual cabeçalho. opcoes = [[rótulo, função(matriz, medidas) → [nome, nós]]]
  async function exportar(opcoes) {
    const ms = await listar(), g = document.createElement("dialog");
    g.className = "previa exportar"; g.setAttribute("aria-label", "Baixar em PDF");
    g.innerHTML = '<p class="previa-bar"><strong>Baixar em PDF</strong><button type="button" class="btn-sec">Fechar</button></p><form class="adm-card">' + (opcoes.length > 1 ? '<label>O que baixar<select id="ex-q">' + opcoes.map((o, i) => '<option value="' + i + '">' + esc(o[0]) + "</option>").join("") + "</select></label>" : "") +
      '<label>Formatação e cabeçalho<select id="ex-m"><option value="">Normas ABNT, sem cabeçalho de escola</option>' + ms.map((x) => '<option value="' + esc(x.id) + '">' + esc(x.dados.nome) + '</option>').join("") + '</select></label><button type="submit">Baixar PDF</button></form>';
    g.querySelector("button").onclick = () => g.close(); g.onclose = () => g.remove();
    g.querySelector("form").onsubmit = (e) => {
      e.preventDefault();
      const m = Object.assign({}, BASE, (ms.find((x) => x.id === g.querySelector("#ex-m").value) || { dados: semCabecalho }).dados), o = opcoes[g.querySelector("#ex-q") ? +g.querySelector("#ex-q").value : 0];
      g.close(); seguro(async () => { const [nome, corpo, dados] = await o[1](m, medidas(m)); await gerar(m, dados || {}, { corpo }, nome); })();
    };
    document.body.appendChild(g); g.showModal();
  }

  // ---------- Banco de questões ----------
  let B = [], MS = [], banco = null;
  const MARCAS = {}; // marcações por matriz: salvar a matriz redesenha a tela e não pode desmarcar
  async function carregarBanco() {
    if (banco) return banco;
    const r = await sb.from("portal_conteudos").select("id,dados").eq("tipo", "questao").in("status", ["rascunho", "revisao", "aprovado", "publicado"]).order("id").limit(1000); if (r.error) throw r.error;
    return (banco = r.data.map((x) => { const q = clone(x.dados); delete q.obs; return { id: x.id, cap: q.capitulo || "", comp: q.componente, rot: H.rotulo(x.id, q), sub: "", busca: ((H.TOPICOS.find((t) => t[0] === q.capitulo) || [])[1] || "") + " " + (q.habilidade || ""), corpo: q.enunciado, bloco: { t: "questao", id: x.id, q, pontos: "", linhas: "8" } }; }));
  }
  const acha = (x, ps) => { const s = x.norm || (x.norm = App.norm([x.rot, x.sub, x.busca, x.corpo].join(" "))); return ps.every((w) => s.includes(w)); };
  const verQuestao = (q) => '<p class="pre">' + esc(q.enunciado) + "</p>" + (q.imagem ? '<img class="q-img" loading="lazy" src="' + esc(D.arquivos + encodeURIComponent(q.imagem)) + '" alt="' + esc(q.imagemAlt) + '">' : "") + (q.alternativas || []).map((a, j) => "<p><b>" + "ABCDEFGH"[j] + ")</b> " + esc(a) + "</p>").join("") + "<p><b>Gabarito:</b> " + esc(q.gabarito || "resposta aberta") + "</p>" + (D.bncc(q)[1] ? '<p class="pre muted">BNCC ' + esc(D.bncc(q)[1]) + "</p>" : "");
  // Filtro por série e conteúdo. Série = "fil1", "soc2", "er8"…; conteúdo = id do capítulo.
  const SERIES = [...new Map(H.TOPICOS.map(([id, rot]) => [id.split(":")[1], rot.split(" · ").slice(0, 2)])).entries()];
  const conteudos = (k) => H.TOPICOS.filter(([id]) => id.split(":")[1] === k).map(([id, rot]) => [id, rot.split(" · ").slice(2).join(" · ")]);
  const nomeConteudo = (id) => ((H.TOPICOS.find((t) => t[0] === id) || [])[1] || "").replace(/^.*?\d+\. /, "");
  const opSeries = (geral) => [...new Set(SERIES.map(([, r]) => r[0]))].map((c) => '<optgroup label="' + esc(c) + '">' + (geral ? '<option value="' + esc(c) + '">' + esc(c) + ": todas</option>" : "") + SERIES.filter(([, r]) => r[0] === c).map(([k, r]) => '<option value="' + k + '">' + esc(r.join(" · ")) + "</option>").join("") + "</optgroup>").join("");
  const filtroSerie = (p) => '<label>Disciplina e série<select id="' + p + '-serie"><option value="">Todas</option>' + opSeries(true) + '</select></label><label>Conteúdo<select id="' + p + '-cont" disabled><option value="">Todos</option></select></label>';
  function ligarSerie(p, mudou) {
    const a = $(p + "-serie"), b = $(p + "-cont"); [a, b].forEach((x) => { x.oninput = (e) => e.stopPropagation(); });
    a.onchange = () => { const cs = conteudos(a.value); b.innerHTML = '<option value="">Todos</option>' + cs.map(([id, t]) => '<option value="' + id + '">' + esc(t) + "</option>").join(""); b.disabled = !cs.length; mudou(); };
    b.onchange = mudou;
  }
  const naSerie = (p) => { const s = val(p + "-serie"), c = val(p + "-cont"); return (x) => c ? x.cap === c : !s || x.comp === s || (x.cap || "").split(":")[1] === s; };
  const embaralhar = (xs) => { const a = xs.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // Tira n itens dos montes, um de cada conteúdo por vez, e devolve na ordem dos conteúdos.
  function sortear(montes, n) {
    const fila = embaralhar(montes.map((m, i) => ({ i, xs: embaralhar(m) }))), saiu = montes.map(() => []);
    for (let deu = true; n > 0 && deu;) { deu = false; for (const f of fila) if (n > 0 && f.xs.length) { saiu[f.i].push(f.xs.pop()); n--; deu = true; } }
    return saiu.flat();
  }
  const abertas = (cap) => { const q = cap.split(":"), x = (D.top[q[1]] || [])[+q[2]]; return ((x && x.r) || []).map((texto) => ({ t: "aberta", cap, titulo: "", texto, linhas: "6", pontos: "", resposta: "" })); };
  function dividir(bs, total) { const qs = bs.filter(numerado), c = Math.floor(total * 100 / qs.length); qs.forEach((b, i) => { b.pontos = br((c + (i < Math.round(total * 100) - c * qs.length ? 1 : 0)) / 100); }); }

  // Topo da aba Provas: escolhe série e conteúdos e o portal monta a prova.
  async function gerador(box) {
    const sec = document.createElement("section"); sec.className = "adm-card gerador"; sec.setAttribute("aria-labelledby", "g-t");
    sec.innerHTML = '<h2 id="g-t">Gerar prova por série e conteúdo</h2><p class="muted">Carregando…</p>'; box.prepend(sec);
    let xs; try { xs = await carregarBanco(); } catch (e) { sec.lastChild.textContent = "Não foi possível carregar as questões. Recarregue a página."; return; }
    if (!sec.isConnected) return;
    const provasDe = [...new Set(xs.map((x) => x.bloco.q.exame).filter(Boolean))].sort();
    sec.innerHTML = '<h2 id="g-t">Gerar prova por série e conteúdo</h2><p class="muted">Escolha a série, marque os conteúdos e diga quantas questões quer. O portal sorteia e divide entre os conteúdos; depois você troca ou ajusta o que quiser. As perguntas abertas vêm do “Revise o capítulo”.</p><form id="g-form">' +
      '<div class="adm-grid"><label>Disciplina e série<select id="g-serie"><option value="">Escolha…</option>' + opSeries() + '</select></label><label>Matriz (cabeçalho e formatação)<select id="g-mat">' + MS.map((x) => '<option value="' + esc(x.id) + '">' + esc(x.dados.nome) + "</option>").join("") + '<option value="">Normas ABNT, sem cabeçalho de escola</option></select></label><label>Vestibular<select id="g-exame"><option value="">Todos</option>' + provasDe.map((v) => "<option>" + esc(v) + "</option>").join("") + "</select></label></div>" +
      '<fieldset id="g-conts" hidden><legend>Conteúdos</legend><label class="g-op"><input type="checkbox" id="g-todos"> <b>Marcar todos</b></label><div id="g-lista"></div></fieldset>' +
      '<div class="adm-grid">' + campo("g-obj", "Questões do banco", "10", 'type="number" min="0" max="60"') + campo("g-ab", "Perguntas abertas", "0", 'type="number" min="0" max="30"') + campo("g-val", "Valor total da prova", "10", 'inputmode="decimal" maxlength="6"') + '</div><p class="muted" id="g-tem" role="status"></p><div class="adm-actions"><button type="submit">Gerar prova</button></div></form>';
    const marcados = () => [...sec.querySelectorAll("#g-lista input:checked")].map((i) => i.value), doBanco = (id) => xs.filter((x) => x.cap === id && (!val("g-exame") || x.bloco.q.exame === val("g-exame")));
    const contar = () => {
      const ids = marcados(), todos = sec.querySelectorAll("#g-lista input").length, q = ids.reduce((s, id) => s + doBanco(id).length, 0), a = ids.reduce((s, id) => s + abertas(id).length, 0);
      $("g-todos").checked = todos > 0 && ids.length === todos; $("g-todos").indeterminate = ids.length > 0 && ids.length < todos;
      $("g-tem").textContent = ids.length ? "Nos conteúdos marcados há " + q + (q === 1 ? " questão" : " questões") + " no banco e " + a + (a === 1 ? " pergunta aberta." : " perguntas abertas.") : "";
    };
    const pintar = (manter) => {
      const antes = manter ? marcados() : [], k = val("g-serie"); $("g-conts").hidden = !k;
      $("g-lista").innerHTML = conteudos(k).map(([id, t]) => { const n = doBanco(id).length; return '<label class="g-op"><input type="checkbox" value="' + id + '"' + (antes.includes(id) ? " checked" : "") + "> <span>" + esc(t) + ' <span class="muted">(' + (n ? n + (n === 1 ? " questão" : " questões") : "sem questões no banco") + ")</span></span></label>"; }).join("");
      contar();
    };
    $("g-serie").onchange = () => {
      pintar(); const tem = conteudos(val("g-serie")).some(([id]) => doBanco(id).length);
      // Série ainda sem questões no banco (hoje, Ensino Religioso): já sugere as perguntas abertas.
      if (val("g-serie") && !tem) { $("g-obj").value = "0"; if (!num(val("g-ab"))) $("g-ab").value = "5"; } else if (tem && !num(val("g-obj"))) { $("g-obj").value = "10"; $("g-ab").value = "0"; }
    };
    $("g-exame").onchange = () => pintar(true); $("g-lista").onchange = contar;
    $("g-todos").onchange = (e) => { sec.querySelectorAll("#g-lista input").forEach((i) => { i.checked = e.target.checked; }); contar(); };
    $("g-form").onsubmit = (e) => {
      e.preventDefault(); const k = val("g-serie"), ids = marcados(), no = Math.max(0, Math.round(num(val("g-obj")))), na = Math.max(0, Math.round(num(val("g-ab"))));
      if (!k) return msg("Escolha a disciplina e a série.", "err");
      if (!ids.length) return msg("Marque pelo menos um conteúdo.", "err");
      if (!(no + na)) return msg("Diga quantas questões a prova deve ter.", "err");
      const obj = sortear(ids.map(doBanco), no).map((x) => clone(x.bloco)), ab = sortear(ids.map(abertas), na), bs = obj.concat(ab);
      if (!bs.length) return msg("Não há questões no banco para esses conteúdos. Peça perguntas abertas ou marque outros conteúdos.", "err");
      const [comp, serie] = SERIES.find((x) => x[0] === k)[1], total = num(val("g-val")), falta = [obj.length < no && "só há " + obj.length + " no banco", ab.length < na && "só há " + ab.length + (ab.length === 1 ? " pergunta aberta" : " perguntas abertas")].filter(Boolean).join(" e ");
      if (total) dividir(bs, total);
      H.ir("provas", { base: { titulo: "Avaliação de " + comp, tipo: "Prova", matriz: val("g-mat"), componente: comp, turma: serie, valor: total ? br(total) : "", blocos: bs }, aviso: "Prova gerada com " + bs.length + (bs.length === 1 ? " questão" : " questões") + (falta ? " (" + falta + " para o que você marcou)" : "") + ". Confira, ajuste e salve." });
      window.scrollTo(0, 0);
    };
    contar();
  }
  // Aparece na aba Matrizes: marcar questões e abrir a prova já com a matriz escolhida. fixa = matriz aberta no formulário.
  async function bancoNaMatriz(box, fixa) {
    const sec = document.createElement("section"); sec.className = "adm-card banco"; sec.setAttribute("aria-labelledby", "k-tit");
    sec.innerHTML = '<h2 id="k-tit">Banco de questões</h2><p class="muted">Carregando…</p>'; box.appendChild(sec);
    let xs, ms = [];
    try { banco = null; [xs, ms] = await Promise.all([carregarBanco(), fixa ? [] : listar()]); } catch (e) { sec.lastChild.textContent = "Não foi possível carregar as questões. Recarregue a página."; return; }
    if (!sec.isConnected) return;
    const valores = (k) => [...new Set(xs.map((x) => String(x.bloco.q[k] || "")).filter(Boolean))].sort((a, b) => k === "ano" ? b - a : a.localeCompare(b));
    const filtro = (k, rot, todos) => "<label>" + rot + '<select data-f="' + k + '"><option value="">' + todos + "</option>" + valores(k).map((v) => "<option>" + esc(v) + "</option>").join("") + "</select></label>";
    sec.innerHTML = '<h2 id="k-tit">Banco de questões</h2><p class="muted">Marque as questões e clique em <b>Montar prova</b>. A prova abre com ' + (fixa ? "o cabeçalho desta matriz" : "a matriz que você escolher") + ", pronta para ajustar e baixar em PDF.</p>" +
      '<div class="adm-grid">' + (fixa ? "" : '<label>Matriz da prova<select id="k-mat">' + ms.map((x) => '<option value="' + esc(x.id) + '">' + esc(x.dados.nome) + "</option>").join("") + '<option value="">Normas ABNT, sem cabeçalho de escola</option></select></label>') + filtroSerie("k") + filtro("exame", "Vestibular", "Todos") + filtro("ano", "Ano", "Todos") + filtro("habilidade", "Habilidade BNCC", "Todas") + '<label>Procurar<input id="k-busca" type="search" placeholder="Tema, autor ou série"></label></div>' +
      '<p class="muted" id="k-achei" role="status"></p><ul class="adm-list" id="k-lista"></ul><button type="button" class="btn-sec" id="k-mais">Mostrar mais</button><div class="adm-bar"><span id="k-n" role="status"></span><span><button type="button" class="btn-sec" id="k-limpar">Desmarcar todas</button> <button type="button" id="k-ir">Montar prova</button></span></div>';
    const marcadas = MARCAS[fixa || ""] || (MARCAS[fixa || ""] = new Map()); let ate = 15, achei = [];
    const contar = () => { const n = marcadas.size; $("k-n").textContent = n ? n + (n === 1 ? " questão marcada" : " questões marcadas") : "Nenhuma questão marcada"; $("k-ir").disabled = $("k-limpar").disabled = !n; };
    const pintar = () => {
      $("k-achei").textContent = achei.length ? achei.length + (achei.length === 1 ? " questão encontrada" : " questões encontradas") + (achei.length > ate ? ", mostrando " + ate + "." : ".") : "Nada encontrado com esses filtros.";
      $("k-lista").innerHTML = achei.slice(0, ate).map((x) => { const q = x.bloco.q; return '<li><input type="checkbox" value="' + esc(x.id) + '"' + (marcadas.has(x.id) ? " checked" : "") + ' aria-label="Marcar: ' + esc(curto(x.rot, 90)) + '"><details><summary><b>' + esc([q.exame, q.ano, q.componente, q.tema, q.habilidade].filter(Boolean).join(" · ")) + "</b><br>" + esc(curto(q.enunciado, 110)) + "</summary>" + verQuestao(q) + "</details></li>"; }).join("");
      $("k-mais").hidden = achei.length <= ate;
    };
    const procurar = () => {
      const ps = App.norm(val("k-busca")).split(/\s+/).filter(Boolean), serve = naSerie("k"), fs = [...sec.querySelectorAll("[data-f]")].filter((f) => f.value);
      achei = xs.filter((x) => fs.every((f) => String(x.bloco.q[f.dataset.f]) === f.value) && serve(x) && acha(x, ps)); ate = 15; pintar();
    };
    let t; $("k-busca").oninput = () => { clearTimeout(t); t = setTimeout(() => { if (sec.isConnected) procurar(); }, 200); };
    sec.querySelectorAll("[data-f]").forEach((f) => { f.onchange = procurar; });
    ligarSerie("k", procurar);
    $("k-lista").onchange = (e) => { const x = xs.find((y) => y.id === e.target.value); if (!x) return; if (e.target.checked) marcadas.set(x.id, x); else marcadas.delete(x.id); msg(""); contar(); };
    $("k-mais").onclick = () => { const i = ate; ate += 15; pintar(); $("k-lista").children[i].querySelector("input").focus(); };
    $("k-limpar").onclick = () => { marcadas.clear(); contar(); pintar(); };
    $("k-ir").onclick = async () => {
      if (fixa) { let l; try { l = await listar(); } catch (e) { return H.erro(e); } if (!l.some((x) => x.id === fixa)) { msg("Salve a matriz primeiro. Depois monte a prova: as questões continuam marcadas.", "err"); return; } }
      if (!H.podeSair()) return;
      const bs = [...marcadas.values()].map((x) => clone(x.bloco)), conta = {}; bs.forEach((b) => { conta[b.q.componente] = (conta[b.q.componente] || 0) + 1; });
      const ks = [...new Set([...marcadas.values()].map((x) => (x.cap || "").split(":")[1]))], serie = ks.length === 1 && ks[0] ? (SERIES.find((x) => x[0] === ks[0]) || [0, []])[1][1] : "";
      marcadas.clear();
      H.ir("provas", { base: { titulo: "", tipo: "Prova", matriz: fixa || val("k-mat"), componente: Object.keys(conta).sort((a, b) => conta[b] - conta[a])[0], turma: serie, blocos: bs }, aviso: "Questões na prova. Dê um título, ajuste os valores e salve." });
      window.scrollTo(0, 0);
    };
    contar(); procurar();
  }

  // ---------- Matrizes ----------
  // Matriz padrão da escola: vem de portal_modelos. Se a equipe editar, vale a cópia salva em portal_conteudos com o mesmo id.
  let PADRAO = [];
  const ehPadrao = (id) => PADRAO.some((p) => p.id === id);
  async function padroes() { const r = await sb.from("portal_modelos").select("id,dados").order("id").limit(20); if (!r.error) PADRAO = r.data; return PADRAO; }
  async function listar() {
    const [r] = await Promise.all([sb.from("portal_conteudos").select("id,dados").eq("tipo", "matriz").order("id").limit(200), padroes()]); if (r.error) throw r.error;
    return PADRAO.filter((p) => !r.data.some((x) => x.id === p.id)).concat(r.data).sort((a, b) => ehPadrao(b.id) - ehPadrao(a.id) || a.dados.nome.localeCompare(b.dados.nome));
  }
  const medida = (id, rot, v, a, b, passo) => campo(id, rot, String(v).replace(",", "."), 'type="number" min="' + a + '" max="' + b + '" step="' + passo + '" inputmode="decimal"');
  function matrizForm(m) {
    m = Object.assign({}, BASE, m);
    return '<label for="m-modelo">Começar de uma formatação pronta (preenche as medidas para você)</label><select id="m-modelo"><option value="">Escolha, se quiser…</option>' + Object.keys(MODELOS).map((k) => "<option>" + esc(k) + "</option>").join("") + "</select>" +
      campo("m-nome", "Nome da matriz (só a equipe vê)", m.nome, 'placeholder="Exemplo: Prova bimestral, escola A" maxlength="80"') +
      "<h2>1. Cabeçalho</h2>" + lista("m-cab", "Como é o cabeçalho", ["Escrito aqui", "Imagem pronta", "Quadro completo"], m.cabecalho) + '<p class="muted">Use <b>Imagem pronta</b> se você já tem o cabeçalho da escola em foto ou print. Use <b>Escrito aqui</b> para digitar o nome da escola e, se quiser, enviar o logotipo. Use <b>Quadro completo</b> para o quadro com logotipo, tipo de verificação, valor, data, nota, estudante, turma e instruções: ele se preenche com os dados da prova.</p>' +
      '<label for="m-file" id="m-rot"></label><input id="m-file" type="file" accept=".png,.jpg,.jpeg,.webp"><input id="m-img" type="hidden" value="' + esc(m.imagem) + '"><div id="m-atual"></div>' +
      '<div id="m-escrito">' + campo("m-esc", "Nome da escola", m.escola) + area("m-lin", "Linhas abaixo do nome (uma por linha: endereço, ano letivo, etapa…)", m.linhas, 2) + "</div>" +
      '<div id="m-quadro">' + area("m-cam", "Campos do estudante", m.campos, 4) + '<p class="muted">Cada linha vira uma linha do quadro. Separe os espaços com a barra <b>|</b>. Para deixar algo já escrito, use dois-pontos, como em <b>Professor: Fernando</b>. Disciplina, turma, data, professor e valor são preenchidos com os dados da prova. Deixe vazio se a imagem já tem esses campos.</p>' + lista("m-mol", "Moldura em volta", ["Sim", "Não"], m.moldura) + "</div>" +
      area("m-ins", "Instruções padrão (uma por linha)", m.instrucoes, 4) + '<p class="muted">Entram em toda prova feita com esta matriz, se a prova não tiver instruções próprias. <b>{questões}</b> e <b>{valor}</b> viram os números da prova.</p>' +
      '<div class="adm-grid">' + lista("m-rep", "Onde o cabeçalho aparece", ["Só na primeira página", "Em todas as páginas"], m.repetir) + "</div>" +
      '<h2>2. Página e letra</h2><div class="adm-grid">' + lista("m-pap", "Papel", Object.keys(PAPEIS), m.papel) + medida("m-sup", "Margem de cima (cm)", m.sup, 0.5, 6, 0.1) + medida("m-inf", "Margem de baixo (cm)", m.inf, 0.5, 6, 0.1) + medida("m-esq", "Margem esquerda (cm)", m.esq, 0.5, 6, 0.1) + medida("m-dir", "Margem direita (cm)", m.dir, 0.5, 6, 0.1) +
      lista("m-fon", "Letra", Object.keys(FONTES), m.fonte) + medida("m-tam", "Tamanho da letra", m.tamanho, 7, 28, 0.5) + medida("m-tit", "Tamanho do título", m.titulo, 8, 36, 0.5) + lista("m-ent", "Espaço entre linhas", ["1", "1,08", "1,15", "1,5", "2"], m.entrelinhas) + medida("m-esp", "Espaço entre questões (pontos)", m.espaco, 0, 60, 1) + lista("m-ali", "Alinhamento", ["Justificado", "Esquerda"], m.alinhamento) + lista("m-col", "Colunas", ["1", "2"], m.colunas) + "</div>" +
      '<h2>3. Questões e rodapé</h2><div class="adm-grid">' + lista("m-num", "Numeração", ["Questão 1", "1.", "1)", "QUESTÃO 01"], m.numeracao) + lista("m-alt", "Alternativas", ["A)", "a)", "(A)", "(   )"], m.alternativas) + lista("m-pag", "Número da página", ["Sim", "Não"], m.paginas) + lista("m-res", "Espaço de resposta", ["Linhas", "Linhas dentro de um quadro"], m.resposta) + campo("m-sig", "Nome curto da escola nas questões próprias", m.sigla, 'maxlength="40"') + "</div><p class=\"muted\">O nome curto aparece na numeração <b>QUESTÃO 01</b>, como em (Escola – 2027 – 1,0 ponto). Questões de vestibular mostram a prova de origem.</p>" + campo("m-rod", "Texto do rodapé (opcional)", m.rodape, 'maxlength="160"');
  }
  function matrizLer() {
    const ids = { nome: "m-nome", cabecalho: "m-cab", imagem: "m-img", escola: "m-esc", linhas: "m-lin", campos: "m-cam", moldura: "m-mol", repetir: "m-rep", papel: "m-pap", sup: "m-sup", inf: "m-inf", esq: "m-esq", dir: "m-dir", fonte: "m-fon", tamanho: "m-tam", titulo: "m-tit", entrelinhas: "m-ent", espaco: "m-esp", alinhamento: "m-ali", colunas: "m-col", numeracao: "m-num", alternativas: "m-alt", rodape: "m-rod", paginas: "m-pag", instrucoes: "m-ins", sigla: "m-sig", resposta: "m-res" }, m = {};
    Object.entries(ids).forEach(([k, id]) => {
      const e = $(id); m[k] = val(id);
      if (e.type === "number") { const n = num(e.value); if (!e.value || n < +e.min || n > +e.max) falta(id, "Confira “" + e.closest("label").firstChild.textContent + "”: use um valor de " + br(+e.min) + " a " + br(+e.max) + "."); m[k] = br(n); }
    });
    if (!m.nome) falta("m-nome", "Dê um nome para a matriz.");
    if (m.cabecalho === "Imagem pronta" && !m.imagem) falta("m-file", "Envie a imagem do cabeçalho ou escolha “Escrito aqui”.");
    return m;
  }
  function matrizLigar() {
    const mostrar = () => {
      const pronta = $("m-cab").value === "Imagem pronta", n = $("m-img").value;
      $("m-escrito").hidden = pronta; $("m-quadro").hidden = $("m-cab").value === "Quadro completo"; $("m-rot").textContent = pronta ? "Imagem do cabeçalho (png, jpg ou webp, até 10 MB)" : "Logotipo da escola, se quiser (png, jpg ou webp, até 10 MB)";
      $("m-atual").innerHTML = n ? '<img class="q-img" src="' + esc(urlImg(n)) + '" alt="Imagem enviada"><p><button type="button" class="btn-sec" id="m-sem">Tirar a imagem</button></p>' : "";
      if (n) $("m-sem").onclick = () => { $("m-img").value = ""; $("m-file").value = ""; H.mudou(); mostrar(); };
    };
    $("m-cab").onchange = mostrar; mostrar();
    $("m-modelo").onchange = (e) => {
      const p = MODELOS[e.target.value]; if (!p) return; const v = Object.assign({}, BASE, p);
      Object.entries({ papel: "m-pap", sup: "m-sup", inf: "m-inf", esq: "m-esq", dir: "m-dir", tamanho: "m-tam", titulo: "m-tit", entrelinhas: "m-ent", espaco: "m-esp", alinhamento: "m-ali", colunas: "m-col" }).forEach(([k, id]) => { $(id).value = $(id).type === "number" ? v[k].replace(",", ".") : v[k]; });
      Object.entries({ cabecalho: "m-cab", fonte: "m-fon", numeracao: "m-num", alternativas: "m-alt", resposta: "m-res", paginas: "m-pag", instrucoes: "m-ins" }).forEach(([k, id]) => { if (p[k]) $(id).value = p[k]; }); mostrar();
      H.mudou(); msg("Medidas preenchidas. Você pode mudar cada uma.");
    };
    $("m-file").onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return; const ext = f.name.split(".").pop().toLowerCase();
      if (!["png", "jpg", "jpeg", "webp"].includes(ext)) return msg("Use uma imagem png, jpg ou webp. Se o cabeçalho está em Word ou PDF, tire um print dele.", "err");
      if (f.size > 10485760) return msg("A imagem passa de 10 MB.", "err");
      msg("Enviando imagem…");
      const nome = crypto.randomUUID() + "." + ext, r = await sb.storage.from("portal-biblioteca").upload(nome, f, { contentType: f.type });
      if (r.error) return msg("Não foi possível enviar a imagem.", "err");
      if (!$("m-img")) return;
      $("m-img").value = nome; H.mudou(); mostrar(); msg("Imagem enviada. Agora salve a matriz.", "ok");
    };
  }
  const AMOSTRA = () => ({ titulo: "Avaliação de demonstração", componente: "Filosofia", turma: "1ª série", instrucoes: "Leia cada questão com atenção.\nResponda à caneta azul ou preta.", blocos: [{ t: "questao", q: EXEMPLO, pontos: "1" }, { t: "aberta", texto: "Explique, com suas palavras, a diferença entre opinião e conhecimento. Dê um exemplo.", linhas: "6", pontos: "2" }, { t: "questao", q: EXEMPLO, pontos: "1" }] });
  const matrizes = (box, abrir) => colecao(box, abrir, "matriz", "Nova matriz", {
    privado: true, padrao: clone(BASE), extras: padroes, campos: matrizForm, ler: matrizLer, lista: (b) => bancoNaMatriz(b),
    pronto() { matrizLigar(); const b = $("adm-body"); if (!b.querySelector(".banco")) bancoNaMatriz(b, this.id); },
    pdfs: [["Baixar PDF de teste", seguro((m) => provaPDF(Object.assign(AMOSTRA(), m.instrucoes ? { instrucoes: "" } : {}), m))]]
  });

  // ---------- Provas e atividades ----------
  const TIPOS = ["Prova", "Atividade avaliativa", "Lista de exercícios", "Recuperação", "Simulado", "Trabalho"];
  async function provas(box, abrir) {
    box.innerHTML = '<p class="muted">Carregando…</p>'; banco = null;
    try { MS = await listar(); } catch (e) { return H.erro(e); }
    if (!box.isConnected) return;
    const achar = (id) => (MS.find((x) => x.id === id) || { dados: semCabecalho }).dados;
    return colecao(box, abrir, "prova", "Montar uma prova do zero", {
      privado: true, lista: gerador, padrao: { titulo: "", tipo: "Prova", matriz: MS[0] ? MS[0].id : "", componente: "Filosofia", blocos: [] },
      campos: (p) => (MS.length ? "" : '<p class="note">Você ainda não tem matriz. A prova sai na formatação da ABNT, sem cabeçalho de escola. Para usar o cabeçalho da sua escola, crie uma na aba <b>Matrizes</b>.</p>') +
        '<h2>1. Dados</h2><div class="adm-grid">' + campo("v-tit", "Título", p.titulo, 'placeholder="Exemplo: Avaliação do 1º bimestre" maxlength="140"') + lista("v-tip", "Tipo", TIPOS, p.tipo) + '<label>Matriz (cabeçalho e formatação)<select id="v-mat"><option value="">Normas ABNT, sem cabeçalho de escola</option>' + MS.map((x) => '<option value="' + esc(x.id) + '"' + (x.id === p.matriz ? " selected" : "") + ">" + esc(x.dados.nome) + "</option>").join("") + "</select></label>" + lista("v-com", "Disciplina", D.componentes, p.componente) + campo("v-tur", "Ano/série ou turma", p.turma, 'maxlength="60"') + campo("v-dat", "Data (deixe vazio para o estudante preencher)", p.data, 'maxlength="40"') + campo("v-pro", "Professor(a)", p.professor, 'maxlength="80"') + campo("v-val", "Valor total", p.valor, 'inputmode="decimal" maxlength="10"') + "</div>" + area("v-ins", "Instruções (vazio = usa as instruções da matriz)", p.instrucoes, 3) +
        '<h2>2. Questões e textos</h2><div id="v-blocos"></div><p id="v-soma" class="muted"></p><div class="adm-actions"><button type="button" class="btn-sec" data-novo="aberta">Escrever pergunta aberta</button><button type="button" class="btn-sec" data-novo="texto">Escrever texto de apoio</button><button type="button" class="btn-sec" id="v-div">Dividir o valor por igual</button></div><p class="muted">Pergunta com itens: comece as linhas com <b>a)</b>, <b>b)</b>… e cada item ganha o próprio espaço de resposta.</p>' +
        '<fieldset><legend>Acrescentar do portal</legend><div class="adm-grid"><label>De onde<select id="v-de"><option value="q">Banco de questões</option><option value="a">Atividades do site</option><option value="c">Texto de um capítulo</option></select></label>' + filtroSerie("v") + '<label>Procurar<input id="v-busca" type="search" placeholder="Exemplo: enem 2023 kant"></label></div><p id="v-achei" class="muted" role="status"></p><ul class="adm-list" id="v-lista"></ul></fieldset>',
      pronto: (p) => provaLigar(p),
      ler: () => {
        const p = { titulo: val("v-tit"), tipo: val("v-tip"), matriz: val("v-mat"), componente: val("v-com"), turma: val("v-tur"), data: val("v-dat"), professor: val("v-pro"), valor: val("v-val"), instrucoes: val("v-ins"), blocos: clone(B) };
        if (!p.titulo) falta("v-tit", "Dê um título para a prova.");
        p.blocos.forEach((b, i) => { if (b.t !== "questao" && !String(b.texto || "").trim()) falta("b-" + i, "Há uma pergunta ou texto vazio. Escreva ou remova."); });
        if (new Blob([JSON.stringify(p)]).size > 190000) throw Error("A prova ficou grande demais. Divida em duas.");
        return p;
      },
      pdfs: [["Baixar PDF", seguro((p) => provaPDF(p, achar(p.matriz)))], ["Baixar gabarito", seguro((p) => provaPDF(p, achar(p.matriz), true))]]
    });
  }
  const curto = (t, n) => { t = String(t || "").replace(/\s*\[imagem\]\s*|\s+/g, " ").trim(); return t.length > n ? t.slice(0, n) + "…" : t; };
  function blocoHTML(b, i, n) {
    const mini = (k, rot, extra) => "<label>" + rot + '<input data-k="' + k + '" value="' + esc(b[k]) + '" ' + (extra || "") + "></label>", q = b.q || {}, nome = b.t === "texto" ? "Texto de apoio" : "Questão " + n;
    const pontos = mini("pontos", "Valor", 'inputmode="decimal" maxlength="6"'), linhasC = mini("linhas", "Linhas para resposta", 'type="number" min="0" max="60"');
    return '<fieldset class="bloco" data-i="' + i + '"><legend>' + nome + "</legend>" + (b.t === "questao" ?
      '<p class="muted">' + esc([q.exame, q.ano, q.tema].filter(Boolean).join(" · ")) + (q.capitulo ? "<br>Conteúdo: " + esc(nomeConteudo(q.capitulo)) : "") + (D.bncc(q)[0] ? "<br>BNCC: " + esc(D.bncc(q)[0]) : "") + "</p><details><summary>" + esc(curto(q.enunciado, 150)) + "</summary>" + verQuestao(q) + '</details><div class="adm-grid">' + pontos + ((q.alternativas || []).length ? "" : linhasC) + "</div>" :
      mini("titulo", "Título (opcional)", 'maxlength="140"') + '<label for="b-' + i + '">' + (b.t === "texto" ? "Texto" : "Pergunta") + '</label><textarea id="b-' + i + '" data-k="texto" rows="4">' + esc(b.texto) + "</textarea>" + (b.t === "texto" ? "" : '<div class="adm-grid">' + pontos + linhasC + "</div>" + '<label>Resposta esperada (sai só no gabarito)<textarea data-k="resposta" rows="2">' + esc(b.resposta) + "</textarea></label>")) +
      '<div class="adm-actions"><button type="button" class="btn-sec" data-ac="-1" aria-label="Subir ' + nome + '"' + (i ? "" : " disabled") + '>↑ Subir</button><button type="button" class="btn-sec" data-ac="1" aria-label="Descer ' + nome + '"' + (i < B.length - 1 ? "" : " disabled") + '>↓ Descer</button>' + (b.t !== "texto" && (b.cap || q.capitulo) ? '<button type="button" class="btn-sec" data-ac="troca" aria-label="Trocar ' + nome + ' por outra do mesmo conteúdo">Trocar</button>' : "") + '<button type="button" class="btn-sec perigo" data-ac="0" aria-label="Remover ' + nome + '">Remover</button></div></fieldset>';
  }
  function provaLigar(p) {
    B = clone(p.blocos || []);
    const alvo = $("v-blocos");
    const somar = () => { const qs = B.filter(numerado), s = qs.reduce((a, b) => a + num(b.pontos), 0), t = num(val("v-val")); $("v-soma").textContent = qs.length ? qs.length + (qs.length === 1 ? " questão" : " questões") + " · soma dos valores: " + br(s) + (t && Math.abs(s - t) > 0.004 ? " (o valor total informado é " + br(t) + ")" : "") : "Nenhuma questão ainda. Procure no banco abaixo ou escreva a sua."; };
    const pintar = () => { let n = 0; alvo.innerHTML = B.map((b, i) => blocoHTML(b, i, numerado(b) ? ++n : 0)).join(""); somar(); };
    const por = (b) => { B.push(b); H.mudou(); pintar(); };
    pintar(); $("v-val").addEventListener("input", somar);
    alvo.oninput = (e) => { const f = e.target.closest("[data-i]"), k = e.target.dataset.k; if (k) { B[+f.dataset.i][k] = e.target.value; somar(); } };
    // Troca por outra questão do mesmo conteúdo, mantendo valor e linhas.
    const trocar = async (i) => {
      const b = B[i], cap = b.cap || b.q.capitulo; let xs;
      try { xs = b.t === "questao" ? (await carregarBanco()).filter((x) => x.cap === cap && !B.some((y) => y.id === x.id)).map((x) => x.bloco) : abertas(cap).filter((x) => !B.some((y) => y.texto === x.texto)); } catch (e) { return H.erro(e); }
      if (B[i] !== b || !alvo.isConnected) return;
      if (!xs.length) return msg("Não há outra questão desse conteúdo fora da prova.", "err");
      B[i] = Object.assign(clone(embaralhar(xs)[0]), { pontos: b.pontos, linhas: b.linhas }); H.mudou(); pintar(); procurar(); msg("Questão trocada por outra do mesmo conteúdo.", "ok");
      alvo.children[i].querySelector('[data-ac="troca"]').focus();
    };
    alvo.onclick = (e) => {
      const b = e.target.closest("[data-ac]"); if (!b) return; const i = +b.closest("[data-i]").dataset.i, ac = +b.dataset.ac;
      if (b.dataset.ac === "troca") return trocar(i);
      if (!ac) { if (!window.confirm("Remover este item da prova?")) return; B.splice(i, 1); } else B.splice(i + ac, 0, B.splice(i, 1)[0]);
      H.mudou(); pintar(); if (ac) { const f = alvo.children[i + ac], x = f.querySelector('[data-ac="' + ac + '"]'); (x.disabled ? f.querySelector('[data-ac="' + -ac + '"]') : x).focus(); } else procurar();
    };
    document.querySelectorAll("[data-novo]").forEach((x) => { x.onclick = () => { por({ t: x.dataset.novo, titulo: "", texto: "", linhas: "6", pontos: "" }); $("b-" + (B.length - 1)).focus(); }; });
    $("v-div").onclick = () => {
      const qs = B.filter(numerado), t = num(val("v-val")); if (!qs.length || !t) return msg("Informe o valor total e coloque as questões primeiro.", "err");
      dividir(B, t); H.mudou(); pintar();
    };
    const fontes = async (de) => {
      if (de === "a") return H.ATIVIDADES.flatMap(([id, rot]) => D.atividades[id.slice(4)].map((a) => ({ cap: id, comp: rot.split(" · ")[1], rot: a[0], sub: rot + " · " + a[1], corpo: a[2], bloco: { t: "aberta", titulo: a[0], texto: a[2], linhas: "8", pontos: "", resposta: "" } })));
      if (de === "c") return H.TOPICOS.map(([id, rot]) => { const q = id.split(":"), x = D.top[q[1]][+q[2]]; return { cap: id, comp: rot.split(" · ")[0], rot, sub: "", corpo: curto(x.t[0], 300), bloco: { t: "texto", titulo: rot.replace(/^.*?\d+\. /, ""), texto: x.t.filter((s) => !/^(Habilidades? BNCC|Na BNCC)/.test(s)).join("\n\n") } }; });
      return carregarBanco();
    };
    let vez = 0;
    const procurar = async () => {
      const eu = ++vez, ps = App.norm(val("v-busca")).split(/\s+/).filter(Boolean); let xs;
      try { xs = await fontes($("v-de").value); } catch (e) { return H.erro(e); }
      if (eu !== vez || !$("v-lista")) return;
      const serve = naSerie("v"), achei = xs.filter((x) => serve(x) && acha(x, ps));
      $("v-achei").textContent = achei.length ? achei.length + (achei.length === 1 ? " encontrado" : " encontrados") + (achei.length > 15 ? ". Mostrando os 15 primeiros; escreva mais palavras para afinar." : ".") : "Nada encontrado com essas palavras.";
      $("v-lista").innerHTML = achei.slice(0, 15).map((x, i) => { const ja = x.id && B.some((b) => b.id === x.id); return "<li><details><summary>" + esc(x.rot) + '</summary><p class="muted">' + esc(x.sub) + '</p><p class="pre">' + esc(x.corpo) + '</p></details><button type="button" class="btn-sec" data-por="' + i + '"' + (ja ? " disabled>Já está na prova" : ' aria-label="Adicionar ' + esc(curto(x.rot, 60)) + '">Adicionar') + "</button></li>"; }).join("");
      $("v-lista").querySelectorAll("[data-por]").forEach((b) => { b.onclick = () => { por(clone(achei[+b.dataset.por].bloco)); b.disabled = true; b.textContent = "Adicionado"; msg("Adicionado à prova.", "ok"); }; });
    };
    // A busca não conta como alteração da prova.
    $("v-busca").oninput = (e) => { e.stopPropagation(); clearTimeout(procurar.t); procurar.t = setTimeout(procurar, 200); };
    ligarSerie("v", procurar);
    $("v-de").oninput = (e) => e.stopPropagation(); $("v-de").onchange = procurar;
    $("v-busca").onkeydown = (e) => { if (e.key === "Enter") e.preventDefault(); };
    procurar();
  }

  // ---------- PDF dos conteúdos do site ----------
  const partes = (id) => { const k = id.split(":")[1], c = k.replace(/\d/g, ""), n = k.replace(/\D/g, ""); return { k, c, n, comp: { fil: "Filosofia", soc: "Sociologia", er: "Ensino Religioso" }[c], serie: n + (c === "er" ? "º ano" : "ª série"), titulos: c === "er" ? D.er[n].conteudos : D[c][n][1] }; };
  const conteudo = {
    topico: (id, d) => {
      const p = partes(id), i = +id.split(":")[2], dados = { componente: p.comp, turma: p.serie }, sub = p.comp + " · " + p.serie;
      return [["Só este capítulo", (m, M) => [p.titulos[i], capituloNos(d, p.titulos[i], sub, M), dados]],
        ["Todos os capítulos: " + sub, (m, M) => [sub, p.titulos.flatMap((t, j) => { const ns = capituloNos(j === i ? d : D.top[p.k][j], (j + 1) + ". " + t, sub, M); if (j) { if (m.colunas === "2") ns.unshift({ text: "", margin: [0, 0, 0, 24] }); else ns[0].pageBreak = "before"; } return ns; }), dados]]];
    },
    atividades: (id, d) => { const p = partes(id), n = "Atividades · " + p.comp + " · " + p.serie; return [["", (m, M) => [n, titulo(n, M).concat(d.itens.flatMap((a, i) => [{ text: (i + 1) + ". " + a[0], bold: true, margin: [0, 8, 0, 0], headlineLevel: 1 }, { text: a[1], italics: true }, ...texto(a[2], M), { text: "Fonte: " + a[3], fontSize: 9, lineHeight: 1.1, margin: [0, 2, 0, 0] }])), { componente: p.comp, turma: p.serie }]]]; },
    questao: (id, q) => [["", async (m, M) => ["Questão " + [q.exame, q.ano, q.tema].filter(Boolean).join(" "), (await montarBloco({ t: "questao", q, linhas: "8" }, 1, m, M)).concat({ text: "Gabarito: " + (q.gabarito || "resposta aberta"), bold: true }, texto(q.explicacao, M), q.fonte ? { text: "Fonte: " + q.fonte, fontSize: 9, margin: [0, 4, 0, 0] } : []), { componente: q.componente }]]],
    planejamento: (id, d) => [["", (m, M) => {
      const P = D.planejamento, h = (t) => ({ text: t, bold: true, margin: [0, 10, 0, 2], headlineLevel: 1 }), c = titulo("Planejamento 2027", M);
      P.fundamentos.forEach((f, i) => { if ((d.fundamentos || [])[i]) c.push(h(f), ...texto(d.fundamentos[i], M)); });
      P.etapas.forEach((e, i) => { const r = (d.etapas || [])[i] || []; if (r.some(Boolean)) c.push(h(e), ...P.colunas.flatMap((x, j) => r[j] ? [{ text: x, italics: true, margin: [0, 4, 0, 0] }, ...texto(r[j], M)] : [])); });
      if (c.length < 2) throw Error("O planejamento ainda está vazio.");
      return ["Planejamento 2027", c];
    }]]
  };
  return { matrizes, provas, pdfDe: (tipo) => conteudo[tipo] && ((d, id) => exportar(conteudo[tipo](id, d)).catch(H.erro)) };
};
