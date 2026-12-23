/**
 * RETRATO DETERMINISTA DO BOTÃO, PARA OLHAR
 *
 * Não é teste: é o antes/depois para o Gabriel ver. O relógio da transição
 * é posto na mão (`pause()` + `currentTime`), então dois retratos do mesmo
 * instante são idênticos pixel a pixel — sem isso cada rodada pegaria a
 * barra num ponto diferente e nada seria comparável.
 *
 * Apaga a própria saída ao começar: um estouro no meio já deixou PNG velho
 * no lugar neste projeto, e o comparador disse "zero diferença" comparando
 * arquivo velho consigo mesmo.
 */
const { chromium } = require('playwright');
const { rmSync, mkdirSync } = require('node:fs');

const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const URL = process.env.URL || 'http://127.0.0.1:4179/segurar.html';
const SAIDA = process.env.SAIDA || '/tmp/retratos-segurar';

(async () => {
  rmSync(SAIDA, { recursive: true, force: true });
  mkdirSync(SAIDA, { recursive: true });

  const navegador = await chromium.launch({
    executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  const p = await navegador.newPage({ viewport: { width: 560, height: 340 }, deviceScaleFactor: 2 });
  await p.goto(URL, { waitUntil: 'load' });
  await p.waitForTimeout(500);

  const GRANDE = '.segurar-excluir:not([data-tamanho="compacto"])';

  const retratar = async (nome) => {
    await p.screenshot({ path: `${SAIDA}/${nome}.png` });
    console.log(`${SAIDA}/${nome}.png`);
  };

  /* Em repouso. */
  await retratar('1-repouso');

  /* No meio do aperto, com o relógio parado em pontos fixos. */
  for (const [nome, t] of [['2-um-quarto', 300], ['3-metade', 600], ['4-quase', 1100]]) {
    await p.hover(GRANDE);
    await p.mouse.down();
    await p.waitForTimeout(60);
    await p.evaluate(async ({ sel, tempo }) => {
      const b = document.querySelector(sel);
      for (const anim of document.getAnimations()) {
        if (anim.effect?.target !== b) continue;
        anim.pause();
        anim.currentTime = anim.effect.pseudoElement === '::before' ? tempo : 200;
      }
      await new Promise(r => requestAnimationFrame(r));
    }, { sel: GRANDE, tempo: t });
    await retratar(nome);
    await p.mouse.up();
    await p.waitForTimeout(500);
  }

  /* Movimento reduzido, segurando: vermelho fraco, nada se mexendo. */
  await p.click('#motion-reduced');
  await p.hover(GRANDE);
  await p.mouse.down();
  await p.waitForTimeout(300);
  await retratar('5-reduzido-segurando');
  await p.mouse.up();

  await navegador.close();
})().catch(e => { console.error(e.message); process.exit(1); });
