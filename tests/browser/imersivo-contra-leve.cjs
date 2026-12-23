/**
 * IMERSIVO CONTRA LEVE, NA CASA
 *
 * O pedido manda medir os dois modos no Depois da Meia-Noite, mesmo
 * mapa e mesma cena. Mede o que é independente de aparelho: quantas
 * telas de área o modo anima por quadro, quantas animações ficam vivas
 * e quantas camadas cobrem a tela inteira.
 *
 * Tempo de quadro desta caixa não serve: não há GPU aqui, e o celular
 * do Gabriel não se parece com ela. Área e contagem, sim.
 */
const { chromium } = require('playwright-core');
const BASE = 'http://127.0.0.1:4179';

const medir = async pg => pg.evaluate(() => {
  const tela = innerWidth * innerHeight;
  let soma = 0, cheias = 0, vivas = 0;
  for (const a of document.getAnimations()) {
    const e = a.effect && a.effect.target; if (!e) continue;
    if (a.playState === 'running') vivas++;
    const b = e.getBoundingClientRect();
    const f = (b.width * b.height) / tela;
    soma += f; if (f > 0.9) cheias++;
  }
  return { telas: +soma.toFixed(2), vivas, cheias };
});

(async () => {
  const nav = await chromium.launch({
    executablePath: process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome',
    args: ['--no-sandbox'],
  });
  const pg = await (await nav.newContext({ viewport: { width: 390, height: 844 }, isMobile: true })).newPage();
  await pg.goto(`${BASE}/cenario.html`, { waitUntil: 'load' });
  await pg.waitForTimeout(2600);

  const imersivo = await medir(pg);
  await pg.evaluate(() => { document.documentElement.setAttribute('data-quality', 'light'); });
  await pg.waitForTimeout(1200);
  const leve = await medir(pg);

  const linha = (r, nome) => `  ${nome.padEnd(10)} ${String(r.telas).padStart(5)} telas  ${String(r.vivas).padStart(3)} animações  ${String(r.cheias).padStart(2)} de tela cheia`;
  console.log('\nDEPOIS DA MEIA-NOITE, tela de celular (390x844)\n');
  console.log(linha(imersivo, 'imersivo'));
  console.log(linha(leve, 'leve'));
  const corte = imersivo.telas ? (100 * (imersivo.telas - leve.telas) / imersivo.telas) : 0;
  console.log(`\n  o modo Leve corta ${corte.toFixed(0)}% da área animada\n`);

  const falhas = [];
  if (leve.telas >= imersivo.telas) falhas.push('o modo Leve não corta área animada nenhuma');
  if (corte < 15) falhas.push(`corte de só ${corte.toFixed(0)}%: o botão promete mais do que entrega`);

  await nav.close();
  console.log(falhas.length ? `${falhas.length} falha(s): ${falhas.join('; ')}\n` : 'Tudo certo.\n');
  process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
