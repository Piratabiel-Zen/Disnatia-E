/*
  A ESPERA DO ESCONDERIJO NÃO PODE MORRER

  O defeito veio assim: "quando o personagem se esconde, a tela fica toda
  preta". Duas causas já consertadas (não havia saída, e o texto piscava
  quase invisível) deixavam uma terceira de pé: a sombra atravessava a
  fresta UMA vez, em 2,1s, com `both`, e parava para sempre. Depois disso a
  tela ficava imóvel pelo tempo que o Mestre levasse — minutos, em mesa.

  Este teste mede o MAIOR VÃO sem nenhuma sombra à vista. Alguns segundos
  de quietude são tensão, e são de propósito; minutos são a tela travada.

  Ele também tira quadros, porque o resto deste trabalho provou duas vezes
  que medir não substitui olhar: a fresta tinha um `box-shadow` interno de
  22px numa caixa de 10px, o que apagava o próprio fio de luz — e nenhuma
  leitura do código pega isso, só a tela renderizada.
*/
const { chromium } = require('playwright-core');
const fs = require('fs');

(async () => {
  const nav = await chromium.launch({
    executablePath: process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome',
    args: ['--no-sandbox'],
  });
  const p = await nav.newPage({ viewport: { width: 420, height: 880 } });

  /* Monto só o componente, sem o resto do site: o que eu quero ver é a
     tela do armário, e o mapa por trás dela só atrapalharia a leitura. */
  const css = fs.readFileSync('src/features/oneshot/esconderijo.css', 'utf8');
  await p.setContent(`<!doctype html><html><head><style>
    @font-face{font-family:'IM Fell English';src:local('Georgia');}
    html,body{margin:0;height:100%;background:#000}
    ${css}
  </style></head><body>
    <div class="esc" data-fase="esperando">
      <i class="esc-porta esc-porta-e"></i><i class="esc-porta esc-porta-d"></i>
      <div class="esc-fresta"><i class="esc-sombra esc-sombra-a"></i><i class="esc-sombra esc-sombra-b"></i></div>
      <i class="esc-folego"></i>
      <div class="esc-texto">
        <p class="esc-quieto">Fique quieto.</p>
        <button class="esc-sair-quieto">Empurrar a porta e sair</button>
      </div>
    </div>
  </body></html>`);

  const quadros = [700, 1800, 4000, 4300, 9300];
  let antes = 0;
  for (const t of quadros) {
    await p.waitForTimeout(t - antes); antes = t;
    await p.screenshot({ path: `/tmp/esconderijo-${t}.png` });
  }

  /* O que importa de verdade: a tela está PARADA em algum momento longo? */
  /* O MAIOR VÃO SEM NENHUMA SOMBRA À VISTA.
     É o número que importa: alguns segundos de quietude são tensão, e foi
     de propósito. Minutos são a tela travada, que era o defeito. */
  const amostras = [];
  const passo = 200, total = 120; // 24 segundos, quase dois ciclos de 13s
  for (let i = 0; i < total; i++) {
    amostras.push(await p.evaluate(() =>
      [...document.querySelectorAll('.esc-sombra')]
        .some(e => Number(getComputedStyle(e).opacity) > 0.05)));
    await p.waitForTimeout(passo);
  }
  let vao = 0, maior = 0;
  for (const visivel of amostras) { if (visivel) vao = 0; else { vao++; maior = Math.max(maior, vao); } }
  const segundosDeVao = (maior * passo) / 1000;
  const visiveis = amostras.filter(Boolean).length;
  console.log(`sombra à vista em ${Math.round(visiveis / total * 100)}% do tempo`);
  console.log(`maior vão sem sombra nenhuma: ${segundosDeVao.toFixed(1)}s`);

  await nav.close();
  if (segundosDeVao > 8) { console.log('FALHOU: vão longo demais, a tela parece parada'); process.exit(1); }
  console.log('ok: nenhum vão longo o bastante para a tela parecer travada.');
})();
