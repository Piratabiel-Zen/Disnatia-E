/**
 * SEGURAR PARA EXCLUIR, NA TELA DE VERDADE
 *
 * A máquina já é cobrada sem navegador em tests/segurar-para-excluir.test.mjs.
 * Aqui estão só as três coisas que NÃO dá para provar sem pixel:
 *
 *   · que a barra de fato ENCHE, e proporcional ao tempo — medindo a
 *     matriz computada do pseudo-elemento, não a existência da regra;
 *   · que o dedo de verdade, com ponteiro e com teclado, respeita o 1,2s;
 *   · que no movimento reduzido NADA se mexe e o botão continua protegendo.
 *
 * Bancada isolada, dados fictícios:
 *   npx vite --config tests/browser/vite.config.mjs
 *   node tests/browser/segurar-para-excluir.cjs
 */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const URL = process.env.URL || 'http://127.0.0.1:4179/segurar.html';

/**
 * scaleY lido da matriz computada do ::before. É o `d` de matrix(a,b,c,d,e,f).
 *
 * Função de verdade, não string: `page.evaluate` com uma STRING avalia a
 * expressão e ignora o argumento — a primeira versão passava o seletor para
 * o vazio e devolvia `undefined`, que depois falhava uma comparação
 * numérica por motivo nenhum.
 */
function lerEnchimento(seletor) {
  const el = document.querySelector(seletor);
  const m = getComputedStyle(el, '::before').transform;
  if (m === 'none') return 1;
  const n = m.match(/matrix\(([^)]+)\)/);
  return n ? Number(n[1].split(',')[3]) : null;
}

(async () => {
  const navegador = await chromium.launch({
    executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  const erros = [];
  const p = await navegador.newPage({ viewport: { width: 900, height: 700 } });
  p.on('pageerror', e => erros.push(e.message));
  /* O Chromium sem aparelho não tem `navigator.vibrate`, então a vibração
     não seria provada por nada — e o pedido diz 18ms com todas as letras.
     Um gravador no lugar dela torna a promessa verificável. */
  await p.addInitScript(() => {
    window.__vibrou = [];
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      value: (ms) => { window.__vibrou.push(ms); return true; },
    });
  });
  await p.goto(URL, { waitUntil: 'load' });
  await p.waitForTimeout(500);

  const conta = () => p.evaluate(() => Number(document.getElementById('conta').textContent));
  const apagados = () => p.evaluate(() => JSON.parse(document.getElementById('apagados').textContent));
  /* `zerar` CLICA no botão de zerar, e clicar move o foco para ele. Toda
     prova de teclado precisa devolver o foco ao botão de apagar depois —
     sem isto o Enter ia para o "zerar" e o teste reprovava por engano. */
  const zerar = async () => { await p.click('#zerar'); await p.evaluate(() => { window.__vibrou = []; }); await p.waitForTimeout(80); };
  const vibrou = () => p.evaluate(() => window.__vibrou);
  const focar = async sel => { await p.evaluate(s => document.querySelector(s).focus(), sel); };
  const GRANDE = '.segurar-excluir:not([data-tamanho="compacto"])';
  const COMPACTO = '.segurar-excluir[data-tamanho="compacto"]';

  /* ─── 1. O `✕` SAIU DE VEZ ─────────────────────────────────────
     Era esta a confusão: o mesmo glifo fechando painel e apagando conteúdo.
     O botão agora tem lixeira desenhada E palavra. */
  const aparencia = await p.evaluate((sel) => {
    const b = document.querySelector(sel);
    const svg = b.querySelector('svg');
    return {
      texto: b.textContent.trim(),
      caixa: svg?.getAttribute('viewBox'),
      traco: svg ? getComputedStyle(svg).strokeWidth : null,
      cor: svg ? getComputedStyle(svg).stroke : null,
      corDoTexto: getComputedStyle(b).color,
      riscos: svg ? svg.querySelectorAll('path').length : 0,
      rotulo: b.getAttribute('aria-label'),
    };
  }, GRANDE);
  assert.ok(!aparencia.texto.includes('✕'), 'o ✕ continua no botão de apagar');
  assert.match(aparencia.texto, /Apagar/, 'o botão perdeu o rótulo e voltou a ser só um ícone');
  assert.equal(aparencia.caixa, '0 0 24 24', 'a lixeira saiu da caixa de 24 dos outros ícones');
  assert.equal(parseFloat(aparencia.traco), 1.5, 'a lixeira saiu do traço 1,5 dos outros ícones');
  assert.ok(aparencia.riscos >= 3, 'a lixeira perdeu tampa, alça ou corpo');
  /* `currentColor`: o desenho tem de herdar a tinta do botão, senão ele
     ignora o tema da mesa. Provado comparando as duas cores resolvidas. */
  assert.equal(aparencia.cor, aparencia.corDoTexto, 'a lixeira deixou de herdar a tinta do botão');
  assert.match(aparencia.rotulo || '', /[Ss]egure/, 'o leitor de tela perdeu o aviso de que precisa segurar');

  /* ─── 2. A BARRA DE FATO ENCHE, E PROPORCIONAL AO TEMPO ────────
     Retrato determinista: a transição é pausada e o relógio dela é posto na
     mão. Sem isso a medição seria uma corrida contra o agendador. */
  await p.hover(GRANDE);
  await p.mouse.down();
  await p.waitForTimeout(60);
  const enchimento = await p.evaluate(async ({ sel, fonte }) => {
    const botao = document.querySelector(sel);
    const sobe = document.getAnimations().find(a => a.effect?.target === botao && a.effect?.pseudoElement === '::before');
    if (!sobe) return { erro: 'nenhuma transição no ::before — a barra não está enchendo' };
    sobe.pause();
    const ler = eval(`(${fonte})`);
    const amostras = {};
    for (const t of [0, 300, 600, 900, 1200]) {
      sobe.currentTime = t;
      await new Promise(r => requestAnimationFrame(r));
      amostras[t] = ler(sel);
    }
    return { amostras, duracao: sobe.effect.getTiming().duration, easing: sobe.effect.getTiming().easing };
  }, { sel: GRANDE, fonte: lerEnchimento.toString() });
  await p.mouse.up();
  await p.waitForTimeout(500);
  await zerar();

  assert.ok(!enchimento.erro, enchimento.erro);
  const a = enchimento.amostras;
  assert.ok(a[0] < 0.02, `a barra não começa vazia: scaleY=${a[0]}`);
  assert.ok(a[1200] > 0.98, `a barra não chega cheia: scaleY=${a[1200]}`);
  /* Monótona e, por ser linear, perto da proporção do tempo: a barra É o
     relógio, e acelerar ou frear mentiria sobre quanto falta. */
  for (const [antes, depois] of [[0, 300], [300, 600], [600, 900], [900, 1200]]) {
    assert.ok(a[depois] > a[antes], `a barra desceu entre ${antes}ms e ${depois}ms`);
  }
  assert.ok(Math.abs(a[600] - 0.5) < 0.06, `a metade do tempo não é meia barra: ${a[600]}`);
  assert.equal(enchimento.duracao, 1200, 'a subida deixou de levar 1,2 segundo');

  /* E enche DE BAIXO PARA CIMA: com a origem no pé, o retângulo cresce
     para cima e a borda de baixo fica parada. Medido em pixel, no meio do
     caminho — é a diferença entre encher uma garrafa e abrir uma cortina. */
  await p.hover(GRANDE);
  await p.mouse.down();
  await p.waitForTimeout(600);
  const direcao = await p.evaluate((sel) => {
    const b = document.querySelector(sel);
    /* A altura é a DO PSEUDO-ELEMENTO, não a do botão: o botão está
       esticado em 4,5% neste instante, e comparar com ele daria uma
       diferença de 2px que não quer dizer nada. */
    const estilo = getComputedStyle(b, '::before');
    return { origem: estilo.transformOrigin, altura: parseFloat(estilo.height), transform: estilo.transform };
  }, GRANDE);
  await p.mouse.up();
  await p.waitForTimeout(400);
  await zerar();
  const [, oy] = direcao.origem.split(' ');
  assert.ok(
    Math.abs(parseFloat(oy) - direcao.altura) < 1.5,
    `a origem do enchimento não está no pé do botão: ${direcao.origem} numa altura de ${direcao.altura}px`,
  );
  /* E no meio do caminho a barra está mesmo pela metade, não cheia nem
     vazia: é a prova de que o que foi medido acima é a barra deste botão. */
  const meio = Number(direcao.transform.match(/matrix\(([^)]+)\)/)[1].split(',')[3]);
  assert.ok(meio > 0.25 && meio < 0.75, `aos 600ms de dedo a barra está em ${meio}, não na metade`);

  /* ─── 3. SOLTAR ANTES DE 1,2s NÃO APAGA ────────────────────────
     1000ms com folga de propósito: o milissegundo exato é cobrado na
     máquina pura (1199ms), onde não há agendador para atrapalhar. Teste de
     navegador no fio da navalha reprovaria o estado correto, e teste que
     reprova o certo ensina a ignorar teste. */
  for (const espera of [120, 600, 1000]) {
    await p.hover(GRANDE);
    await p.mouse.down();
    await p.waitForTimeout(espera);
    await p.mouse.up();
    await p.waitForTimeout(250);
    assert.equal(await conta(), 0, `soltar com ${espera}ms apagou alguma coisa`);
    assert.deepEqual(await vibrou(), [], `soltar com ${espera}ms vibrou: o aparelho mentiu que apagou`);
  }

  /* Sair de cima com o dedo ainda apertado também cancela: é a saída de
     emergência de quem percebeu o erro no meio do aperto. */
  await p.hover(GRANDE);
  await p.mouse.down();
  await p.waitForTimeout(500);
  await p.mouse.move(10, 10);
  await p.waitForTimeout(900);
  await p.mouse.up();
  assert.equal(await conta(), 0, 'arrastar o dedo para fora não cancelou o apagamento');

  /* E a barra DRENA mais rápido do que encheu. */
  const drenagem = await p.evaluate(sel => getComputedStyle(document.querySelector(sel), '::before').transitionDuration, GRANDE);
  assert.ok(parseFloat(drenagem) < 1.2, `a drenagem ficou tão lenta quanto o enchimento: ${drenagem}`);
  await p.waitForTimeout(400);
  assert.ok(
    (await p.evaluate(lerEnchimento, GRANDE)) < 0.02,
    'a barra não voltou a zero depois de soltar',
  );

  /* ─── 4. SEGURAR ATÉ O FIM APAGA, UMA VEZ SÓ ───────────────────── */
  await zerar();
  await p.hover(GRANDE);
  await p.mouse.down();
  await p.waitForTimeout(1500);
  await p.mouse.up();
  await p.waitForTimeout(300);
  assert.equal(await conta(), 1, 'segurar até o fim não apagou, ou apagou mais de uma vez');
  assert.deepEqual(await apagados(), ['criatura']);
  /* A vibração curta que confirma no dedo. Uma só, e de 18ms: mais longa
     vira alarme, e duas seguidas diriam que apagou duas vezes. */
  assert.deepEqual(await vibrou(), [18], 'a vibração de 18ms do fim do aperto não aconteceu');

  /* Continuar segurando depois do fim não apaga de novo. */
  await zerar();
  await p.hover(GRANDE);
  await p.mouse.down();
  await p.waitForTimeout(3200);
  await p.mouse.up();
  await p.waitForTimeout(200);
  assert.equal(await conta(), 1, 'segurar o dobro do tempo apagou duas vezes');

  /* Depois do assentar o botão não guarda transform nenhum. Transform
     diferente de `none` faria dele o bloco de referência de todo
     `position:fixed` dentro, e o defeito apareceria longe. */
  await p.waitForTimeout(600);
  assert.equal(
    await p.evaluate(sel => getComputedStyle(document.querySelector(sel)).transform, GRANDE),
    'none', 'o botão ficou com transform preso depois de apagar',
  );

  /* ─── 5. O CLIQUE NÃO VAZA PARA A LINHA ─────────────────────────
     A linha da página do Livro abre e fecha ao ser clicada. */
  await zerar();
  await p.hover(COMPACTO);
  await p.mouse.down();
  await p.waitForTimeout(1500);
  await p.mouse.up();
  await p.waitForTimeout(300);
  assert.deepEqual(await apagados(), ['pagina'], 'apagar a página também abriu a linha embaixo');

  /* Clique seco: não faz absolutamente nada. */
  await zerar();
  await p.click(COMPACTO);
  await p.waitForTimeout(300);
  assert.equal(await conta(), 0, 'um clique seco apagou: a exigência de segurar virou enfeite');

  /* ─── 6. O TECLADO ──────────────────────────────────────────────
     Tab até o botão e segurar Espaço. Sem isto, quem navega por teclado
     não consegue apagar nada. */
  await zerar();
  await focar(GRANDE);
  await p.keyboard.down('Space');
  await p.waitForTimeout(700);
  await p.keyboard.up('Space');
  await p.waitForTimeout(250);
  assert.equal(await conta(), 0, 'soltar o Espaço antes do fim apagou');

  await p.keyboard.down('Space');
  await p.waitForTimeout(1500);
  await p.keyboard.up('Space');
  await p.waitForTimeout(250);
  assert.equal(await conta(), 1, 'segurar o Espaço até o fim não apagou');

  /* Enter também. */
  await zerar();
  await focar(GRANDE);
  await p.keyboard.down('Enter');
  await p.waitForTimeout(1500);
  await p.keyboard.up('Enter');
  await p.waitForTimeout(250);
  assert.equal(await conta(), 1, 'segurar o Enter até o fim não apagou');

  /* A REPETIÇÃO AUTOMÁTICA. O navegador manda `keydown` com `repeat`
     enquanto a tecla está baixa; se cada um reiniciasse a contagem, o botão
     nunca chegaria ao fim e ninguém saberia por quê. Aqui a repetição é
     mandada de propósito, no meio do caminho. */
  await zerar();
  await focar(GRANDE);
  await p.keyboard.down('Space');
  await p.waitForTimeout(350);
  for (let i = 0; i < 6; i += 1) { await p.keyboard.down('Space'); await p.waitForTimeout(50); }
  /* Leitura AQUI, por volta dos 650ms: ainda no meio do caminho. Na
     primeira versão a leitura caía depois dos 1,2s, o botão já tinha
     completado e o teste reprovava o estado correto — que é justamente a
     armadilha que ensina a ignorar teste. */
  const noMeio = await p.evaluate(sel => ({
    enchendo: document.querySelector(sel).dataset.enchendo,
    cheio: getComputedStyle(document.querySelector(sel), '::before').transform,
  }), GRANDE);
  assert.equal(noMeio.enchendo, 'sim', 'a repetição do teclado interrompeu o enchimento');
  const cheioNoMeio = Number(noMeio.cheio.match(/matrix\(([^)]+)\)/)[1].split(',')[3]);
  assert.ok(cheioNoMeio > 0.2, `a repetição do teclado zerou a barra: ela está em ${cheioNoMeio}`);
  await p.waitForTimeout(800);
  await p.keyboard.up('Space');
  await p.waitForTimeout(250);
  assert.equal(await conta(), 1, 'a repetição do teclado reiniciou a contagem e o botão nunca completou');

  /* Tecla que não é Espaço nem Enter não começa nada. */
  await zerar();
  await focar(GRANDE);
  await p.keyboard.down('KeyA');
  await p.waitForTimeout(1500);
  await p.keyboard.up('KeyA');
  assert.equal(await conta(), 0, 'uma tecla qualquer começou a apagar');
  assert.equal(await p.evaluate(sel => document.querySelector(sel).dataset.enchendo, GRANDE), 'nao');

  /* Perder o foco no meio do aperto cancela. */
  await zerar();
  await focar(GRANDE);
  await p.keyboard.down('Space');
  await p.waitForTimeout(400);
  await p.evaluate(() => document.getElementById('zerar').focus());
  await p.waitForTimeout(1200);
  await p.keyboard.up('Space');
  assert.equal(await conta(), 0, 'perder o foco não cancelou o apagamento');

  /* ─── 7. MOVIMENTO REDUZIDO ─────────────────────────────────────
     Nada se mexe, e o botão continua protegendo. O tempo é o mesmo. */
  await p.click('#motion-reduced');
  await zerar();
  await p.hover(GRANDE);
  await p.mouse.down();
  await p.waitForTimeout(500);
  const reduzido = await p.evaluate((sel) => {
    const b = document.querySelector(sel);
    return {
      botao: getComputedStyle(b).transform,
      sombra: getComputedStyle(b).boxShadow,
      subida: getComputedStyle(b, '::before').transitionDuration,
      cheio: getComputedStyle(b, '::before').transform,
      opacidade: getComputedStyle(b, '::before').opacity,
      animacoes: document.getAnimations().filter(x => x.effect?.target === b).length,
      enchendo: b.dataset.enchendo,
    };
  }, GRANDE);
  assert.equal(reduzido.botao, 'none', 'o botão ainda expande para quem pediu menos movimento');
  assert.equal(reduzido.sombra, 'none', 'a sombra do aperto continua acendendo');
  assert.equal(parseFloat(reduzido.subida), 0, `a barra ainda sobe animada: ${reduzido.subida}`);
  assert.equal(reduzido.animacoes, 0, 'sobrou animação rodando no movimento reduzido');
  assert.equal(reduzido.enchendo, 'sim', 'o botão parou de mostrar que está sendo segurado');
  /* Ele MOSTRA que está segurando: vermelho fraco, não invisível. Quem pediu
     menos movimento continua vendo que algo acontece. */
  assert.ok(parseFloat(reduzido.opacidade) > 0.2 && parseFloat(reduzido.opacidade) < 0.8,
    `o aviso de "estou segurando" sumiu ou ficou chapado: opacidade ${reduzido.opacidade}`);

  /* E protege: soltar antes continua não apagando. */
  await p.mouse.up();
  await p.waitForTimeout(250);
  assert.equal(await conta(), 0, 'no movimento reduzido, soltar antes do fim apagou');

  /* E o tempo é o MESMO: 1,2s continua apagando. */
  await p.hover(GRANDE);
  await p.mouse.down();
  await p.waitForTimeout(1500);
  await p.mouse.up();
  await p.waitForTimeout(250);
  assert.equal(await conta(), 1, 'no movimento reduzido o botão deixou de apagar');
  assert.equal(
    await p.evaluate(sel => getComputedStyle(document.querySelector(sel)).animationName, GRANDE),
    'none', 'o assentar ainda sacode quem pediu menos movimento',
  );

  /* ─── 8. ÁREA ANIMADA ───────────────────────────────────────────
     Área é o que trava celular, não a contagem de animações. O que se mexe
     aqui é o botão e o retângulo dentro dele — nada que encoste na tela. */
  await p.click('#motion-full');
  await zerar();
  await p.hover(GRANDE);
  await p.mouse.down();
  await p.waitForTimeout(300);
  const area = await p.evaluate(() => {
    const tela = innerWidth * innerHeight;
    let soma = 0;
    for (const anim of document.getAnimations()) {
      const alvo = anim.effect?.target;
      if (!alvo?.getBoundingClientRect) continue;
      const r = alvo.getBoundingClientRect();
      soma += r.width * r.height;
    }
    return soma / tela;
  });
  await p.mouse.up();
  await p.waitForTimeout(400);
  assert.ok(area < 0.05, `o aperto anima ${(area * 100).toFixed(1)}% da tela — é um botão, não um painel`);

  assert.deepEqual(erros, [], 'erro de JavaScript na página');
  await navegador.close();
  console.log('segurar para excluir: tudo certo');
})().catch(e => { console.error(e.message); process.exit(1); });
