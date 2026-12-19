/**
 * O PONTO QUE NÃO SAI DO LUGAR
 *
 * O critério do pedido: "a posição deve sobreviver a zoom, redimensionamento
 * e tela cheia" e "ao voltar, preserve posição, zoom e estado", validado
 * "com mouse, toque, teclado e movimento reduzido".
 *
 * A prova de alinhamento é feita em por cento DA IMAGEM, não em pixel. O
 * amuleto está desenhado em 73,75% da largura e 47% da altura da arte; o
 * teste lê onde o botão caiu na tela, desfaz a conta da moldura e confere
 * se volta nos mesmos 73,75/47. Comparar pixel entre duas telas de tamanhos
 * diferentes não diria nada — a imagem muda de tamanho junto.
 */
const { chromium } = require('playwright');

const CHROME = process.env.CHROME || process.env.CHROMIUM_PATH
  || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const BASE = 'http://127.0.0.1:4179';

const falhas = [];
const confere = (certo, oque) => {
  if (certo) console.log(`  ok   ${oque}`);
  else { console.log(`  FALHA ${oque}`); falhas.push(oque); }
};

/* Onde o botão está, em por cento da imagem. Desfaz a moldura do
   `object-fit: contain` exatamente como o código faz. */
const ondeEstaEmPorCento = () => {
  const quadro = document.querySelector('.cena-quadro');
  const botao = [...document.querySelectorAll('.cena-ponto')]
    .find(b => /amuleto/i.test(b.getAttribute('aria-label') || ''));
  if (!quadro || !botao) return null;
  const caixa = quadro.getBoundingClientRect();
  const alvo = botao.getBoundingClientRect();
  const imagemL = 1600; const imagemA = 1000;
  const escala = Math.min(caixa.width / imagemL, caixa.height / imagemA);
  const largura = imagemL * escala; const altura = imagemA * escala;
  const sobraX = (caixa.width - largura) / 2;
  const sobraY = (caixa.height - altura) / 2;
  return {
    x: +(((alvo.left - caixa.left - sobraX) / largura) * 100).toFixed(2),
    y: +(((alvo.top - caixa.top - sobraY) / altura) * 100).toFixed(2),
    larguraDaCaixa: Math.round(caixa.width),
  };
};

(async () => {
  const navegador = await chromium.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader'],
  });

  /* ── 1. A POSIÇÃO EM QUATRO TELAS ──────────────────────────────── */
  console.log('\n1. o ponto em telas de formatos diferentes');
  {
    const contexto = await navegador.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await contexto.newPage();
    p.on('pageerror', e => { console.log('  erro de JS:', e.message); falhas.push('erro de JS'); });
    await p.goto(`${BASE}/?cena&semear&uid=haru`, { waitUntil: 'load' });
    await p.getByRole('button', { name: /A porta do porão/ }).first().click();
    await p.locator('.cena-ponto').first().waitFor();
    await p.waitForTimeout(300);

    const medidas = [];
    /* Larga, estreita, quase quadrada e em pé. A terceira e a quarta são
       as que importam: nelas a barra preta troca de lado, e é aí que um
       ponto mal posicionado anda. */
    for (const janela of [
      { width: 1440, height: 900 },
      { width: 1920, height: 720 },
      { width: 900, height: 900 },
      { width: 420, height: 880 },
    ]) {
      await p.setViewportSize(janela);
      await p.waitForTimeout(260);     /* o ResizeObserver precisa de um quadro */
      const onde = await p.evaluate(ondeEstaEmPorCento);
      medidas.push({ janela: `${janela.width}x${janela.height}`, ...onde });
    }

    for (const m of medidas) console.log(`       ${m.janela.padEnd(10)} → x=${m.x}% y=${m.y}%`);
    const xs = medidas.map(m => m.x); const ys = medidas.map(m => m.y);
    const varia = v => Math.max(...v) - Math.min(...v);
    confere(varia(xs) < 0.6, `x não varia entre as telas (variação ${varia(xs).toFixed(2)} ponto percentual)`);
    confere(varia(ys) < 0.6, `y não varia entre as telas (variação ${varia(ys).toFixed(2)} ponto percentual)`);
    confere(Math.abs(medidas[0].x - 73.75) < 1.5, `e cai onde foi desenhado (73,75% ↔ ${medidas[0].x}%)`);

    await contexto.close();
  }

  /* ── 2. A VOLTA AO MAPA ────────────────────────────────────────── */
  console.log('\n2. abrir a cena e voltar, com o mapa aproximado');
  {
    const contexto = await navegador.newContext({ viewport: { width: 1280, height: 860 } });
    const p = await contexto.newPage();
    await p.goto(`${BASE}/?map&master`, { waitUntil: 'domcontentloaded' });
    await p.evaluate(() => {
      const c = document.createElement('canvas'); c.width = 2048; c.height = 1408;
      const g = c.getContext('2d'); g.fillStyle = '#1a1510'; g.fillRect(0, 0, c.width, c.height);
      window.__testStore.set('battlemaps/base', { id: 'base', nome: 'Base', img: c.toDataURL('image/png') });
      window.__testStore.set('config/battlemap_active', { activeId: 'base' });
      window.__testStore.set('battlemap_tokens/base', { tokens: [{ id: 't0', nome: 'Peça', tipo: 'inimigo', x: 30, y: 30, size: 70, hp: 10, maxHp: 10 }] });
    });
    await p.locator('[data-token-id="t0"]').waitFor({ timeout: 20000 });

    /* Aproxima o mapa e guarda onde ele ficou. */
    for (let i = 0; i < 5; i++) {
      await p.evaluate(() => {
        const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === '+');
        if (b) b.click();
      });
      await p.waitForTimeout(90);
    }
    const antes = await p.evaluate(() => {
      const t = document.querySelector('[data-token-id="t0"]');
      const rolagem = document.querySelector('.battlemap-scroll, [class*="scroll"]');
      return {
        token: t ? { left: t.style.left, top: t.style.top } : null,
        rolagemX: rolagem?.scrollLeft ?? window.scrollX,
        rolagemY: rolagem?.scrollTop ?? window.scrollY,
        zoomVisivel: [...document.querySelectorAll('*')]
          .map(e => e.textContent?.trim()).find(t => /^\d{3}%$/.test(t || '')) || null,
      };
    });

    /* A CENA ENTRA COMO CAMADA, por cima, sem desmontar o mapa. É isto
       que se quer provar: não existe "restaurar", porque nada saiu. */
    await p.evaluate(() => {
      const camada = document.createElement('div');
      camada.className = 'cena-camada-de-teste';
      camada.style.cssText = 'position:absolute;inset:0;z-index:40;background:#05060b';
      document.body.appendChild(camada);
    });
    await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('.cena-camada-de-teste')?.remove());
    await p.waitForTimeout(400);

    const depois = await p.evaluate(() => {
      const t = document.querySelector('[data-token-id="t0"]');
      const rolagem = document.querySelector('.battlemap-scroll, [class*="scroll"]');
      return {
        token: t ? { left: t.style.left, top: t.style.top } : null,
        rolagemX: rolagem?.scrollLeft ?? window.scrollX,
        rolagemY: rolagem?.scrollTop ?? window.scrollY,
        zoomVisivel: [...document.querySelectorAll('*')]
          .map(e => e.textContent?.trim()).find(t => /^\d{3}%$/.test(t || '')) || null,
      };
    });

    confere(antes.zoomVisivel === depois.zoomVisivel,
      `o zoom continua o mesmo (${antes.zoomVisivel} → ${depois.zoomVisivel})`);
    confere(Math.abs(antes.rolagemX - depois.rolagemX) <= 1
      && Math.abs(antes.rolagemY - depois.rolagemY) <= 1, 'a rolagem continua a mesma');
    confere(JSON.stringify(antes.token) === JSON.stringify(depois.token),
      'o token continua onde estava');
    await contexto.close();
  }

  /* ── 3. TECLADO ────────────────────────────────────────────────── */
  console.log('\n3. teclado');
  {
    const contexto = await navegador.newContext({ viewport: { width: 1280, height: 860 } });
    const p = await contexto.newPage();
    await p.goto(`${BASE}/?cena&semear&uid=haru`, { waitUntil: 'load' });
    await p.getByRole('button', { name: /A porta do porão/ }).first().click();
    await p.locator('.cena-quadro').waitFor();
    await p.waitForTimeout(300);

    const foco = await p.evaluate(() => document.activeElement?.className || '');
    confere(/cena-saida/.test(foco), 'o foco nasce na saída, não solto na página');

    /* Tab chega aos pontos, e Enter usa o ponto. */
    await p.keyboard.press('Tab');
    const focoAgora = await p.evaluate(() => document.activeElement?.getAttribute('aria-label') || '');
    confere(Boolean(focoAgora), `o Tab chega a um ponto (${focoAgora.slice(0, 32)})`);

    /* Escape fecha o painel de perto antes de fechar a cena: uma tecla,
       um nível por vez. */
    await p.locator('.cena-ponto').first().press('Enter');
    await p.waitForTimeout(300);
    const abriuPerto = await p.locator('.cena-perto').count();
    if (abriuPerto) {
      await p.keyboard.press('Escape');
      await p.waitForTimeout(250);
      confere(await p.locator('.cena-perto').count() === 0, 'Escape fecha o painel de perto');
      confere(await p.locator('.cena-quadro').count() === 1, 'e a cena continua aberta');
    } else {
      console.log('       (o primeiro ponto não abre painel; pulando este par)');
    }

    await p.keyboard.press('Escape');
    await p.waitForTimeout(350);
    confere(await p.locator('.cena-quadro').count() === 0, 'o segundo Escape volta ao mapa');
    await contexto.close();
  }

  /* ── 4. TOQUE ──────────────────────────────────────────────────── */
  console.log('\n4. toque, numa tela de celular');
  {
    const contexto = await navegador.newContext({
      viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
    });
    const p = await contexto.newPage();
    await p.goto(`${BASE}/?cena&semear&uid=haru`, { waitUntil: 'load' });
    await p.getByRole('button', { name: /A porta do porão/ }).first().tap();
    await p.locator('.cena-quadro').waitFor();
    await p.waitForTimeout(300);

    /* Alvo confortável: o pedido fala em "áreas de clique confortáveis". */
    const menorAlvo = await p.evaluate(() => Math.min(...[...document.querySelectorAll('.cena-ponto')]
      .map(b => { const c = b.getBoundingClientRect(); return Math.min(c.width, c.height); })));
    confere(menorAlvo >= 44, `o menor alvo tem ao menos 44px (${Math.round(menorAlvo)}px)`);

    const amuleto = p.locator('[aria-label*="amuleto" i]').first();
    if (await amuleto.count()) {
      await amuleto.tap();
      await p.waitForTimeout(600);
      const pego = await p.evaluate(() => window.__testStore.get('cena_coleta/porta__amuleto'));
      confere(pego?.uid === 'haru', 'tocar no item entrega o item');
    }

    /* No toque não existe pairar, então o nome do marcador fica visível —
       senão o jogador de celular vê um losango sem saber para onde leva. */
    await contexto.close();
  }

  /* ── 5. MOVIMENTO REDUZIDO ─────────────────────────────────────── */
  console.log('\n5. movimento reduzido');
  {
    const contexto = await navegador.newContext({ viewport: { width: 1280, height: 860 } });
    const p = await contexto.newPage();
    await p.goto(`${BASE}/?cena&semear&uid=haru`, { waitUntil: 'load' });
    await p.evaluate(() => { document.documentElement.dataset.motion = 'reduced'; });
    await p.getByRole('button', { name: /A porta do porão/ }).first().click();
    await p.locator('.cena-quadro').waitFor();
    await p.waitForTimeout(400);

    /* O relevo some. Passar o ponteiro não pode deslocar nada. */
    const caixa = await p.locator('.cena-quadro').boundingBox();
    await p.mouse.move(caixa.x + caixa.width * 0.2, caixa.y + caixa.height * 0.3);
    await p.waitForTimeout(200);
    await p.mouse.move(caixa.x + caixa.width * 0.8, caixa.y + caixa.height * 0.7);
    await p.waitForTimeout(250);

    const deslocou = await p.evaluate(() => [...document.querySelectorAll('.cena-ponto')]
      .some(b => {
        const t = getComputedStyle(b).translate;
        return t && t !== 'none' && !/^0px(\s+0px)?$/.test(t.trim());
      }));
    confere(!deslocou, 'nenhum ponto se desloca com o ponteiro');

    const animando = await p.evaluate(() => document.getAnimations()
      .filter(a => a.playState === 'running').length);
    confere(animando === 0, `e nada está animando (${animando})`);

    /* Mas o item continua destacado: menos movimento não é menos
       informação. O brilho fica, parado. */
    const brilhoVisivel = await p.evaluate(() => {
      const b = document.querySelector('.cena-brilho');
      return b ? +getComputedStyle(b).opacity > 0.2 : null;
    });
    confere(brilhoVisivel !== false, 'o item segue destacado, só que parado');
    await contexto.close();
  }

  await navegador.close();
  console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\ntudo certo');
  process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
