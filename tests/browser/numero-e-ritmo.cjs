/**
 * O NÚMERO E OS DOIS REGISTROS DE TEMPO
 *
 * Este teste não pergunta se o número EXISTE no código: ele abre a
 * bancada, dispara golpes pelos dois canais de verdade, e MEDE o que
 * aparece na tela.
 *
 *   1. o número do dado aparece no golpe;
 *   2. o corpo dele cresce com a força (um 20 de ultimate é muito maior
 *      que um 12 comum);
 *   3. na falha ele sai DIFERENTE — outro peso, sem brilho — e o tamanho
 *      ainda distingue "raspou" de "nem perto";
 *   4. ele não nasce em cima do rosto do alvo nem sobre o nome dele;
 *   5. a segunda vez da MESMA habilidade é mais curta que a primeira;
 *   6. o 20 natural nunca encurta;
 *   7. com movimento reduzido o número continua legível e parado.
 *
 * Bancada: npx vite --config tests/browser/vite.config.mjs (porta 4179).
 */
const { chromium } = require('playwright-core');
const { mkdirSync, rmSync } = require('fs');
const path = require('path');

const BASE = 'http://127.0.0.1:4179/golpe-no-mapa.html';
const RETRATOS = '/tmp/golpe-numero';

/* Todo script que gera arquivo apaga a própria saída ao começar: um
   estouro no meio já deixou PNG velho no lugar, e o comparador disse
   "zero diferença" comparando arquivo velho consigo mesmo. */
rmSync(RETRATOS, { recursive: true, force: true });
mkdirSync(RETRATOS, { recursive: true });

const falhas = [];
const diz = (ok, texto, extra = '') => {
  console.log(`${ok ? '  ok  ' : ' FALHA'} ${texto}${extra ? '  — ' + extra : ''}`);
  if (!ok) falhas.push(texto);
};

/* O retrato determinista: pausa tudo e crava o mesmo instante dos dois
   lados. Sem isto, dois retratos do mesmo golpe diferem só por terem sido
   tirados em quadros diferentes. */
const PARADA = 520;
/* 450ms é o PICO DO SOCO: o quadro em que o número passa do lugar de
   descanso e cresce. Se ele vai encostar no rosto do alvo alguma vez,
   é aqui — e não no quadro parado, que é onde um teste desatento
   olharia. */
const PICO = 450;
const congelar = (pg, ms = PARADA) => pg.evaluate(t => {
  for (const a of document.getAnimations()) { a.pause(); a.currentTime = t; }
}, ms);

async function abrir(nav, { reduzido = false } = {}) {
  const ctx = await nav.newContext({ viewport: { width: 980, height: 760 }, deviceScaleFactor: 1 });
  const pg = await ctx.newPage();
  pg.on('pageerror', e => diz(false, 'erro de página: ' + e.message));
  await pg.goto(BASE, { waitUntil: 'networkidle' });
  if (reduzido) await pg.evaluate(() => document.documentElement.setAttribute('data-motion', 'reduced'));
  await pg.waitForSelector('#mapa [data-token-id="alvo"]');
  return pg;
}

/** Dispara e espera a cena nascer. Devolve o que o número virou na tela. */
async function golpeELeitura(pg, args, instante = PARADA) {
  await pg.evaluate(a => window.golpear(a), args);
  try {
    await pg.waitForSelector('#mapa .gnm', { timeout: 3000 });
  } catch {
    return null;
  }
  await congelar(pg, instante);
  return pg.evaluate(() => {
    const cena = document.querySelector('#mapa .gnm');
    const n = cena && cena.querySelector('.gnm-numero');
    const alvo = document.querySelector('[data-token-corpo="alvo"]').getBoundingClientRect();
    const nome = document.querySelector('[data-token-nome="alvo"]').getBoundingClientRect();
    if (!n) return { achou: false, alvo, nome };
    const texto = n.textContent.trim();
    /* O corpo é lido de quem PINTA o algarismo, que pode ser um filho. */
    const pinta = n.querySelector('*') || n;
    const e = getComputedStyle(pinta);
    const r = pinta.getBoundingClientRect();
    return {
      achou: true, texto,
      corpo: parseFloat(e.fontSize),
      peso: e.fontWeight,
      sombra: e.textShadow,
      opacidade: +e.opacity,
      animacao: e.animationName,
      caixa: { x: r.x, y: r.y, largura: r.width, altura: r.height, baixo: r.bottom },
      alvo, nome,
    };
  });
}

const cruza = (a, b) => !(a.baixo <= b.top || a.y >= b.bottom || a.x >= b.right || a.x + a.largura <= b.left);

/* "Sem brilho" não é "sem sombra": um contorno escuro de 1px é contraste,
   não brilho. O que separa os dois é o ESPALHAMENTO — por isso a medida é
   o maior comprimento declarado na sombra, e não a string inteira, que
   mudaria de forma a cada ajuste de cor. */
const espalhamento = s => Math.max(0, ...[...String(s).matchAll(/(-?[\d.]+)px/g)].map(m => Math.abs(+m[1])));

(async () => {
  const nav = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome',
    args: ['--no-sandbox'],
  });

  /* ═════════ 1. O NÚMERO APARECE ═════════ */
  console.log('\nO NÚMERO NA TELA');
  const pg = await abrir(nav);
  const ultimate = await golpeELeitura(pg, { habilidade: 'Lâmina Cósmica', tipo: 'ultimate', dado: 20 });
  diz(!!ultimate, 'a cena do golpe nasce quando os dois eventos chegam');
  diz(!!ultimate && ultimate.achou === true, 'o golpe desenha um algarismo');
  if (ultimate && ultimate.achou) {
    diz(ultimate.texto === '20', 'o algarismo é o valor do dado', `achei "${ultimate.texto}"`);
    diz(ultimate.opacidade > 0.5, 'o número está visível, não só montado',
      `opacidade ${ultimate.opacidade.toFixed(2)}`);
    diz(ultimate.corpo >= 40, 'um 20 de ultimate vem com o corpo cheio', `${ultimate.corpo.toFixed(0)}px`);
    diz(espalhamento(ultimate.sombra) >= 8, 'o acerto brilha',
      `espalhamento de ${espalhamento(ultimate.sombra)}px`);

    /* Não nasce em cima do rosto do alvo: esse erro já foi cometido e
       corrigido uma vez neste projeto. E não cai sobre o nome, que foi o
       que mordeu no "V I N T E". */
    diz(!cruza(ultimate.caixa, ultimate.alvo), 'o número não cobre o rosto do alvo',
      `número em y=${ultimate.caixa.y.toFixed(0)}, alvo de ${ultimate.alvo.top.toFixed(0)} a ${ultimate.alvo.bottom.toFixed(0)}`);
    diz(!cruza(ultimate.caixa, ultimate.nome), 'o número não cobre o nome do alvo');
    diz(ultimate.caixa.baixo <= ultimate.alvo.top + 2, 'o número vem DE CIMA do alvo',
      `fundo do número em ${ultimate.caixa.baixo.toFixed(0)}, topo do alvo em ${ultimate.alvo.top.toFixed(0)}`);
  }
  await pg.screenshot({ path: path.join(RETRATOS, 'ultimate-d20.png'), clip: { x: 0, y: 0, width: 940, height: 560 } });

  /* O pico do soco é o quadro perigoso: é nele que o número desce e
     cresce. Medir só o repouso aprovaria um número que encosta no rosto
     do alvo por 60ms — e 60ms de algarismo sobre a cara de quem levou o
     golpe é exatamente o defeito que já foi corrigido uma vez aqui. */
  const pgPico = await abrir(nav);
  const pico = await golpeELeitura(pgPico, { habilidade: 'Lâmina Cósmica', tipo: 'ultimate', dado: 20 }, PICO);
  await pgPico.screenshot({ path: path.join(RETRATOS, 'ultimate-d20-pico.png'), clip: { x: 0, y: 0, width: 940, height: 560 } });
  if (pico && pico.achou) {
    /* Encostar de raspão é encostar. A cobrança é de folga de verdade. */
    diz(pico.caixa.baixo <= pico.alvo.top - 6, 'nem no pico do soco o número encosta no rosto',
      `fundo do número em ${pico.caixa.baixo.toFixed(0)}, topo do alvo em ${pico.alvo.top.toFixed(0)}`);
  } else {
    diz(false, 'nem no pico do soco o número encosta no rosto', 'não achei o número no pico');
  }
  await pgPico.close();

  /* ═════════ 2. O CORPO SEGUE A FORÇA ═════════ */
  console.log('\nO CORPO DO NÚMERO SEGUE A FORÇA');
  const pg2 = await abrir(nav);
  const fraco = await golpeELeitura(pg2, { habilidade: 'Golpe de Lâmina', tipo: 'comum', dado: 12 });
  await pg2.screenshot({ path: path.join(RETRATOS, 'comum-d12.png'), clip: { x: 0, y: 0, width: 940, height: 560 } });
  if (fraco && fraco.achou && ultimate && ultimate.achou) {
    diz(fraco.corpo < ultimate.corpo - 8, 'um 12 comum vem muito menor que um 20 de ultimate',
      `${fraco.corpo.toFixed(0)}px contra ${ultimate.corpo.toFixed(0)}px`);
  } else {
    diz(false, 'um 12 comum vem muito menor que um 20 de ultimate', 'faltou número em um dos dois');
  }

  /* ═════════ 3. A FALHA SAI DIFERENTE ═════════ */
  console.log('\nA FALHA');
  const pg3 = await abrir(nav);
  const raspou = await golpeELeitura(pg3, { habilidade: 'Golpe de Lâmina', tipo: 'comum', dado: 10 });
  await pg3.screenshot({ path: path.join(RETRATOS, 'falha-d10.png'), clip: { x: 0, y: 0, width: 940, height: 560 } });
  diz(!!raspou && raspou.achou === true, 'a falha também mostra o número');
  if (raspou && raspou.achou && ultimate && ultimate.achou) {
    diz(raspou.texto === '10', 'na falha o algarismo é o dado que saiu', `achei "${raspou.texto}"`);
    diz(espalhamento(raspou.sombra) <= 3, 'a falha não brilha',
      `espalhamento de ${espalhamento(raspou.sombra)}px contra ${espalhamento(ultimate.sombra)}px do acerto`);
    diz(Number(raspou.peso) < Number(ultimate.peso), 'a falha vem em outro peso',
      `falha ${raspou.peso} contra acerto ${ultimate.peso}`);
  }
  const pg4 = await abrir(nav);
  const nemPerto = await golpeELeitura(pg4, { habilidade: 'Golpe de Lâmina', tipo: 'comum', dado: 1 });
  await pg4.screenshot({ path: path.join(RETRATOS, 'falha-d1.png'), clip: { x: 0, y: 0, width: 940, height: 560 } });
  if (raspou && raspou.achou && nemPerto && nemPerto.achou) {
    /* Dois pixels de diferença não são diferença nenhuma a um metro da
       tela. A cobrança é de 15% para cima. */
    diz(nemPerto.corpo < raspou.corpo * 0.85, 'a mesa VÊ a diferença entre raspar e nem chegar perto',
      `d1 ${nemPerto.corpo.toFixed(1)}px contra d10 ${raspou.corpo.toFixed(1)}px`);
  } else {
    diz(false, 'a mesa VÊ a diferença entre raspar e nem chegar perto', 'faltou número em uma das falhas');
  }

  /* ═════════ 4. OS DOIS REGISTROS DE TEMPO ═════════ */
  console.log('\nDOIS REGISTROS DE TEMPO');
  const pg5 = await abrir(nav);
  const medir = async args => {
    const promessa = pg5.evaluate(() => window.medirCena());
    await pg5.evaluate(a => window.golpear(a), args);
    const r = await promessa;
    await pg5.waitForTimeout(80);
    return r;
  };
  const primeira = await medir({ habilidade: 'Corte Espiral', tipo: 'especial', dado: 16 });
  const segunda = await medir({ habilidade: 'Corte Espiral', tipo: 'especial', dado: 16 });
  const outra = await medir({ habilidade: 'Sopro de Cinzas', tipo: 'especial', dado: 16 });
  diz(!!primeira && !!segunda && !!outra, 'as três cenas nasceram e morreram sozinhas');
  if (primeira && segunda && outra) {
    console.log(`        1ª ${primeira.duracao.toFixed(0)}ms · 2ª ${segunda.duracao.toFixed(0)}ms · outra habilidade ${outra.duracao.toFixed(0)}ms`);
    diz(segunda.duracao < primeira.duracao - 250,
      'a segunda vez da mesma habilidade é bem mais curta',
      `${primeira.duracao.toFixed(0)}ms → ${segunda.duracao.toFixed(0)}ms`);
    diz(segunda.duracao >= 600 && segunda.duracao <= 900,
      'a versão curta fica entre 600 e 900ms', `${segunda.duracao.toFixed(0)}ms`);
    diz(outra.duracao > segunda.duracao + 250,
      'uma habilidade NOVA volta à versão completa',
      `${outra.duracao.toFixed(0)}ms`);
  }

  /* O absurdo nunca encurta: é raro por construção, e é o momento que a
     mesa comprou. */
  const abs1 = await medir({ habilidade: 'Lâmina Cósmica', tipo: 'ultimate', dado: 20 });
  const abs2 = await medir({ habilidade: 'Lâmina Cósmica', tipo: 'ultimate', dado: 20 });
  if (abs1 && abs2) {
    console.log(`        20 natural: 1ª ${abs1.duracao.toFixed(0)}ms · 2ª ${abs2.duracao.toFixed(0)}ms`);
    diz(abs2.duracao > 1200, 'o 20 natural fica inteiro mesmo na repetição',
      `${abs2.duracao.toFixed(0)}ms na segunda vez`);
  } else {
    diz(false, 'o 20 natural fica inteiro mesmo na repetição', 'faltou medida');
  }

  /* ═════════ 5. MOVIMENTO REDUZIDO ═════════ */
  console.log('\nMOVIMENTO REDUZIDO');
  const pg6 = await abrir(nav, { reduzido: true });
  const parado = await golpeELeitura(pg6, { habilidade: 'Lâmina Cósmica', tipo: 'ultimate', dado: 20 });
  await pg6.screenshot({ path: path.join(RETRATOS, 'reduzido-d20.png'), clip: { x: 0, y: 0, width: 940, height: 560 } });
  diz(!!parado && parado.achou === true, 'com movimento reduzido o número continua na tela');
  if (parado && parado.achou) {
    diz(parado.opacidade > 0.6, 'e continua legível', `opacidade ${parado.opacidade.toFixed(2)}`);
    const mexe = await pg6.evaluate(() => {
      const n = document.querySelector('.gnm-numero');
      const pinta = n && (n.querySelector('*') || n);
      const nome = pinta && getComputedStyle(pinta).animationName;
      const props = [];
      for (const folha of document.styleSheets) {
        /* Folha de outra origem estoura ao ser lida. A da fonte é de
           fora, e sem este try o teste morria na última checagem — e
           morrer não é reprovar: ninguém saberia o que ele achou. */
        let regras = [];
        try { regras = [...(folha.cssRules || [])]; } catch { continue; }
        for (const regra of regras) {
          if (regra.type === CSSRule.KEYFRAMES_RULE && regra.name === nome) {
            for (const q of regra.cssRules) for (const p of q.style) props.push(p);
          }
        }
      }
      return { nome, props: [...new Set(props)] };
    });
    diz(mexe.props.length > 0 && mexe.props.every(p => p === 'opacity'),
      'o que sobra no número só apaga — não desloca nada',
      `${mexe.nome} mexe em: ${mexe.props.join(', ') || '(nada)'}`);
  }

  await nav.close();
  console.log(`\nRetratos em ${RETRATOS}`);
  console.log(falhas.length ? `\n${falhas.length} falha(s)\n` : '\nTudo certo.\n');
  process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
