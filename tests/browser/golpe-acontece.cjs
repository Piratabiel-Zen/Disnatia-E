/**
 * O GOLPE ACONTECE DE VERDADE?
 *
 * Os testes de unidade leem o código. Este abre um navegador, monta a
 * mesma marcação que o componente produz com a CSS real, e MEDE: a lança
 * aparece? o alvo anda na direção do golpe? dá para clicar por baixo?
 * quem pediu menos movimento ainda vê que foi atingido?
 *
 * Dados fictícios, página isolada, nenhuma campanha publicada.
 */
const { chromium } = require('playwright-core');
const { readFileSync } = require('fs');
const path = require('path');

const CSS = readFileSync(path.join(__dirname, '../../src/experience/golpe-no-mapa.css'), 'utf8');

const PAGINA = motion => `<!doctype html><html${motion ? ' data-motion="reduced"' : ''}><head><meta charset="utf-8">
<style>
  body{margin:0;background:#0b0a12;height:100vh;position:relative}
  #mapa{position:absolute;inset:0}
  [data-token-id]{position:absolute;width:44px;height:44px;border-radius:50%;
    background:#7a2d3a;transform:translate(-50%,-50%) translate(var(--golpe-x,0px),var(--golpe-y,0px))}
  #clicavel{position:absolute;left:60%;top:50%;width:44px;height:44px;margin:-22px 0 0 -22px;z-index:5}
  ${CSS}
</style></head><body>
<div id="mapa">
  <div id="clicavel"></div>
  <div data-token-id="alvo-ficticio" style="left:60%;top:50%"></div>
</div>
<script>
  window.cliques = 0;
  document.getElementById('clicavel').addEventListener('click', () => { window.cliques++; });
  /* A mesma marcação que GolpeNoMapa monta, com medidas de um golpe forte. */
  window.golpear = (forca) => {
    const m = document.getElementById('mapa');
    const r = m.getBoundingClientRect();
    const de = {x:r.width*0.2, y:r.height*0.5}, para = {x:r.width*0.6, y:r.height*0.5};
    const dx = para.x-de.x, dy = para.y-de.y, dist = Math.hypot(dx,dy);
    const ux = dx/dist, uy = dy/dist, ang = Math.atan2(dy,dx)*180/Math.PI;
    const empurrao = 9 + forca*22;
    const cena = document.createElement('div');
    cena.className = 'gnm';
    cena.dataset.acertou = 'sim';
    /* Os MESMOS nomes que GolpeNoMapa.jsx escreve. A primeira versão
       deste arquivo inventou nomes com prefixo (--gnm-x, --gnm-grossura)
       e mediu uma lança de 0px: a CSS estava certa, o teste é que estava
       alimentando variáveis que ninguém lê. */
    cena.style.setProperty('--de-x', de.x+'px');
    cena.style.setProperty('--de-y', de.y+'px');
    cena.style.setProperty('--angulo', (ang*Math.PI/180)+'rad');
    cena.style.setProperty('--distancia', dist+'px');
    cena.style.setProperty('--grossura', (8+forca*26)+'px');
    cena.style.setProperty('--cor', '#A855F7');
    cena.style.setProperty('--anel', String(2.6+forca*3.4));
    cena.innerHTML = '<i class="gnm-lanca"></i><i class="gnm-contato"></i>';
    m.appendChild(cena);
    const t = m.querySelector('[data-token-id]');
    t.style.setProperty('--empurrao-x', (ux*empurrao)+'px');
    t.style.setProperty('--empurrao-y', (uy*empurrao)+'px');
    window.__vetor = {ux, uy, empurrao};
    /* O COMPONENTE REAL só marca o token NO CONTATO, não ao disparar: ele
       chama aoAtingir em TEMPOS.ateOContato (330ms). Marcar no instante
       zero fazia o recuo de 420ms terminar antes da medição, e o teste
       lia 0px de movimento num token que se mexe. */
    setTimeout(() => { t.dataset.golpe = 'atingido'; }, 330);
    window.__contato = performance.now() + 330;
  };
</script></body></html>`;

const medirX = async (pg) => pg.evaluate(() => {
  const t = document.querySelector('[data-token-id]');
  const m = new DOMMatrix(getComputedStyle(t).transform);
  return { x: m.m41, y: m.m42 };
});

(async () => {
  const nav = await chromium.launch({
    executablePath: process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome',
    args: ['--no-sandbox'],
  });
  const falhas = [];
  const diz = (ok, texto, extra = '') => {
    console.log(`${ok ? '  ok  ' : ' FALHA'} ${texto}${extra ? '  — ' + extra : ''}`);
    if (!ok) falhas.push(texto);
  };

  /* ───────── movimento normal ───────── */
  console.log('\nMOVIMENTO NORMAL');
  let pg = await (await nav.newContext({ viewport: { width: 900, height: 600 } })).newPage();
  await pg.setContent(PAGINA(false));

  const parado = await medirX(pg);
  await pg.evaluate(() => window.golpear(0.84));

  /* A lança tem de existir e ter corpo: 8px lidos como fio de cabelo foi
     exatamente o erro que apareceu no protótipo. */
  /* A lança tem 180ms de antecipação antes de sair. Medir antes disso
     lê o estado inicial do `both`, que é opacidade 0 de propósito. */
  await pg.waitForTimeout(330);
  const lanca = await pg.evaluate(() => {
    const l = document.querySelector('.gnm-lanca');
    if (!l) return null;
    const r = l.getBoundingClientRect();
    return { largura: r.width, altura: r.height, opacidade: +getComputedStyle(l).opacity };
  });
  diz(!!lanca, 'a lança existe na tela');
  if (lanca) {
    diz(lanca.altura >= 12, 'a lança tem corpo, não é um fio', `${lanca.altura.toFixed(0)}px de grossura`);
    diz(lanca.largura > 200, 'a lança atravessa a distância', `${lanca.largura.toFixed(0)}px`);
    diz(lanca.opacidade > 0.1, 'a lança está visível', `opacidade ${lanca.opacidade.toFixed(2)}`);
  }

  /* O alvo anda — e anda PARA O LADO CERTO. */
  /* Pico do recuo: 22% de 420ms ≈ 92ms depois do contato. */
  await pg.evaluate(() => new Promise(r => {
    const esperar = () => (performance.now() >= window.__contato + 95) ? r() : requestAnimationFrame(esperar);
    esperar();
  }));
  const batido = await medirX(pg);
  const vetor = await pg.evaluate(() => window.__vetor);
  const andouX = batido.x - parado.x, andouY = batido.y - parado.y;
  diz(Math.abs(andouX) > 1.5, 'o alvo se mexeu', `${andouX.toFixed(1)}px no eixo do golpe`);
  diz(Math.sign(andouX) === Math.sign(vetor.ux) || Math.abs(vetor.ux) < 0.01,
    'o alvo recua na direção do golpe, não contra', `golpe ux=${vetor.ux.toFixed(2)}, recuo ${andouX.toFixed(1)}px`);
  diz(Math.abs(andouY) < 6, 'não voa para cima sem motivo', `${andouY.toFixed(1)}px no eixo vertical`);

  /* Volta ao lugar: um token que fica torto depois do golpe é defeito. */
  await pg.waitForTimeout(900);
  const depois = await medirX(pg);
  diz(Math.abs(depois.x - parado.x) < 1, 'o alvo volta ao lugar depois', `sobrou ${(depois.x - parado.x).toFixed(2)}px`);

  /* ───────── o clique ───────── */
  console.log('\nO CLIQUE POR BAIXO');
  await pg.evaluate(() => window.golpear(1));
  await pg.waitForTimeout(60);
  await pg.mouse.click(540, 300);
  const cliques = await pg.evaluate(() => window.cliques);
  diz(cliques === 1, 'o golpe não engole o clique', `${cliques} clique(s) chegaram`);

  /* ───────── movimento reduzido ───────── */
  console.log('\nMOVIMENTO REDUZIDO');
  const pg2 = await (await nav.newContext({ viewport: { width: 900, height: 600 } })).newPage();
  await pg2.setContent(PAGINA(true));
  const parado2 = await medirX(pg2);
  await pg2.evaluate(() => window.golpear(0.84));
  await pg2.waitForTimeout(460);
  const r2 = await medirX(pg2);
  const vis = await pg2.evaluate(() => {
    const l = document.querySelector('.gnm-lanca');
    const nome = getComputedStyle(l).animationName;
    /* Procura os quadros dessa animação na folha e vê o que ela MEXE.
       Exigir `animation:none` era errado: sem nenhuma animação a lança
       ficaria para sempre na tela. O que importa é que ela só apague. */
    let mexe = [];
    for (const folha of document.styleSheets) {
      for (const regra of folha.cssRules || []) {
        if (regra.type === CSSRule.KEYFRAMES_RULE && regra.name === nome) {
          for (const q of regra.cssRules) {
            for (const p of q.style) mexe.push(p);
          }
        }
      }
    }
    return { op: +getComputedStyle(l).opacity, anim: nome, mexe: [...new Set(mexe)] };
  });
  diz(Math.abs(r2.x - parado2.x) < 0.6, 'o alvo não é sacudido', `${(r2.x - parado2.x).toFixed(2)}px`);
  diz(vis.mexe.length > 0 && vis.mexe.every(p => p === 'opacity'),
    'a animação que sobra só apaga — não move nada', `${vis.anim} mexe em: ${vis.mexe.join(', ')}`);
  diz(vis.op > 0.5, 'MAS o golpe continua visível — quem pediu menos movimento ainda sabe que foi atingido',
    `opacidade ${vis.op.toFixed(2)}`);

  await nav.close();
  console.log(falhas.length ? `\n${falhas.length} falha(s)\n` : '\nTudo certo.\n');
  process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
