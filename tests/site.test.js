// Percorre o site inteiro no computador, no tablet e no celular. Uso: node tests/site.test.js [url]
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, ".."), errs = [], fail = (m) => errs.push(m);
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const PIX = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
// Mesmos cabeçalhos de segurança da produção (sem forçar https, que não existe no teste local).
const seg = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(root, "vercel.json"))).headers[0].headers.map((h) => [h.key, h.value.replace("; upgrade-insecure-requests", "")]));
const PUBLICADO = [
  { id: "top:fil1:0", tipo: "topico", publicado: { t: ["Texto publicado zebrafish."], c: [], r: [], f: [], imgs: [] } },
  { id: "questao:1", tipo: "questao", publicado: { enunciado: "<img src=x onerror='window.xss=1'> Enunciado?", alternativas: ["a", "b"], gabarito: "B", componente: "Filosofia", formato: "Charge", dificuldade: "Avançada", exame: "ENEM", fonte: "f", licenca: "l", capitulo: "top:fil1:0", imagem: "x.png", imagemAlt: "Figura" } },
  { id: "questao:2", tipo: "questao", publicado: { enunciado: "Antes\n\n[imagem]\n\nDepois", componente: "Sociologia", capitulo: "top:soc1:0", imagem: "y.png", imagemAlt: "Outra", explicacao: "e" } },
  { id: "recurso:1", tipo: "recurso", publicado: { titulo: "Recurso ruim", categoria: "Textos e fontes", autor: "a", fonte: "f", licenca: "l", url: "javascript:alert(1)" } }
];
(async () => {
  const srv = http.createServer((q, r) => {
    const f = path.join(root, q.url.split("?")[0] === "/" ? "index.html" : q.url.split("?")[0]);
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { ...seg, "content-type": mime[path.extname(f)] || "text/plain" }); r.end(b); });
  });
  await new Promise((ok) => srv.listen(0, ok));
  const base = process.argv[2] || `http://localhost:${srv.address().port}/`;
  const br = await chromium.launch();
  for (const [name, width] of [["computador", 1366], ["tablet", 820], ["celular", 375]]) {
    const page = await (await br.newContext({ viewport: { width, height: 800 } })).newPage();
    let mode = "ok", where = "";
    page.on("pageerror", (e) => fail(`${name} ${where}: erro JS ${e.message}`));
    page.on("response", (r) => { if (r.url().startsWith(base) && r.status() >= 400) fail(`${r.status()} ${r.url()}`); });
    await page.route("https://pt.wikipedia.org/**", (rt) => {
      const pages = {};
      new URL(rt.request().url()).searchParams.get("titles").split("|").forEach((t, i) => { pages[i + 1] = { title: t, pageimage: "x.png", thumbnail: { source: `https://upload.wikimedia.org/${mode}.png` } }; });
      return rt.fulfill({ json: { query: { pages } }, headers: { "access-control-allow-origin": "*" } });
    });
    await page.route(/^https:\/\/(upload|thumb)\.wikimedia\.org\//, (rt) => mode === "ok" ? rt.fulfill({ body: PIX, contentType: "image/png" }) : rt.abort());
    page.on("console", (m) => { if (/Content Security Policy/i.test(m.text())) fail(`${name} ${where}: ${m.text()}`); });
    let publicado = [];
    await page.route("https://*.supabase.co/**", (rt) => { const u = new URL(rt.request().url()).searchParams, cap = u.get("publicado->>capitulo"); return rt.fulfill({ json: publicado.filter((x) => (x.tipo === "questao") === (u.get("tipo") === "eq.questao") && (!cap || cap === "eq." + x.publicado.capitulo)), headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }); });
    const go = async (h) => { where = h; await page.evaluate((x) => { location.hash = x; }, h); await page.waitForTimeout(25); };
    await page.goto(base);
    const seen = new Set(["#/"]), queue = ["#/"]; let chapters = 0;
    while (queue.length) {
      const h = queue.shift(); await go(h);
      const s = await page.evaluate(() => {
        const ids = [...document.querySelectorAll("[id]")].map((e) => e.id);
        return { links: [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute("href")).filter((x) => x.startsWith("#/")), h1: document.querySelectorAll("h1").length, title: document.querySelector("h1")?.textContent, dup: ids.filter((x, i) => ids.indexOf(x) !== i), noalt: document.querySelectorAll("img:not([alt])").length, over: document.documentElement.scrollWidth - innerWidth, book: !!document.querySelector(".book"), curto: !!document.querySelector(".book-text") && (document.querySelectorAll(".book-text h2").length < 3 || document.querySelector(".book-text").textContent.split(/\s+/).length < 400 || /##/.test(document.querySelector(".book-text").textContent)), rodape: document.querySelectorAll('.foot a[href="#/termos"], .foot a[href="#/privacidade"]').length === 2 && /Site criado pelo professor Fernando/.test(document.querySelector(".foot").textContent), glos: [...document.querySelectorAll(".glossary dt")].filter((d) => !d.nextElementSibling || d.nextElementSibling.tagName !== "DD").length, undef: /undefined|\[object/.test(document.body.innerText) };
      });
      if (s.h1 !== 1) fail(`${name} ${h}: ${s.h1} H1`);
      if (s.title === "Página não encontrada") fail(`${name} ${h}: link quebrado`);
      if (s.dup.length) fail(`${name} ${h}: ids duplicados ${s.dup}`);
      if (s.noalt) fail(`${name} ${h}: imagem sem alt`);
      if (s.over > 0) fail(`${name} ${h}: rolagem horizontal ${s.over}px`);
      if (s.undef) fail(`${name} ${h}: texto indefinido na tela`);
      if (!s.rodape) fail(`${name} ${h}: rodapé incompleto`);
      if (s.glos) fail(`${name} ${h}: glossário sem definição`);
      if (s.curto) fail(`${name} ${h}: capítulo curto ou sem subtítulos`);
      if (s.book) chapters++;
      s.links.forEach((l) => { if (!seen.has(l)) { seen.add(l); queue.push(l); } });
    }
    if (chapters !== 73) fail(`${name}: ${chapters} capítulos, esperado 73`);
    const count = (sel) => page.locator(sel).count();
    await go("#/busca?q=EF08ER05"); if (!(await count(".results li"))) fail("busca por código");
    await go("#/busca?q=etica"); const a = await count(".results li"); await go("#/busca?q=%C3%A9tica"); if (!a || a !== await count(".results li")) fail("busca sem acento");
    await go("#/busca?q=" + encodeURIComponent('<img src=x onerror="window.xss=1">')); await page.waitForTimeout(100); if (await page.evaluate(() => window.xss)) fail("XSS na busca");
    await go("#/nao-existe"); if ((await page.locator("h1").textContent()) !== "Página não encontrada") fail("404");
    for (const x of ["constructor", "toString", "__proto__", "filosofia/constructor/1", "ensino-religioso/__proto__"]) { await go("#/" + x); if ((await page.locator("h1").textContent()) !== "Página não encontrada") fail("404 em " + x); }
    await go("#/atividades"); if (await count(".act") !== 30) fail("30 atividades");
    await go("#/filosofia/1/4"); await page.waitForTimeout(200); if (await count(".fig img") !== 3) fail(`${name}: imagens do capítulo`);
    mode = "falha"; await page.evaluate(() => { window.PORTAL.imgInfo = {}; }); await go("#/filosofia/1/3"); await page.evaluate(() => document.querySelectorAll("img").forEach((i) => { i.loading = "eager"; })); await page.waitForTimeout(2200);
    if (await count("figure")) fail(`${name}: figura não sumiu quando a imagem falhou`);
    publicado = PUBLICADO; await page.goto(base + "?2#/filosofia/1/1"); await page.reload(); await page.waitForTimeout(300);
    if (!(await page.locator(".book").textContent()).includes("zebrafish")) fail("conteúdo publicado não apareceu");
    if (await count(".q") !== 1 || await count(".q-img") !== 1) fail("questão no capítulo");
    await go("#/filosofia/1/2"); await page.waitForTimeout(100); if (await count(".q")) fail("questão no capítulo errado");
    await go("#/busca?q=zebrafish"); if (!(await count(".results li"))) fail("busca não acha conteúdo publicado");
    await go("#/banco-de-questoes"); await page.waitForTimeout(150); if (await count(".q") !== 2) fail("questão publicada"); if (await count(".q-img") !== 2 || (await page.locator("#q-list").textContent()).includes("[imagem]")) fail("imagem da questão"); await page.selectOption("#f-comp", "Sociologia"); if (await count(".q") !== 1) fail("filtro"); await page.fill("#f-q", "zzz"); if (await count(".q")) fail("filtro por palavra");
    await go("#/biblioteca"); if (await count('main a[href^="javascript"]') || !(await page.locator("main").textContent()).includes("Recurso ruim")) fail("link inseguro na biblioteca");
    if (await page.evaluate(() => window.xss)) fail("XSS em conteúdo publicado");
    if (width < 1240) { await page.click(".menu-btn"); if (!(await page.locator("#nav a").first().isVisible())) fail("menu do celular"); }
    console.log(`${name}: ${seen.size} páginas, ${chapters} capítulos`);
  }
  await br.close(); srv.close();
  console.log(errs.length ? "FALHAS:\n" + [...new Set(errs)].join("\n") : "Tudo certo.");
  process.exit(errs.length ? 1 : 0);
})();
