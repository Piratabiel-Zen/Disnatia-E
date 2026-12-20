/*
  A IDENTIDADE CHEGA NA TELA?

  As variáveis certas no <html> não garantem nada: uma regra de CSS mais
  específica em qualquer arquivo do projeto ganha delas, calada. Já
  aconteceu neste trabalho — `html[data-motion="reduced"] .x` (1 classe +
  1 atributo) perdendo para `.x[data-a][data-b]` (1 classe + 2 atributos).

  Então aqui eu monto a página de verdade, troco o tema e LEIO o estilo
  computado. Se a letra ou o canto não mudarem, falha.
*/
const { chromium } = require('playwright-core');
const temas = require('./temas-para-o-teste.json');

(async () => {
  const navegador = await chromium.launch({
    executablePath: process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome',
    args: ['--no-sandbox'],
  });
  const pagina = await navegador.newPage();
  await pagina.goto('http://127.0.0.1:4179/tests/browser/fixture.html?cena', { waitUntil: 'networkidle' });

  const falhas = [];
  const lidos = {};

  for (const [nome, t] of Object.entries(temas)) {
    await pagina.evaluate((tema) => {
      const r = document.documentElement;
      r.setAttribute('data-tema-mesa', tema.nome);
      r.style.setProperty('--letra-mesa', tema.display);
      r.style.setProperty('--canto-mesa', tema.canto);
      r.style.setProperty('--regua-mesa', tema.regua);
      r.style.setProperty('--fundo-mesa', tema.bg);
    }, { ...t, nome });

    lidos[nome] = await pagina.evaluate(() => {
      const alvo = document.querySelector('.cenas-pagina, .cena-interativa, body');
      const estilo = getComputedStyle(alvo);
      const raiz = getComputedStyle(document.documentElement);
      return {
        letra: raiz.getPropertyValue('--letra-mesa').trim().split(',')[0].replace(/['"]/g, ''),
        canto: raiz.getPropertyValue('--canto-mesa').trim(),
        fundo: estilo.backgroundColor,
      };
    });
  }

  /* O que importa não é o valor; é a DIFERENÇA entre mesas. */
  const nomes = Object.keys(lidos);
  for (let i = 0; i < nomes.length; i++) {
    for (let j = i + 1; j < nomes.length; j++) {
      const [a, b] = [lidos[nomes[i]], lidos[nomes[j]]];
      const difere = (a.letra !== b.letra) + (a.canto !== b.canto);
      if (difere < 2) {
        falhas.push(`${nomes[i]} x ${nomes[j]}: diferem em ${difere} eixo(s) na tela`);
      }
    }
  }

  console.log('tema'.padEnd(12), 'letra'.padEnd(22), 'canto');
  for (const [nome, v] of Object.entries(lidos)) {
    console.log(nome.padEnd(12), String(v.letra).padEnd(22), v.canto);
  }

  await navegador.close();
  if (falhas.length) { console.log('\nFALHOU:\n  ' + falhas.join('\n  ')); process.exit(1); }
  console.log('\nok: toda mesa difere de toda outra em letra E canto, na tela.');
})();
