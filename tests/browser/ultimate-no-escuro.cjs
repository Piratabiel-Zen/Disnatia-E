/**
 * O ULTIMATE
 *
 * ESTE ARQUIVO EXISTE PARA FIXAR UMA MEDIDA, não para estrear um recurso.
 *
 * O overlay do ultimate já estava pronto e já cumpria o pedido: véu
 * escuro, o rosto de quem agiu ao centro, a animação própria da habilidade
 * preservada, sem disparo duplo e sem engolir controles. Eu o tinha
 * anotado como pendente e estava errado.
 *
 * O que faltava era a GUARDA. `tests/golpes-tokens.test.mjs` confere que
 * existe um `animation:none` sob `html[data-motion="reduced"]` — e isso
 * passa mesmo que o núcleo continue dando zoom, porque o arquivo tem
 * várias regras e basta uma casar. O pedido proíbe zoom e tremor na
 * variante de movimento reduzido, e proibição medida por substring não é
 * proibição.
 *
 * Então aqui a conta é com o navegador: dispara o golpe, pergunta o que
 * está animando e qual é a matriz de transformação do núcleo. Medido:
 * no normal rodam 5 animações e o núcleo fica em scale(1.039); com
 * movimento reduzido, zero animações e transform none.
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

/*
  A BANCADA GUARDA AS LINHAS NO localStorage, e uma aba nova herda o que a
  anterior escreveu. Para quase tudo isso ajuda; aqui atrapalha, e de um
  jeito que quase virou um defeito falso no relatório: a tela IGNORA
  eventos que já estavam no banco quando a página abriu — o que está certo,
  senão abrir o site replicaria todos os golpes da noite. Com um evento
  sobrando de uma execução anterior, o golpe simplesmente não dispara, e
  parece que o recurso está quebrado.

  Então cada disparo limpa a coleção e usa um id próprio.
*/
const dispararGolpe = (id) => {
  window.__testStore.limpar('combat_action_events/');
  window.__testStore.set(`combat_action_events/${id}`, {
    id, actorId: 'haru', actorName: 'Haru', abilityName: 'Corte do Absinto',
    abilityType: 'combinada', color: '#A855F7', cost: 3, ts: Date.now(), icon: '✦',
  });
};

/* O mesmo id de novo, SEM limpar: é assim que se testa disparo duplo. */
const repetirGolpe = (id) => {
  window.__testStore.set(`combat_action_events/${id}`, {
    id, actorId: 'haru', actorName: 'Haru', abilityName: 'Corte do Absinto',
    abilityType: 'combinada', color: '#A855F7', cost: 3, ts: Date.now(), icon: '✦',
  });
};

const retrato = () => {
  const pulso = document.querySelector('.combat-action-pulse');
  if (!pulso) return null;
  const nucleo = document.querySelector('.combat-action-pulse-core');
  return {
    pointerEvents: getComputedStyle(pulso).pointerEvents,
    nome: pulso.querySelector('strong')?.textContent.trim() || '',
    quemAgiu: pulso.querySelector('.combat-action-actor small')?.textContent.trim() || '',
    temRosto: Boolean(pulso.querySelector('.combat-action-portrait')),
    carregamento: pulso.querySelector('.combat-action-portrait img')?.getAttribute('loading') || 'sem imagem',
    animando: document.getAnimations().filter(a => a.playState === 'running'
      && /combat-action/.test(String(a.effect?.target?.className || ''))).length,
    transformDoNucleo: nucleo ? getComputedStyle(nucleo).transform : 'sem núcleo',
    quantosPulsos: document.querySelectorAll('.combat-action-pulse').length,
  };
};

(async () => {
  const navegador = await chromium.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader'],
  });
  const contexto = await navegador.newContext({ viewport: { width: 1280, height: 860 } });

  const abrir = async (reduzido) => {
    const p = await contexto.newPage();
    p.on('pageerror', e => { console.log('  erro de JS:', e.message); falhas.push('erro de JS'); });
    await p.goto(`${BASE}/?map&master&live-events`, { waitUntil: 'load' });
    await p.waitForTimeout(2400);
    if (reduzido) await p.evaluate(() => { document.documentElement.dataset.motion = 'reduced'; });
    const id = `g_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    await p.evaluate(dispararGolpe, id);
    await p.waitForTimeout(1100);
    return { p, id };
  };

  console.log('\n1. no modo normal');
  {
    const { p } = await abrir(false);
    const r = await p.evaluate(retrato);
    confere(Boolean(r), 'o golpe aparece');
    confere(r?.nome === 'Corte do Absinto', `com o nome da habilidade (${r?.nome})`);
    confere(r?.quemAgiu === 'Haru', `e quem agiu (${r?.quemAgiu})`);
    confere(r?.temRosto, 'com o rosto ao centro');
    confere(r?.carregamento === 'eager' || r?.carregamento === 'sem imagem',
      `o rosto não é adiado (${r?.carregamento}) — o pulso dura 3,5s e uma imagem tardia chega depois dele`);

    /* "Sem engolir controles": o véu cobre a tela e não recebe clique. */
    confere(r?.pointerEvents === 'none',
      `o véu não intercepta clique (${r?.pointerEvents})`);

    /* "Preservando a animação própria da habilidade." */
    confere(r?.animando >= 4, `a animação da habilidade está correndo (${r?.animando})`);
    confere(r?.transformDoNucleo !== 'none',
      `e o núcleo tem o seu movimento (${r?.transformDoNucleo})`);
    await p.close();
  }

  console.log('\n2. com movimento reduzido: sem zoom e sem tremor');
  {
    const { p } = await abrir(true);
    const r = await p.evaluate(retrato);
    confere(Boolean(r), 'o golpe continua aparecendo — menos movimento não é menos informação');
    confere(r?.nome === 'Corte do Absinto', 'com o nome');
    confere(r?.temRosto, 'e com o rosto');

    /* As duas asserções que o teste por substring não conseguia fazer. */
    confere(r?.animando === 0,
      `nenhuma animação do golpe correndo (${r?.animando})`);
    confere(r?.transformDoNucleo === 'none',
      `e o núcleo sem zoom nenhum (${r?.transformDoNucleo})`);
    await p.close();
  }

  console.log('\n3. sem disparo duplo');
  {
    const { p, id } = await abrir(false);
    /* O MESMO id duas vezes: a fila guarda os ids já vistos, então o
       segundo e o terceiro não podem virar pulso novo. */
    await p.evaluate(repetirGolpe, id);
    await p.evaluate(repetirGolpe, id);
    await p.waitForTimeout(700);
    const r = await p.evaluate(retrato);
    confere(r?.quantosPulsos === 1,
      `um pulso só na tela, mesmo com o evento repetido (${r?.quantosPulsos})`);
    await p.close();
  }

  await navegador.close();
  console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\ntudo certo');
  process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
