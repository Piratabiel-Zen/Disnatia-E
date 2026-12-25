/**
 * O MAPA TEM ALTURA FORA DA TELA CHEIA?
 *
 * Este arquivo existe por causa de um defeito que foi ao ar.
 *
 * A animação de troca de tela envolvia a página numa div. Quando o mapa
 * trava a rolagem, `.immersive-content.main-locked` vira flex em coluna
 * e o filho direto precisa ser quem se estica. A div virava o filho, não
 * tinha `flex` nenhum, encolhia para o conteúdo — e o mapa dentro dela
 * ficava com ZERO de altura. Em tela cheia aparecia, porque lá o mapa se
 * dimensiona pela janela. O relato foi exatamente esse: "só aparece em
 * tela cheia".
 *
 * Os testes que existiam não pegaram porque afirmavam que a div existia,
 * não o que ela fazia com o layout. Este mede altura.
 */
const { chromium } = require('playwright-core');
const { readFileSync } = require('fs');
const CSS = readFileSync('src/experience/experience.css', 'utf8');
const TROCA = readFileSync('src/styles/troca-de-tela.css', 'utf8');

const PAGINA = comWrapper => `<!doctype html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;height:100%}
  .adventure-shell{display:flex;flex-direction:column;height:100vh}
  ${CSS}
  ${TROCA}
  /* a pagina do mapa, como ela se comporta: quer encher o pai */
  .mapa-falso{flex:1;min-height:0;background:#2a2140;display:flex}
  .mapa-falso .tela{flex:1;background:#7a2d3a}
</style></head><body>
<div class="adventure-shell">
  <div class="immersive-content main-locked">
    ${comWrapper ? '<div class="tela-assenta">' : ''}
      <div class="mapa-falso"><div class="tela"></div></div>
    ${comWrapper ? '</div>' : ''}
  </div>
</div></body></html>`;

(async () => {
  const nav = await chromium.launch({
    executablePath: process.env.CHROME || process.env.CHROMIUM_PATH
      || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome',
    args: ['--no-sandbox'],
  });
  const falhas = [];
  for (const [nome, com] of [['antes do conserto (com a div)', true], ['depois do conserto (sem div)', false]]) {
    const pg = await (await nav.newContext({ viewport: { width: 1200, height: 800 } })).newPage();
    await pg.setContent(PAGINA(com));
    await pg.waitForTimeout(250);
    const r = await pg.evaluate(() => {
      const m = document.querySelector('.mapa-falso');
      const w = document.querySelector('.tela-assenta');
      return { mapa: Math.round(m.getBoundingClientRect().height),
               wrapper: w ? Math.round(w.getBoundingClientRect().height) : null };
    });
    console.log(`  ${nome.padEnd(30)} mapa: ${String(r.mapa).padStart(4)}px` +
      (r.wrapper !== null ? `   (a div: ${r.wrapper}px)` : ''));
    /* O caso que importa é o segundo: a estrutura de hoje. */
    if (!com && r.mapa < 400) falhas.push(`o mapa tem ${r.mapa}px de altura sem tela cheia`);
    if (!com && r.wrapper !== null) falhas.push('voltou a existir uma div entre o conteúdo e a página');
    await pg.close();
  }
  await nav.close();
  console.log(falhas.length ? `\n${falhas.length} falha(s): ${falhas.join('; ')}\n` : '\nTudo certo.\n');
  process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
