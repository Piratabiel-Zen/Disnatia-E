/**
 * A PRÉVIA DO JOGADOR
 *
 * O mestre olha a cena com os olhos de alguém. É o que responde à pergunta
 * que ele faz toda vez antes de publicar: "o Haru consegue ver a fresta?".
 *
 * A asserção que importa: a prévia tem de MENTIR MENOS que o mestre. Se
 * ela mostrar o amuleto do Haru para quem está vendo como Sakai, ela não
 * serve — e pior que não servir, ela dá confiança errada, porque o mestre
 * publica achando que conferiu.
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

const temAmuleto = () => [...document.querySelectorAll('.cena-ponto')]
  .some(b => /amuleto/i.test(b.getAttribute('aria-label') || ''));

(async () => {
  const navegador = await chromium.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader'],
  });
  const contexto = await navegador.newContext({ viewport: { width: 1280, height: 880 } });
  const p = await contexto.newPage();
  p.on('pageerror', e => { console.log('  erro de JS:', e.message); falhas.push('erro de JS'); });

  /* O amuleto é do Haru. */
  await p.goto(`${BASE}/?cena&semear&master&uid=mestre&dono=haru`, { waitUntil: 'load' });
  await p.locator('.cenas-cartao').first().click();
  await p.locator('.cena-quadro').waitFor();
  await p.waitForTimeout(500);

  const verComo = async (quem) => {
    await p.evaluate((q) => {
      const sel = document.querySelector('.cena-prevendo select');
      if (!sel) return;
      sel.value = q;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }, quem);
    await p.waitForTimeout(450);
  };

  console.log('\n1. o seletor existe e começa em "mestre"');
  {
    const sel = await p.evaluate(() => {
      const s = document.querySelector('.cena-prevendo select');
      return s ? { valor: s.value, opcoes: [...s.options].map(o => o.textContent.trim()) } : null;
    });
    confere(Boolean(sel), 'a fileira do mestre tem o seletor de prévia');
    confere(sel?.valor === '', `e começa vendo tudo (${sel?.valor || 'vazio'})`);
    confere((sel?.opcoes || []).length >= 4,
      `com a mesa toda para escolher (${(sel?.opcoes || []).join(', ')})`);
    confere(await p.evaluate(temAmuleto), 'como mestre, o amuleto do Haru aparece');
  }

  console.log('\n2. vendo como quem não tem direito');
  {
    await verComo('sakai');
    confere(!await p.evaluate(temAmuleto),
      'o amuleto do Haru SOME da prévia do Sakai');
    confere(await p.evaluate(() => Boolean(document.querySelector('.cena-aviso-previa'))),
      'e a tela avisa que é prévia, para o mestre não achar que a cena quebrou');

    /* O aviso não pode tapar a arte: é justamente o que a prévia existe
       para mostrar. */
    const cruza = await p.evaluate(() => {
      const a = document.querySelector('.cena-aviso-previa')?.getBoundingClientRect();
      const b = document.querySelector('.cena-quadro')?.getBoundingClientRect();
      if (!a || !b) return null;
      return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    });
    confere(cruza === false, 'e o aviso fica fora do quadro da cena');
  }

  console.log('\n3. vendo como o dono');
  {
    await verComo('haru');
    confere(await p.evaluate(temAmuleto), 'o amuleto volta na prévia do Haru');
  }

  console.log('\n4. a prévia tem saída');
  {
    /* Uma prévia sem saída seria o mesmo defeito do armário que prendia. */
    await verComo('');
    confere(await p.evaluate(() => !document.querySelector('.cena-aviso-previa')),
      'voltar para "mestre" sai da prévia');
    confere(await p.evaluate(temAmuleto), 'e o mestre volta a ver tudo');

    const temSaida = await p.evaluate(() => Boolean(document.querySelector('.cena-saida')));
    confere(temSaida, 'e o "Voltar ao mapa" continua lá o tempo todo');
  }

  console.log('\n5. durante a prévia o mestre não vira jogador de verdade');
  {
    /* Ele continua sendo o mestre: a fileira de condução fica, senão ele
       não teria por onde sair. O que muda é só o que a CENA mostra. */
    await verComo('sakai');
    const aindaConduz = await p.evaluate(() => Boolean(document.querySelector('.cena-prevendo')));
    confere(aindaConduz, 'a fileira de condução continua na tela');
    await p.close();
  }

  await navegador.close();
  console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\ntudo certo');
  process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
