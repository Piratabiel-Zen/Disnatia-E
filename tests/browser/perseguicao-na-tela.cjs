/**
 * A PERSEGUIÇÃO NA TELA
 *
 * A asserção central: "nenhum efeito pode esconder a escolha, interromper
 * o clique ou forçar o jogador a adivinhar onde clicar."
 *
 * Isso não se prova lendo CSS. Prova-se perguntando ao navegador QUEM está
 * no pixel do botão: `elementFromPoint` no centro de cada rota tem de
 * devolver a rota, ou alguém dentro dela. Se devolver o véu, o efeito está
 * comendo o clique — e é exatamente o defeito que esta checagem existe
 * para pegar, porque na tela ele parece tensão.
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

/* Quem está no pixel do meio de cada elemento. */
const quemEstaNoPixel = (seletor) => {
  const saida = [];
  for (const el of document.querySelectorAll(seletor)) {
    const c = el.getBoundingClientRect();
    const quem = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2);
    saida.push({
      rotulo: (el.textContent || '').trim().slice(0, 18),
      ehEleOuFilho: el === quem || el.contains(quem),
      quem: quem ? `${quem.tagName.toLowerCase()}.${quem.className}`.slice(0, 40) : 'nada',
      alturaMin: Math.round(c.height),
    });
  }
  return saida;
};

(async () => {
  const navegador = await chromium.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader'],
  });
  const contexto = await navegador.newContext({ viewport: { width: 1280, height: 860 } });

  const abrirComoMestre = async () => {
    const p = await contexto.newPage();
    p.on('pageerror', e => { console.log('  erro de JS:', e.message); falhas.push('erro de JS'); });
    await p.goto(`${BASE}/?cena&semear&master&uid=mestre`, { waitUntil: 'load' });
    await p.locator('.cenas-cartao').first().click();
    await p.locator('.cena-quadro').waitFor();
    await p.waitForTimeout(400);
    return p;
  };

  /* Liga a pressão e vai até a caçada. */
  const ateACacada = async (p) => {
    await p.evaluate(() => document.querySelector('.cps-comecar')?.click());
    await p.waitForTimeout(300);
    for (let i = 0; i < 2; i++) {
      await p.evaluate(() => document.querySelector('.cps-principal')?.click());
      await p.waitForTimeout(350);
    }
  };

  console.log('\n1. o efeito não come o clique');
  {
    const p = await abrirComoMestre();
    await ateACacada(p);
    await p.waitForTimeout(1200);   /* deixa o véu entrar por inteiro */

    const rotas = await p.evaluate(quemEstaNoPixel, '.cps-rota');
    confere(rotas.length === 3, `as três rotas estão na tela (${rotas.length})`);
    for (const r of rotas) {
      confere(r.ehEleOuFilho,
        `"${r.rotulo}" recebe o clique no próprio pixel (quem está lá: ${r.quem})`);
      confere(r.alturaMin >= 44, `"${r.rotulo}" tem alvo de ${r.alturaMin}px`);
    }

    /* O SILENCIAR NÃO PODE ESTAR NO CAMINHO DE NADA.
       Numa rodada anterior deste projeto um controle de som posto no alto
       à direita cobriu as abas de condução do mestre, e só apareceu
       quando uma checagem reclamou que um botão interceptava o clique de
       outro. Então aqui a conta é explícita: o retângulo do som não
       encosta no do painel do mestre nem no das rotas. */
    const encostes = await p.evaluate(() => {
      const r = sel => document.querySelector(sel)?.getBoundingClientRect() || null;
      const cruza = (a, b) => Boolean(a && b)
        && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      const som = r('.cps-som');
      return {
        temSom: Boolean(som),
        sobreOMestre: cruza(som, r('.cps-mestre')),
        sobreAsRotas: cruza(som, r('.cps-rotas')),
        sobreOSinal: cruza(som, r('.cps-sinal')),
      };
    });
    confere(encostes.temSom, 'o controle de som está na tela');
    confere(!encostes.sobreOMestre, 'e não encosta no painel do mestre');
    confere(!encostes.sobreAsRotas, 'nem na faixa das rotas');
    confere(!encostes.sobreOSinal, 'nem no sinal da fase');

    /* E ele próprio recebe o clique dele. */
    const noSom = await p.evaluate(quemEstaNoPixel, '.cps-mudo');
    confere(noSom[0]?.ehEleOuFilho,
      `o botão de silenciar recebe o próprio clique (${noSom[0]?.quem})`);

    /* E o véu, explicitamente, não recebe ponteiro. */
    const veu = await p.evaluate(() => {
      const v = document.querySelector('.cps-veu');
      return v ? { pe: getComputedStyle(v).pointerEvents, z: getComputedStyle(v).zIndex } : null;
    });
    confere(veu?.pe === 'none', `o véu não recebe ponteiro (${veu?.pe})`);

    /* Os pontos da própria cena continuam apertáveis na caçada. */
    const pontos = await p.evaluate(quemEstaNoPixel, '.cena-ponto');
    const alcancaveis = pontos.filter(x => x.ehEleOuFilho).length;
    confere(pontos.length > 0 && alcancaveis === pontos.length,
      `os ${pontos.length} pontos da cena seguem alcançáveis na caçada (${alcancaveis})`);

    await p.close();
  }

  console.log('\n2. nada pisca');
  {
    /* Luz estroboscópica está proibida. Qualquer animação viva nesta
       camada tem de ser lenta — abaixo de 1s por ciclo já é piscar. */
    const p = await abrirComoMestre();
    await ateACacada(p);
    await p.waitForTimeout(800);

    const animacoes = await p.evaluate(() => document.getAnimations()
      .filter(a => a.playState === 'running')
      .map(a => ({
        nome: a.animationName || 'sem nome',
        duracao: a.effect?.getTiming?.()?.duration || 0,
        alvo: a.effect?.target?.className || '',
      })));
    const rapidas = animacoes.filter(a => Number(a.duracao) > 0 && Number(a.duracao) < 1000);
    confere(rapidas.length === 0,
      `nenhuma animação abaixo de 1s (${rapidas.map(a => `${a.nome}:${a.duracao}ms`).join(', ') || 'nenhuma'})`);

    const doVeu = animacoes.find(a => /cps-veu/.test(String(a.alvo)));
    confere(!doVeu || Number(doVeu.duracao) >= 3000,
      `a respiração do véu é lenta (${doVeu?.duracao || 'parada'})`);
    await p.close();
  }

  console.log('\n3. movimento reduzido para o véu, mas não apaga a informação');
  {
    const p = await abrirComoMestre();
    await p.evaluate(() => { document.documentElement.dataset.motion = 'reduced'; });
    await ateACacada(p);
    await p.waitForTimeout(900);

    const estado = await p.evaluate(() => {
      const v = document.querySelector('.cps-veu');
      const vivas = document.getAnimations().filter(a => a.playState === 'running'
        && /cps-/.test(String(a.effect?.target?.className || '')));
      return {
        animando: vivas.length,
        escala: v ? getComputedStyle(v).scale : null,
        opacidade: v ? Number(getComputedStyle(v).opacity) : null,
        rotas: document.querySelectorAll('.cps-rota').length,
        sinal: document.querySelector('.cps-texto')?.textContent.trim() || '',
      };
    });
    confere(estado.animando === 0, `nada animando na camada (${estado.animando})`);
    confere(estado.escala === 'none' || estado.escala === '1',
      `o enquadramento não aperta (${estado.escala})`);
    confere(estado.opacidade > 0.5,
      `mas o véu continua escuro (${estado.opacidade}) — menos movimento não é menos informação`);
    confere(estado.rotas === 3, 'e as três rotas continuam lá');
    confere(/maçaneta/i.test(estado.sinal), `e o sinal continua escrito (${estado.sinal})`);
    await p.close();
  }

  console.log('\n4. pausar congela sem sumir, e encerrar devolve a cena inteira');
  {
    const p = await abrirComoMestre();
    await ateACacada(p);
    await p.waitForTimeout(600);

    await p.evaluate(() => [...document.querySelectorAll('.cps-mestre button')]
      .find(b => /Pausar/.test(b.textContent))?.click());
    await p.waitForTimeout(400);

    const pausado = await p.evaluate(() => ({
      veuAindaLa: Boolean(document.querySelector('.cps-veu')),
      opacidade: Number(getComputedStyle(document.querySelector('.cps-veu')).opacity),
      rotas: document.querySelectorAll('.cps-rota').length,
      sinal: document.querySelector('.cps-texto')?.textContent.trim() || '',
    }));
    confere(pausado.veuAindaLa && pausado.opacidade > 0.5,
      'pausado, o efeito congela onde está em vez de sumir');
    confere(pausado.rotas === 0,
      'e as rotas somem: ninguém diante de um botão que não responde');
    confere(/pausado/i.test(pausado.sinal), `e a tela diz que está pausado (${pausado.sinal})`);

    /* Encerrar. */
    await p.evaluate(() => document.querySelector('.cps-encerrar')?.click());
    await p.waitForTimeout(450);
    const encerrado = await p.evaluate(() => ({
      veu: Boolean(document.querySelector('.cps-veu')),
      sinal: Boolean(document.querySelector('.cps-sinal')),
      rotas: document.querySelectorAll('.cps-rota').length,
      cenaAberta: Boolean(document.querySelector('.cena-quadro')),
      pontos: document.querySelectorAll('.cena-ponto').length,
    }));
    confere(!encerrado.veu && !encerrado.sinal && encerrado.rotas === 0,
      'encerrada, a camada some por completo — sem resíduo nem barra apagada');
    confere(encerrado.cenaAberta, 'e a cena continua aberta');
    confere(encerrado.pontos > 0, `com os pontos de volta (${encerrado.pontos})`);
    await p.close();
  }

  console.log('\n5. escolher uma rota não escreve em ficha nenhuma');
  {
    /* "Não aplique dano, morte ou Pavor automaticamente." A prova direta:
       escolher uma rota não gera escrita nenhuma no banco. */
    const p = await abrirComoMestre();
    await ateACacada(p);
    await p.waitForTimeout(500);
    await p.evaluate(() => { window.__writes = []; });
    await p.evaluate(() => document.querySelector('.cps-rota')?.click());
    await p.waitForTimeout(600);

    const escritas = await p.evaluate(() => window.__writes || []);
    /* A rota PRECISA ser gravada: a mesa inteira tem de vê-la para o
       mestre narrar em cima dela. O que ela não pode tocar é ficha —
       "não aplique dano, morte ou Pavor automaticamente". Então a
       asserção é sobre ONDE a escrita cai, não sobre haver escrita.
       A primeira versão deste caso proibia qualquer escrita, e passava só
       porque a pressão ainda não era sincronizada. */
    const emFicha = escritas.filter(k => /sheets|fichas|ficha_/.test(k));
    confere(emFicha.length === 0,
      `nenhuma escrita em ficha (${emFicha.join(', ') || 'nenhuma'})`);
    confere(escritas.some(k => /cena_pressao/.test(k)),
      'a rota foi registrada para a mesa ver');
    const marcada = await p.evaluate(() => document.querySelector('.cps-rota[data-escolhida="sim"]')
      ?.textContent.trim().slice(0, 14) || '');
    confere(Boolean(marcada), `mas a escolha fica marcada na tela (${marcada})`);
    await p.close();
  }

  console.log('\n6. a mesa inteira vive a mesma fase');
  {
    /* O ponto da sincronia: uma camada de perseguição que só existe na
       tela do mestre é meio recurso. A fase, a pausa e a rota são o que a
       MESA vive. Os dois clientes no mesmo contexto, porque a sincronia
       do dublê passa por BroadcastChannel e não cruza contextos. */
    /* `abrirComoMestre` semeia, e o semeio limpa a pressão da cena — então
       este caso começa do zero mesmo depois dos cinco anteriores. Sem
       isso, o jogador abriria já na fase que o caso 5 deixou. */
    const mestre = await abrirComoMestre();
    const jogador = await contexto.newPage();
    jogador.on('pageerror', e => { console.log('  erro de JS:', e.message); falhas.push('erro de JS'); });
    await jogador.goto(`${BASE}/?cena&semear&uid=haru`, { waitUntil: 'load' });
    await jogador.locator('.cenas-cartao').first().click();
    await jogador.locator('.cena-quadro').waitFor();
    await jogador.waitForTimeout(500);

    confere(await jogador.evaluate(() => !document.querySelector('.cps-veu')),
      'antes de começar, o jogador não vê camada nenhuma');

    await ateACacada(mestre);
    await jogador.waitForTimeout(900);

    const noJogador = await jogador.evaluate(() => ({
      veu: document.querySelector('.cps-veu')?.dataset.fase || null,
      sinal: document.querySelector('.cps-texto')?.textContent.trim() || '',
      rotas: document.querySelectorAll('.cps-rota').length,
      painelDoMestre: Boolean(document.querySelector('.cps-mestre')),
    }));
    confere(noJogador.veu === 'cacada', `a caçada chegou na tela dele (${noJogador.veu})`);
    confere(/maçaneta/i.test(noJogador.sinal), `com o sinal escrito (${noJogador.sinal})`);
    confere(noJogador.rotas === 3, `e as três rotas (${noJogador.rotas})`);
    confere(!noJogador.painelDoMestre, 'mas sem o painel de condução, que é do mestre');

    /* O jogador escolhe, e o MESTRE vê a escolha — é o que ele precisa
       para narrar em cima dela. */
    await jogador.evaluate(() => document.querySelector('.cps-rota')?.click());
    await mestre.waitForTimeout(900);
    const noMestre = await mestre.evaluate(() => document
      .querySelector('.cps-rota[data-escolhida="sim"]')?.textContent.trim().slice(0, 12) || '');
    confere(Boolean(noMestre), `a escolha do jogador aparece na tela do mestre (${noMestre})`);

    /* E o mestre pausa: o jogador perde as rotas, não a cena. */
    await mestre.evaluate(() => [...document.querySelectorAll('.cps-mestre button')]
      .find(b => /Pausar/.test(b.textContent))?.click());
    await jogador.waitForTimeout(900);
    const pausadoLa = await jogador.evaluate(() => ({
      rotas: document.querySelectorAll('.cps-rota').length,
      cena: Boolean(document.querySelector('.cena-quadro')),
      sinal: document.querySelector('.cps-texto')?.textContent.trim() || '',
    }));
    confere(pausadoLa.rotas === 0 && pausadoLa.cena,
      'pausado, o jogador perde as rotas e continua na cena');
    confere(/pausado/i.test(pausadoLa.sinal), 'e a tela dele diz que está pausado');

    await mestre.close(); await jogador.close();
  }

  await navegador.close();
  console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\ntudo certo');
  process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
