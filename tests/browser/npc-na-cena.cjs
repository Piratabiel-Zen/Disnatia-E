/**
 * O NPC NA CENA
 *
 * A restrição que decide o desenho: "deve funcionar com narração falada
 * sem exigir linhas digitadas". O vizinho do modelo não tem fala digitada,
 * de propósito — e a tela tem de estar completa assim.
 *
 * Uma caixa de fala vazia embaixo de um retrato é pior que nenhuma caixa:
 * ela anuncia que falta alguma coisa, e o que falta não falta — o mestre
 * está falando.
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

(async () => {
  const navegador = await chromium.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader'],
  });
  const contexto = await navegador.newContext({ viewport: { width: 1280, height: 860 } });

  const abrirCena = async (query) => {
    const p = await contexto.newPage();
    p.on('pageerror', e => { console.log('  erro de JS:', e.message); falhas.push('erro de JS'); });
    await p.goto(`${BASE}/?cena&semear&${query}`, { waitUntil: 'load' });
    /* O CARTÃO da cena, não o botão "Montar: A porta do porão" — para o
       mestre a página mostra os dois, com o mesmo nome dentro, e `first()`
       pegava o de montar. */
    await p.locator('.cenas-cartao').first().click();
    await p.locator('.cena-quadro').waitFor();
    await p.waitForTimeout(400);
    return p;
  };

  console.log('\n1. o mestre chama o vizinho');
  {
    const p = await abrirCena('master&uid=mestre');

    /* A área do vizinho é presa ao mestre, então só ele a enxerga. */
    const temPonto = await p.evaluate(() => [...document.querySelectorAll('.cena-ponto')]
      .some(b => /corredor/i.test(b.getAttribute('aria-label') || '')));
    confere(temPonto, 'o ponto do vizinho existe na tela do mestre');

    await p.evaluate(() => [...document.querySelectorAll('.cena-ponto')]
      .find(b => /corredor/i.test(b.getAttribute('aria-label') || ''))?.click());
    await p.waitForTimeout(400);

    const faixa = await p.evaluate(() => {
      const n = document.querySelector('.npc');
      if (!n) return null;
      const quadro = document.querySelector('.cena-quadro')?.getBoundingClientRect();
      const caixa = n.getBoundingClientRect();
      return {
        nome: n.querySelector('.npc-nome')?.textContent.trim(),
        temCaixaDeFala: Boolean(n.querySelector('.npc-fala')),
        temLinhaDeFala: Boolean(n.querySelector('.npc-linha')),
        temAvancar: Boolean(n.querySelector('.npc-avancar')),
        temEncerrar: Boolean(n.querySelector('.npc-fechar')),
        /* A faixa fica embaixo, dentro da cena: o cenário continua
           visível atrás. Se ela cobrisse tudo, o encontro viraria
           interrupção. */
        alturaRelativa: quadro ? +(caixa.height / quadro.height).toFixed(2) : null,
      };
    });

    confere(Boolean(faixa), 'a faixa do NPC aparece');
    confere(/vizinho/i.test(faixa?.nome || ''), `e diz quem chegou (${faixa?.nome || '—'})`);

    /* A asserção central desta checagem. */
    confere(faixa && !faixa.temCaixaDeFala && !faixa.temLinhaDeFala,
      'NÃO há caixa de fala: o vizinho não tem linha digitada');

    confere(faixa && !faixa.temAvancar,
      'NÃO há botão de avançar: não existe próxima fala para avançar');
    confere(faixa?.temEncerrar, 'mas há como encerrar');

    confere(faixa && faixa.alturaRelativa !== null && faixa.alturaRelativa < 0.5,
      `a faixa ocupa menos de metade da cena (${faixa?.alturaRelativa}) — o cenário continua atrás`);

    /* Escape encerra, para o mestre. */
    await p.keyboard.press('Escape');
    await p.waitForTimeout(350);
    confere(await p.evaluate(() => !document.querySelector('.npc')), 'Escape encerra o encontro');
    confere(await p.evaluate(() => Boolean(document.querySelector('.cena-quadro'))),
      'e a cena continua aberta — Escape encerrou o NPC, não a cena');

    await p.close();
  }

  console.log('\n2. o jogador não vê o ponto preso ao mestre');
  {
    const p = await abrirCena('uid=haru');
    const temPonto = await p.evaluate(() => [...document.querySelectorAll('.cena-ponto')]
      .some(b => /corredor/i.test(b.getAttribute('aria-label') || '')));
    confere(!temPonto, 'quem aparece e quando é condução do mestre');
    await p.close();
  }

  await navegador.close();
  console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\ntudo certo');
  process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
