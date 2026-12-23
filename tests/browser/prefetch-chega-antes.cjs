/**
 * O PEDIDO DA TELA SAI NO TOQUE DESCENDO, OU SO DEPOIS DO CLIQUE?
 *
 * Essa e a unica pergunta. O ganho de tempo do prefetch e exatamente a
 * distancia entre esses dois instantes: uns 80-120ms num toque de
 * celular, que e quanto um pedaco de 20-50 KB leva para chegar.
 *
 * Nao estrangula a rede de proposito: em desenvolvimento o Vite serve
 * modulos soltos, entao latencia artificial mede o empacotador, nao o
 * site. O que se mede aqui e a ORDEM dos eventos, que nao depende disso.
 *
 * Dados ficticios via window.__testStore, servidor local.
 */
const { chromium } = require('playwright-core');
const BASE = 'http://localhost:5173';

(async () => {
  const nav = await chromium.launch({
    executablePath: process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome',
    args: ['--no-sandbox'],
  });
  const falhas = [];
  const diz = (ok, t, e = '') => { console.log(`${ok ? '  ok  ' : ' FALHA'} ${t}${e ? '  — ' + e : ''}`); if (!ok) falhas.push(t); };

  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const pg = await ctx.newPage();
  await pg.goto(`${BASE}/?master`, { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(4000);

  /*
    SO VALE DEPOIS DO LOGIN.

    Com o Firestore inalcancavel (rede fechada, offline, chave ausente) o
    app fica na tela de entrada e nao existe navegacao para tocar. Medir
    ali daria um "ok" que nao significa nada — a primeira versao deste
    arquivo tocou o botao "Entrar" e reportou falha de prefetch numa tela
    que nem tem abas. Melhor dizer em voz alta que nao mediu.
  */
  const naEntrada = await pg.evaluate(() =>
    !!document.querySelector('[class*="login"], [class*="entrada"]') ||
    /entrar|acessar a mesa/i.test(document.body.innerText.slice(0, 600)));
  if (naEntrada) {
    console.log('\n  PULADO: o app esta na tela de entrada — o Firestore nao respondeu.');
    console.log('  Este teste mede a navegacao autenticada; rode onde o banco alcanca.\n');
    await nav.close();
    process.exit(0);
  }

  const botoes = await pg.$$('button');
  const abas = [];
  for (const b of botoes) {
    const t = (await b.innerText().catch(() => '')).trim().toLowerCase();
    const cls = (await b.getAttribute('class')) || '';
    if (t && t.length < 22 && !t.includes('menu') && !cls.includes('active')) abas.push({ b, t });
  }
  diz(abas.length > 0, 'achei abas para tocar', `${abas.length}`);
  if (!abas.length) { await nav.close(); process.exit(1); }

  /* Marca o instante de cada pedido de modulo e de cada evento do dedo. */
  await pg.evaluate(() => { window.__linha = []; });
  pg.on('request', r => { if (/\.(jsx?|mjs)(\?|$)/.test(r.url())) pg.evaluate(u => window.__linha.push({ o: 'pedido', t: performance.now(), u }), r.url().slice(-40)).catch(() => {}); });

  const alvo = abas[0];
  const cx = await alvo.b.boundingBox();
  if (!cx) { console.log('  (aba fora da tela)'); await nav.close(); process.exit(1); }

  await pg.evaluate(() => {
    const marcar = o => () => window.__linha.push({ o, t: performance.now() });
    document.addEventListener('touchstart', marcar('toque-desce'), { capture: true });
    document.addEventListener('click', marcar('clique-sobe'), { capture: true });
  });

  await pg.touchscreen.tap(cx.x + cx.width / 2, cx.y + cx.height / 2);
  await pg.waitForTimeout(1200);

  const linha = await pg.evaluate(() => window.__linha);
  const desce = linha.find(e => e.o === 'toque-desce');
  const sobe = linha.find(e => e.o === 'clique-sobe');
  const pedidos = linha.filter(e => e.o === 'pedido');

  console.log(`\n  aba tocada: "${alvo.t}"`);
  if (desce && sobe) console.log(`  toque desce -> clique sobe: ${(sobe.t - desce.t).toFixed(0)}ms`);
  console.log(`  pedidos de modulo apos o toque: ${pedidos.length}`);

  diz(!!desce, 'o toque descendo foi registrado');
  const antesDoClique = desce && sobe ? pedidos.filter(p => p.t >= desce.t && p.t <= sobe.t + 10).length : 0;
  diz(antesDoClique > 0,
    'o download comeca no toque descendo, antes do clique subir',
    `${antesDoClique} pedido(s) nessa janela`);

  /* E o esqueleto: so pode aparecer se a espera passar de 160ms. */
  let viu = false, quando = 0;
  const t0 = Date.now();
  for (let i = 0; i < 30; i++) {
    if (await pg.$('.lazy-page-skeleton')) { viu = true; quando = Date.now() - t0; break; }
    await pg.waitForTimeout(20);
  }
  console.log(`  "Abrindo registro...": ${viu ? `apareceu aos ${quando}ms` : 'nao apareceu'}`);

  await nav.close();
  console.log(falhas.length ? `\n${falhas.length} falha(s)\n` : '\nTudo certo.\n');
  process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
