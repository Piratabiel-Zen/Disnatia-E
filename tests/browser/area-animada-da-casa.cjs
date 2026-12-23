/**
 * QUANTA AREA A CASA ANIMA POR QUADRO?
 *
 * Na cena do Depois da Meia-Noite todas as animacoes ja usavam so
 * transform e opacidade — o conselho de sempre — e mesmo assim ela
 * engasgava. O custo nao era O QUE animava, era QUANTA AREA.
 *
 * A casa desenhava os brilhos (lustre, lareira, velas) em camadas de
 * tela cheia por causa de `.atm i{inset:0}`. Medido: 96%, 98% e 100%
 * dos pixels dessas camadas eram transparentes. Apertar a caixa em
 * volta de cada brilho tirou 2,5 telas de area animada sem mudar um
 * pixel na tela.
 *
 * Este teste e o que impede isso de voltar. Em celular, taxa de
 * preenchimento e o que trava: sobrepor sete telas de gradiente
 * translucido custa mais que a conta de qualquer animacao.
 */
const { chromium } = require('playwright-core');
const BASE = 'http://127.0.0.1:4179';
const TETO = 9.5;   /* medido 8,58; a folga cobre variacao de fase */

(async () => {
  const nav = await chromium.launch({
    executablePath: process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome',
    args: ['--no-sandbox'],
  });
  const pg = await (await nav.newContext({ viewport: { width: 1100, height: 550 } })).newPage();
  await pg.goto(`${BASE}/cenario.html`, { waitUntil: 'load' });
  await pg.waitForTimeout(2400);

  const r = await pg.evaluate(() => {
    const tela = innerWidth * innerHeight;
    let soma = 0; const gordas = [];
    for (const a of document.getAnimations()) {
      const e = a.effect && a.effect.target; if (!e) continue;
      const b = e.getBoundingClientRect();
      const f = (b.width * b.height) / tela;
      soma += f;
      if (f > 0.9) gordas.push(((e.className || '') + '').split(' ').pop() + ` (${f.toFixed(2)} telas)`);
    }
    /* A posicao importa tanto quanto o tamanho: `.atm i` vale (0,1,1) e
       vence uma classe sozinha, entao uma regra escrita como `.atm-velas`
       encolhe a caixa e a joga no canto. Ja aconteceu. */
    const brilhos = ['atm-lustre', 'atm-lareira', 'atm-velas'].map(c => {
      const e = document.querySelector('.' + c); if (!e) return { c, falta: true };
      const b = e.getBoundingClientRect(), p = e.parentElement.getBoundingClientRect();
      return { c, fracao: +((b.width * b.height) / (p.width * p.height)).toFixed(3),
        noCanto: Math.abs(b.left - p.left) < 2 && Math.abs(b.top - p.top) < 2 };
    });
    return { soma: +soma.toFixed(2), gordas, brilhos };
  });

  const falhas = [];
  console.log(`  area animada: ${r.soma} telas  (teto ${TETO})`);
  if (r.soma > TETO) falhas.push(`area animada subiu para ${r.soma} telas`);
  /*
    Seis camadas de tela cheia sao legitimas e medidas: os dois
    conteineres (atm, nev), a vinheta de escuridao, a faixa de nevoa, a
    piscada e a passagem. Cobrir a cena inteira e o trabalho delas.

    O teto existe para guardar contra CRESCIMENTO, nao contra o desenho
    de hoje. A primeira versao deste teste exigia no maximo duas e
    falhava no proprio estado correto — um teste que reprova o certo
    ensina a ignorar teste.
  */
  const TETO_CHEIAS = 6;
  if (r.gordas.length > TETO_CHEIAS) falhas.push(`${r.gordas.length} camadas de tela cheia (teto ${TETO_CHEIAS}): ${r.gordas.join(', ')}`);

  for (const b of r.brilhos) {
    if (b.falta) { falhas.push(`${b.c} sumiu`); continue; }
    const ok = b.fracao < 0.3 && !b.noCanto;
    console.log(`  ${ok ? 'ok  ' : 'FALHA'} ${b.c}: ${(b.fracao * 100).toFixed(1)}% do pai${b.noCanto ? ', GRUDADO NO CANTO' : ''}`);
    if (b.fracao >= 0.3) falhas.push(`${b.c} voltou a ocupar ${(b.fracao * 100).toFixed(0)}% da cena`);
    if (b.noCanto) falhas.push(`${b.c} no canto: a regra perdeu em especificidade para .atm i`);
  }

  await nav.close();
  console.log(falhas.length ? `\n${falhas.length} falha(s): ${falhas.join('; ')}\n` : '\nTudo certo.\n');
  process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
