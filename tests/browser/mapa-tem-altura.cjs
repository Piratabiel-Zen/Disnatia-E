/**
 * O MAPA TEM ALTURA FORA DA TELA CHEIA?
 *
 * Este arquivo existe por causa de um defeito que foi ao ar e quebrou
 * todos os mapas do site, em todas as mesas.
 *
 * A estrutura real é esta, e a parte que importa é o estilo INLINE:
 *
 *   <main class="immersive-content main-locked">          (flex column)
 *     <div class="page-stage page-stage-mapabatalha"
 *          style="flex:1; min-height:0; display:flex; flex-direction:column">
 *       <PáginaDoMapa/>                                   (pede flex:1)
 *
 * Quando a rolagem trava, a `page-stage` vira container flex por estilo
 * inline, e o filho direto precisa ser quem se estica. Uma div a mais
 * entre os dois vira o filho — e sem `flex` nenhum, encolhe para o
 * conteúdo. O mapa dentro fica com ZERO de altura.
 *
 * Em tela cheia o mapa se dimensiona pela janela, então lá aparecia. O
 * relato foi exatamente esse: "só aparece em tela cheia".
 *
 * NOTA SOBRE A PRIMEIRA VERSÃO DESTE TESTE, que errou feio: ela modelou
 * a página como filha direta de `.immersive-content`, ignorando que a
 * `page-stage` existe no meio e que o flex vem de estilo inline, não de
 * folha. Reproduziu o defeito por sorte, pelo motivo errado. Um teste
 * que acerta o resultado pelo caminho errado passa a mentir assim que o
 * código muda de forma.
 */
const { chromium } = require('playwright-core');

/* O estilo inline de AuthenticatedSession.jsx:155, copiado como está.
   Se ele mudar lá, este teste passa a medir outra coisa — e é por isso
   que o comentário acima diz de onde veio. */
const ESTILO_DA_PAGE_STAGE = 'flex:1;min-height:0;display:flex;flex-direction:column';

const PAGINA = comDivExtra => `<!doctype html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;height:100%}
  .adventure-shell{display:flex;flex-direction:column;height:100vh}
  .immersive-content{flex:1;min-height:0;position:relative;overflow-y:auto}
  .immersive-content.main-locked{overflow:hidden;display:flex;flex-direction:column}
  .immersive-content>div{min-height:100%}
  .page-stage{position:relative;min-height:100%}
  /* A página do mapa: quer encher o pai, como toda tela que trava rolagem. */
  .mapa{flex:1;min-height:0;background:#2a2140;display:flex}
  .mapa .tela{flex:1;background:#7a2d3a}
</style></head><body>
<div class="adventure-shell">
  <main class="immersive-content main-locked">
    <div class="page-stage page-stage-mapabatalha" style="${ESTILO_DA_PAGE_STAGE}">
      ${comDivExtra ? '<div class="embrulho">' : ''}
        <div class="mapa"><div class="tela"></div></div>
      ${comDivExtra ? '</div>' : ''}
    </div>
  </main>
</div></body></html>`;

(async () => {
  const nav = await chromium.launch({
    executablePath: process.env.CHROME || process.env.CHROMIUM_PATH
      || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome',
    args: ['--no-sandbox'],
  });
  const falhas = [];

  for (const [nome, comDiv] of [
    ['com uma div a mais (o defeito)', true],
    ['estrutura de hoje', false],
  ]) {
    const pg = await (await nav.newContext({ viewport: { width: 1200, height: 800 } })).newPage();
    await pg.setContent(PAGINA(comDiv));
    await pg.waitForTimeout(220);
    const r = await pg.evaluate(() => {
      const m = document.querySelector('.mapa');
      const e = document.querySelector('.embrulho');
      return {
        mapa: Math.round(m.getBoundingClientRect().height),
        embrulho: e ? Math.round(e.getBoundingClientRect().height) : null,
      };
    });
    console.log(`  ${nome.padEnd(32)} mapa: ${String(r.mapa).padStart(4)}px` +
      (r.embrulho !== null ? `   (a div: ${r.embrulho}px)` : ''));

    if (comDiv) {
      /* Prova que o teste sabe reprovar: se o defeito deixar de aparecer
         no modelo, o modelo parou de representar a tela real. */
      if (r.mapa > 100) falhas.push(
        `o modelo nao reproduz mais o defeito (${r.mapa}px): a estrutura real mudou e este teste ficou cego`);
    } else {
      if (r.mapa < 400) falhas.push(`o mapa tem ${r.mapa}px de altura sem tela cheia`);
    }
    await pg.close();
  }

  /* E no codigo de verdade: nenhum no entre a page-stage e a pagina. */
  const fonte = require('fs').readFileSync('src/AuthenticatedSession.jsx', 'utf8');
  const i = fonte.indexOf('page-stage page-stage-');
  const trecho = fonte.slice(i, fonte.indexOf('</main>', i));
  const divsNoMeio = (trecho.match(/<div(?![^>]*page-stage)/g) || []).length;
  console.log(`  nos extras entre a page-stage e a pagina: ${divsNoMeio}`);
  if (divsNoMeio > 0) falhas.push(
    `${divsNoMeio} div(s) entre a page-stage e a pagina: o flex perde o filho que deveria esticar`);

  await nav.close();
  console.log(falhas.length ? `\n${falhas.length} falha(s): ${falhas.join('; ')}\n` : '\nTudo certo.\n');
  process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
