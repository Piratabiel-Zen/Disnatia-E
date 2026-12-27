/* MEDE O QUE O PONTO DE NOVIDADE CUSTA NA LINHA DA LISTA.
 *
 * A afirmação a provar é uma só: a linha com ponto tem a MESMA altura da linha
 * sem ponto. A densidade das fichas é sagrada neste projeto e a lista do
 * Arquivo segue a mesma régua — um selo "NOVO" que empurrasse a linha 4px já
 * seria motivo para recusar o desenho inteiro.
 *
 * Apaga a própria saída ao começar: comparador que mede arquivo velho consigo
 * mesmo já disse "zero diferença" neste projeto.
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const PAGINA = process.argv[2] || '/home/claude/prototipos/arquivo-marca-de-novidade.html';
const SAIDA = path.join(__dirname, 'ponto-de-novidade.json');
const RETRATO = path.join(__dirname, 'ponto-de-novidade.png');

(async () => {
  for (const f of [SAIDA, RETRATO]) { try { fs.unlinkSync(f); } catch (_) {} }

  const navegador = await chromium.launch({
    executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome',
    args: ['--no-sandbox'],
  });
  const pg = await navegador.newPage({ viewport: { width: 1280, height: 900 } });
  await pg.goto(`file://${PAGINA}`);
  await pg.waitForTimeout(600);

  const medida = await pg.evaluate(() => {
    const alturas = linhas => [...linhas].map(b => Math.round(b.getBoundingClientRect().height * 100) / 100);
    const todas = [...document.querySelectorAll('.arquivo-item')];
    const comPonto = todas.filter(b => b.querySelector('.arquivo-ponto'));
    const semPonto = todas.filter(b => !b.querySelector('.arquivo-ponto') && !b.querySelector('em'));
    const ponto = document.querySelector('.arquivo-ponto');
    const estilo = ponto ? getComputedStyle(ponto) : null;
    return {
      itens: todas.length,
      alturasComPonto: [...new Set(alturas(comPonto))],
      alturasSemPonto: [...new Set(alturas(semPonto))],
      ponto: estilo ? {
        largura: estilo.width, altura: estilo.height,
        animacao: estilo.animationName, duracao: estilo.animationDuration,
        // Transform e layout ficam de fora da animação de propósito: só
        // opacidade não força recomposição de layout.
        transform: estilo.transform,
      } : null,
      // Quantas animações contínuas esta tela acrescenta.
      animados: document.querySelectorAll('.arquivo-ponto').length,
      errosJS: [],
    };
  });

  // A mesma medida com movimento reduzido: a animação precisa PARAR e o ponto
  // precisa CONTINUAR visível.
  await pg.evaluate(() => document.documentElement.setAttribute('data-motion', 'reduced'));
  await pg.waitForTimeout(200);
  medida.reduzido = await pg.evaluate(() => {
    const p = document.querySelector('.arquivo-ponto');
    const e = getComputedStyle(p);
    return { animacao: e.animationName, opacidade: e.opacity, largura: e.width };
  });

  await pg.screenshot({ path: RETRATO, fullPage: true });
  await navegador.close();

  fs.writeFileSync(SAIDA, JSON.stringify({ quando: new Date().toISOString(), ...medida }, null, 2));
  console.log(JSON.stringify(medida, null, 2));

  const mesmaAltura = medida.alturasComPonto.length === 1
    && medida.alturasSemPonto.length === 1
    && medida.alturasComPonto[0] === medida.alturasSemPonto[0];
  console.log(mesmaAltura
    ? `OK: linha com ponto e sem ponto medem ${medida.alturasComPonto[0]}px`
    : `FALHOU: com ponto ${JSON.stringify(medida.alturasComPonto)} vs sem ponto ${JSON.stringify(medida.alturasSemPonto)}`);
  process.exit(mesmaAltura ? 0 : 1);
})();
