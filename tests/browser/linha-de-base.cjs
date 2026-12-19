/**
 * A LINHA DE BASE — MEDIR ANTES DE EDITAR
 *
 * Um roteiro fixo, rodado igual antes e depois: mesmo mapa, mesma janela,
 * mesma quantidade de tokens, mesmos gestos. O que sair daqui vale como
 * comparação; o que for medido de outro jeito, não.
 *
 * O QUE ESTA BANCADA PODE E NÃO PODE DIZER — e isto importa mais que os
 * números, porque número sem o seu limite vira promessa:
 *
 *   PODE   comparar a MESMA coisa antes e depois. A máquina é a mesma, o
 *          roteiro é o mesmo, e a diferença entre as duas rodadas é o que
 *          o trabalho fez.
 *
 *   NÃO PODE  dizer como vai ficar no desktop do jogador. Aqui o vídeo é
 *          por software (swiftshader) e a máquina tem dois núcleos: os
 *          quadros são muito piores que os de qualquer placa de verdade.
 *          Ler "66ms por quadro" como "15 fps na casa dele" é errado.
 *
 *   NÃO PODE  medir GPU. Não há uma. Onde o pedido fala em GPU, o que dá
 *          para medir é quanto trabalho se tirou do caminho — camadas,
 *          filtros, repinturas — e não o consumo dela.
 *
 * Rodar:
 *   npx vite --config tests/browser/vite.config.mjs
 *   node tests/browser/linha-de-base.cjs antes    (ou: depois)
 *
 * Grava em /tmp/medidas-<rótulo>.json e imprime a tabela.
 */
const { chromium } = require('playwright');
const { writeFileSync, readFileSync, existsSync } = require('node:fs');

const CHROME = process.env.CHROME || process.env.CHROMIUM_PATH
  || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const BASE = process.env.URL || 'http://127.0.0.1:4179';
const ROTULO = process.argv[2] || 'antes';
const SAIDA = `/tmp/medidas-${ROTULO}.json`;

/* A janela é fixa. Mudar o tamanho entre as duas rodadas inventa uma
   diferença que não é do código. */
const JANELA = { width: 1440, height: 900 };
const TOKENS = 14;

/* ═══════════════════════════════════════════════════════════════════
   O MAPA DO ROTEIRO

   Desenhado na própria página, sempre igual: um mapa de 2048x1408 com
   ruído, que é o que um mapa de mesa tem de pior para o navegador —
   área grande e nada que se repita.
   ═══════════════════════════════════════════════════════════════════ */
const semearMesa = (tokens) => {
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 1408;
  const g = c.getContext('2d');
  g.fillStyle = '#1a1510'; g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(${90 + (i % 60)},${70 + (i % 40)},${50 + (i % 30)},0.5)`;
    g.fillRect((i * 97) % c.width, (i * 61) % c.height, 14, 14);
  }
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1;
  for (let x = 0; x < c.width; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, c.height); g.stroke(); }
  for (let y = 0; y < c.height; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(c.width, y); g.stroke(); }

  /* Os nomes dos documentos são os do site, conferidos em
     map-collaboration.cjs: mapa, ativo e tokens moram em três lugares. */
  window.__testStore.set('battlemaps/base', {
    id: 'base', nome: 'Mapa da linha de base', img: c.toDataURL('image/png'),
  });
  window.__testStore.set('config/battlemap_active', { activeId: 'base' });
  window.__testStore.set('battlemap_tokens/base', {
    tokens: Array.from({ length: tokens }, (_, i) => ({
      id: `t${i}`, nome: `Peça ${i}`, tipo: i % 3 === 0 ? 'inimigo' : 'aliado',
      x: 8 + (i * 6) % 84, y: 10 + (i * 11) % 76,
      size: 70, hp: 10, maxHp: 10,
    })),
  });
};

/* ═══════════════════════════════════════════════════════════════════
   OS QUADROS

   Mediana e p95 do intervalo entre quadros, e quantas TRAVADAS houve —
   quadro acima de 100ms, que é onde a mão sente o arrasto parar. A
   mediana sozinha esconde travada: dez quadros bons e um de 300ms dão
   uma mediana boa e uma experiência ruim.
   ═══════════════════════════════════════════════════════════════════ */
const medirQuadros = (ms) => new Promise(ok => {
  const t = []; let last = performance.now(); const fim = last + ms;
  const passo = agora => {
    t.push(agora - last); last = agora;
    if (agora < fim) requestAnimationFrame(passo);
    else {
      const uteis = t.slice(3).sort((a, b) => a - b);
      if (!uteis.length) { ok({ mediana: 0, p95: 0, travadas: 0, quadros: 0 }); return; }
      ok({
        mediana: +uteis[Math.floor(uteis.length / 2)].toFixed(1),
        p95: +uteis[Math.floor(uteis.length * 0.95)].toFixed(1),
        travadas: uteis.filter(v => v > 100).length,
        quadros: uteis.length,
      });
    }
  };
  requestAnimationFrame(passo);
});

const retratoDeRecursos = () => {
  const r = performance.getEntriesByType('resource');
  return {
    recursos: r.length,
    bytes: Math.round(r.reduce((s, x) => s + (x.transferSize || x.encodedBodySize || 0), 0) / 1024),
    memoriaMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null,
    assinaturas: typeof window.__ouvintes === 'function' ? window.__ouvintes().length : null,
    leituras: (window.__reads || []).length,
  };
};

async function arrastar(p, seletor, passos = 26) {
  const caixa = await p.locator(seletor).first().boundingBox();
  if (!caixa) return false;
  await p.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
  await p.mouse.down();
  for (let i = 1; i <= passos; i++) {
    await p.mouse.move(caixa.x + caixa.width / 2 + i * 9, caixa.y + caixa.height / 2 + i * 5);
  }
  await p.mouse.up();
  return true;
}

(async () => {
  const navegador = await chromium.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader',
      '--enable-precise-memory-info', '--js-flags=--expose-gc'],
  });
  const contexto = await navegador.newContext({ viewport: JANELA });
  const p = await contexto.newPage();
  const errosJS = [];
  p.on('pageerror', e => errosJS.push(e.message));

  const medidas = { rotulo: ROTULO, quando: new Date().toISOString(), janela: JANELA, tokens: TOKENS };

  /* ── 1. ABERTURA DO MAPA ──────────────────────────────────────── */
  const t0 = Date.now();
  await p.goto(`${BASE}/?map&master`, { waitUntil: 'domcontentloaded' });
  await p.evaluate(semearMesa, TOKENS);
  await p.waitForSelector('[data-token-id]', { timeout: 30000 });
  medidas.aberturaDoMapaMs = Date.now() - t0;
  await p.waitForTimeout(2500);

  medidas.emRepouso = await p.evaluate(medirQuadros, 1600);
  medidas.recursos = await p.evaluate(retratoDeRecursos);

  /* ── 2. ARRASTO DE TOKEN ──────────────────────────────────────── */
  const medindoArrasto = p.evaluate(medirQuadros, 2200);
  await arrastar(p, '[data-token-id]');
  medidas.arrastando = await medindoArrasto;

  /* ── 3. ZOOM ──────────────────────────────────────────────────────
     Pelos botões + e −, que é como o mapa aproxima. A roda do mouse NÃO
     dá zoom aqui, e a primeira versão deste roteiro girava a roda achando
     que dava: media uma página parada e dava 16,7ms de presente. */
  const subirZoom = () => p.evaluate(() => {
    const botao = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === '+');
    if (botao) botao.click();
    return Boolean(botao);
  });
  const medindoZoom = p.evaluate(medirQuadros, 2400);
  for (let i = 0; i < 8; i++) { await subirZoom(); await p.waitForTimeout(140); }
  medidas.zoom = await medindoZoom;
  medidas.zoomChegouA = await p.evaluate(() => {
    const campo = [...document.querySelectorAll('*')].find(e => /^\d+%$/.test(e.textContent?.trim() || ''));
    return campo ? campo.textContent.trim() : null;
  });

  /* Com o mapa aproximado, arrastar de novo: é aí que o trabalho aparece,
     porque a camada desenhada é maior que a tela. */
  const medindoArrastoComZoom = p.evaluate(medirQuadros, 2200);
  await arrastar(p, '[data-token-id]');
  medidas.arrastandoComZoom = await medindoArrastoComZoom;

  /* ── 4. TELA CHEIA ────────────────────────────────────────────── */
  /* `requestFullscreen` sem gesto é recusado no navegador sem interface.
     O que o site faz na tela cheia é entrar no modo expandido do mapa, e
     é esse estado — o que pesa — que dá para alcançar aqui. */
  /* "Preencher tela completa" é o botão certo. `⤢`, que parece, é
     "Ajustar à tela" — ele ZERA o zoom, e clicá-lo desfazia justamente o
     estado que esta medida existe para medir. */
  const expandiu = await p.evaluate(() => {
    const botao = [...document.querySelectorAll('button')]
      .find(b => /preencher tela/i.test(b.textContent || b.getAttribute('aria-label') || ''));
    if (!botao) return false;
    botao.click();
    return true;
  });
  medidas.expandiu = expandiu;
  if (expandiu) {
    await p.waitForTimeout(1600);
    const medindoCheia = p.evaluate(medirQuadros, 2200);
    await arrastar(p, '[data-token-id]');
    medidas.telaCheiaArrastando = await medindoCheia;
    medidas.telaCheiaRecursos = await p.evaluate(retratoDeRecursos);
  }

  /* ── 5. A CENA DE LINHAGEM, QUE É ONDE O PESO ESTÁ ────────────────
     O mapa segura 60 quadros por segundo nesta bancada mesmo com zoom de
     300% e tela cheia. A cena de classe, não. Ela entra na linha de base
     porque é a vizinha do que vou construir: se o trabalho novo piorar
     alguma coisa, vai ser aqui que aparece primeiro. */
  const cenaDeClasse = await contexto.newPage();
  await cenaDeClasse.goto(`${BASE}/cenario.html`, { waitUntil: 'load' });
  await cenaDeClasse.waitForTimeout(2600);
  medidas.cenaDeClasse = await cenaDeClasse.evaluate(medirQuadros, 2400);
  medidas.cenaDeClasse.animacoes = await cenaDeClasse.evaluate(
    () => document.getAnimations().filter(a => a.playState === 'running').length);
  await cenaDeClasse.close();

  medidas.errosJS = errosJS;
  await p.screenshot({ path: `/tmp/linha-de-base-${ROTULO}.png` });
  await navegador.close();

  writeFileSync(SAIDA, JSON.stringify(medidas, null, 2));

  /* ── A TABELA ─────────────────────────────────────────────────── */
  const linha = (nome, q) => q
    ? `${nome.padEnd(26)} ${String(q.mediana).padStart(7)}ms ${String(q.p95).padStart(7)}ms ${String(q.travadas).padStart(5)}`
    : `${nome.padEnd(26)}        —`;
  console.log(`\n── ${ROTULO.toUpperCase()} ──  janela ${JANELA.width}x${JANELA.height}, ${TOKENS} tokens`);
  console.log('                            mediana      p95 travadas');
  console.log(linha('mapa em repouso', medidas.emRepouso));
  console.log(linha('arrastando um token', medidas.arrastando));
  console.log(linha('zoom (botão +, 8 passos)', medidas.zoom));
  console.log(linha('arrastando com zoom', medidas.arrastandoComZoom));
  console.log(linha('expandido, arrastando', medidas.telaCheiaArrastando));
  console.log(linha('cena de linhagem', medidas.cenaDeClasse));
  console.log(`\nabertura do mapa           ${medidas.aberturaDoMapaMs}ms até o primeiro token`);
  console.log(`recursos                   ${medidas.recursos.recursos} pedidos · ${medidas.recursos.bytes} KiB`);
  console.log(`memória JS                 ${medidas.recursos.memoriaMB ?? '—'} MB`);
  console.log(`assinaturas vivas no banco ${medidas.recursos.assinaturas ?? '—'}`);
  console.log(`erros de JavaScript        ${errosJS.length}`);

  /* Comparação automática quando já existe o "antes". */
  const outro = ROTULO === 'depois' ? '/tmp/medidas-antes.json' : null;
  if (outro && existsSync(outro)) {
    const antes = JSON.parse(readFileSync(outro, 'utf8'));
    const cmp = (nome, a, b) => {
      if (!a || !b) return;
      const d = ((b.mediana - a.mediana) / (a.mediana || 1)) * 100;
      console.log(`${nome.padEnd(26)} ${a.mediana}ms → ${b.mediana}ms  (${d >= 0 ? '+' : ''}${d.toFixed(0)}%)`);
    };
    console.log('\n── ANTES → DEPOIS ──');
    cmp('mapa em repouso', antes.emRepouso, medidas.emRepouso);
    cmp('arrastando um token', antes.arrastando, medidas.arrastando);
    cmp('zoom', antes.zoom, medidas.zoom);
    cmp('arrastando com zoom', antes.arrastandoComZoom, medidas.arrastandoComZoom);
    cmp('expandido, arrastando', antes.telaCheiaArrastando, medidas.telaCheiaArrastando);
    cmp('cena de linhagem', antes.cenaDeClasse, medidas.cenaDeClasse);
    console.log(`abertura                   ${antes.aberturaDoMapaMs}ms → ${medidas.aberturaDoMapaMs}ms`);
    console.log(`assinaturas                ${antes.recursos.assinaturas} → ${medidas.recursos.assinaturas}`);
    console.log(`memória JS                 ${antes.recursos.memoriaMB} → ${medidas.recursos.memoriaMB} MB`);
  }
  console.log(`\ngravado em ${SAIDA}`);
})().catch(e => { console.error(e); process.exit(1); });
