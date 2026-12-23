/**
 * SEGURAR PARA EXCLUIR: AS GARANTIAS, SEM NAVEGADOR
 *
 * O que está em jogo aqui não é animação: é conteúdo que não volta. A
 * regra do projeto diz que nada sai do Firebase sem intenção, e este botão
 * é o portão. Então cada garantia é cobrada na máquina pura, onde ela pode
 * ser quebrada de propósito e vista falhando em um segundo.
 *
 * Cobre a REGRA, não a forma: nenhum teste aqui olha string de CSS nem
 * nome de classe. O que não dá para cobrar sem pixel — que a barra de fato
 * enche, que o movimento reduzido não mexe nada — mora em
 * tests/browser/segurar-para-excluir.cjs.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DURACAO_PADRAO, ENCHENDO, ESTADO_INICIAL, FEITO, DRENANDO, PARADO,
  MINIMO_PARA_DRENAR, TOQUE_SEM_INTENCAO,
  fracaoCheia, marcasDoBotao, proximoEstado, teclaQueSegura, tempoParaDrenar,
} from '../src/core/segurarParaExcluir.mjs';

const ler = caminho => readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8');

/** Segura por `ms` e devolve o estado. Sem relógio de verdade: o tempo é
 *  argumento, que é justamente o motivo de a máquina ser pura. */
const segurarPor = (ms, duracao = DURACAO_PADRAO) => {
  const apertado = proximoEstado(ESTADO_INICIAL, { tipo: 'pressionar', agora: 1000, duracao });
  return proximoEstado(apertado, { tipo: 'soltar', agora: 1000 + ms });
};

test('o tempo é o longo que o Gabriel escolheu, 1,2 segundo', () => {
  assert.equal(DURACAO_PADRAO, 1200);
  assert.equal(ESTADO_INICIAL.duracao, 1200);
});

test('soltar antes do fim NÃO apaga, em nenhum ponto do caminho', () => {
  /* O ponto mais perigoso é o penúltimo milissegundo: é onde um `>=`
     trocado por `>` deixaria passar. */
  for (const ms of [0, 1, 100, 600, 1100, 1199]) {
    const estado = segurarPor(ms);
    assert.equal(estado.disparos, 0, `soltar com ${ms}ms apagou alguma coisa`);
    assert.equal(estado.fase, DRENANDO);
  }
});

test('segurar até o fim apaga UMA VEZ SÓ, mesmo com o relógio repetindo', () => {
  const apertado = proximoEstado(ESTADO_INICIAL, { tipo: 'pressionar', agora: 0 });
  const feito = proximoEstado(apertado, { tipo: 'completar', agora: 1200 });
  assert.equal(feito.disparos, 1);
  assert.equal(feito.fase, FEITO);

  /* Dois timers vivos, uma remontagem, um evento duplicado: o segundo
     `completar` não pode somar. */
  const denovo = proximoEstado(feito, { tipo: 'completar', agora: 1201 });
  assert.equal(denovo.disparos, 1, 'completar duas vezes apagou duas vezes');
  assert.equal(proximoEstado(denovo, { tipo: 'completar', agora: 1300 }).disparos, 1);
});

test('relógio que dispara DEPOIS de soltar não apaga nada', () => {
  /*
    É a falha que mais assusta, porque ela some do olho: o dedo sai, o
    `setTimeout` não é limpo a tempo, e o conteúdo desaparece meio segundo
    depois sem ninguém ter encostado em nada. A máquina fecha a porta por
    dentro: fora de `enchendo`, `completar` não é nada.
  */
  const soltou = segurarPor(300);
  const atrasado = proximoEstado(soltou, { tipo: 'completar', agora: 2000 });
  assert.equal(atrasado.disparos, 0, 'um timer esquecido conseguiu apagar sozinho');
  assert.equal(atrasado.fase, DRENANDO);
});

test('soltar sem ter apertado não dispara nem avisa', () => {
  /* `pointerleave` chega o tempo todo, com o dedo longe do botão. */
  const estado = proximoEstado(ESTADO_INICIAL, { tipo: 'soltar', agora: 500 });
  assert.equal(estado, ESTADO_INICIAL);
  assert.equal(estado.avisarQueSoltou, false);
});

test('apertar de novo no meio do aperto não reinicia a contagem', () => {
  const apertado = proximoEstado(ESTADO_INICIAL, { tipo: 'pressionar', agora: 1000 });
  const outroDedo = proximoEstado(apertado, { tipo: 'pressionar', agora: 1700 });
  assert.equal(outroDedo.comecouEm, 1000, 'o segundo dedo zerou o relógio do primeiro');
  assert.equal(outroDedo, apertado);
});

test('drenar é mais rápido do que encheu, e proporcional', () => {
  /* Encheu quase tudo: escorre de cima a baixo, mas em menos tempo. */
  const cheio = segurarPor(1200);
  assert.ok(cheio.drenar < 1.2, 'a drenagem ficou tão lenta quanto o enchimento');
  /* Encheu um terço: escorre menos ainda. */
  const terco = segurarPor(400);
  assert.ok(terco.drenar < cheio.drenar, 'a drenagem parou de ser proporcional');

  /* A regra inteira, em todo ponto: nunca mais lenta do que o que encheu,
     a não ser pelo piso — que existe para o toque de raspão não piscar. */
  for (let ms = 0; ms <= 1200; ms += 37) {
    const d = segurarPor(ms).drenar;
    assert.ok(d >= MINIMO_PARA_DRENAR, `drenagem de ${ms}ms abaixo do piso: ${d}s`);
    assert.ok(
      d <= Math.max(MINIMO_PARA_DRENAR, ms / 1000) + 1e-9,
      `soltar com ${ms}ms demorou ${d}s para drenar — mais do que levou para encher`,
    );
  }
});

test('o piso da drenagem segura o toque de raspão', () => {
  assert.equal(tempoParaDrenar(0), MINIMO_PARA_DRENAR);
  assert.equal(tempoParaDrenar(5), MINIMO_PARA_DRENAR);
  assert.equal(tempoParaDrenar(-999), MINIMO_PARA_DRENAR, 'relógio para trás virou tempo negativo');
});

test('a fração nunca sai de 0..1, nem com lixo no lugar do relógio', () => {
  assert.equal(fracaoCheia(600, 1200), 0.5);
  assert.equal(fracaoCheia(5000, 1200), 1, 'aba em segundo plano estourou a barra');
  assert.equal(fracaoCheia(-30, 1200), 0);
  assert.equal(fracaoCheia(NaN, 1200), 0);
  assert.equal(fracaoCheia(600, 0), 1, 'duração zero teria virado divisão por zero');
});

test('o aviso "soltou antes" só aparece quando houve intenção', () => {
  /* Raspão de dedo em lista rolando não merece texto nenhum na tela. */
  assert.equal(segurarPor(20).avisarQueSoltou, false);
  assert.equal(segurarPor(Math.ceil(TOQUE_SEM_INTENCAO * DURACAO_PADRAO) + 5).avisarQueSoltou, true);
  assert.equal(segurarPor(900).avisarQueSoltou, true);
});

test('o teclado abre com Espaço e Enter, e só com eles', () => {
  for (const tecla of [' ', 'Spacebar', 'Enter']) {
    assert.ok(teclaQueSegura(tecla), `${tecla} deveria segurar`);
  }
  for (const tecla of ['a', 'Tab', 'Escape', 'ArrowDown', 'Delete', '']) {
    assert.ok(!teclaQueSegura(tecla), `${tecla} não deveria segurar`);
  }
});

test('a repetição automática do teclado é ignorada', () => {
  /*
    Sem esta guarda, o `keydown` repetido reinicia o enchimento dezenas de
    vezes por segundo e o botão NUNCA chega ao fim. Quem navega por teclado
    fica sem conseguir apagar nada, sem nenhuma pista do motivo.
  */
  assert.ok(!teclaQueSegura(' ', true));
  assert.ok(!teclaQueSegura('Enter', true));

  const apertado = proximoEstado(ESTADO_INICIAL, { tipo: 'tecla', agora: 1000, key: ' ' });
  assert.equal(apertado.fase, ENCHENDO);
  const repetiu = proximoEstado(apertado, { tipo: 'tecla', agora: 1050, key: ' ', repeat: true });
  assert.equal(repetiu.comecouEm, 1000, 'a repetição do teclado zerou o relógio');

  /* E a repetição a frio também não começa nada. */
  const frio = proximoEstado(ESTADO_INICIAL, { tipo: 'tecla', agora: 1, key: ' ', repeat: true });
  assert.equal(frio.fase, PARADO);
});

test('tecla que não segura não começa nada', () => {
  const estado = proximoEstado(ESTADO_INICIAL, { tipo: 'tecla', agora: 1000, key: 'Delete' });
  assert.equal(estado.fase, PARADO);
  assert.equal(estado.disparos, 0);
});

test('o assentar devolve o botão ao repouso, e só a partir de "feito"', () => {
  const feito = proximoEstado(
    proximoEstado(ESTADO_INICIAL, { tipo: 'pressionar', agora: 0 }),
    { tipo: 'completar', agora: 1200 },
  );
  const parado = proximoEstado(feito, { tipo: 'assentou' });
  assert.equal(parado.fase, PARADO);
  assert.equal(parado.disparos, 1, 'o contador de disparos foi zerado junto');
  /* No meio do aperto, não. */
  const enchendo = proximoEstado(ESTADO_INICIAL, { tipo: 'pressionar', agora: 0 });
  assert.equal(proximoEstado(enchendo, { tipo: 'assentou' }).fase, ENCHENDO);
});

test('evento desconhecido não mexe no estado', () => {
  const enchendo = proximoEstado(ESTADO_INICIAL, { tipo: 'pressionar', agora: 0 });
  assert.equal(proximoEstado(enchendo, { tipo: 'qualquer-coisa' }), enchendo);
  assert.equal(proximoEstado(enchendo, {}), enchendo);
  assert.equal(proximoEstado(undefined, { tipo: 'completar' }).disparos, 0);
});

test('as marcas entregam ao CSS os dois tempos separados', () => {
  const enchendo = proximoEstado(ESTADO_INICIAL, { tipo: 'pressionar', agora: 0, duracao: 1200 });
  const m = marcasDoBotao(enchendo);
  assert.equal(m.enchendo, 'sim');
  assert.equal(m.feito, 'nao');
  assert.equal(m['--tempo'], '1200ms');
  /* Subida e descida nunca valem a mesma coisa: são duas variáveis. */
  assert.notEqual(m['--tempo'], m['--drenar']);
  assert.match(m['--drenar'], /^[\d.]+s$/);
});

/* ─────────────────────────────────────────────────────────────────
   O QUE O CSS NÃO PODE DEIXAR DE FAZER
   Três linhas, três leis do projeto. Não é o desenho que está sendo
   cobrado, é a propriedade que trava celular e a regra que protege quem
   pediu menos movimento.
   ───────────────────────────────────────────────────────────────── */

const css = ler('src/core/segurarParaExcluir.css');

const semComentarios = texto => texto.replace(/\/\*[\s\S]*?\*\//g, '');

/**
 * O corpo de cada `@keyframes`, extraído CONTANDO CHAVES.
 *
 * A primeira versão disto não contava: cortava em `indexOf('\n}')` e depois
 * procurava propriedade em COMEÇO DE LINHA. Os quadros deste arquivo são de
 * uma linha só (`38% { transform: scale(.97); }`), então o regex nunca
 * casava com nada e o teste passava vazio — eu enfiei um `box-shadow`
 * dentro do quadro-chave de propósito e ele não acusou.
 *
 * É literalmente o erro que o projeto já registrou duas vezes: intervalo
 * que atravessa o bloco, e comparador que nunca acusou diferença nenhuma.
 */
function quadrosChave(css) {
  const corpos = [];
  let i = 0;
  while ((i = css.indexOf('@keyframes', i)) >= 0) {
    const abre = css.indexOf('{', i);
    if (abre < 0) break;
    let nivel = 0, fim = css.length;
    for (let j = abre; j < css.length; j += 1) {
      if (css[j] === '{') nivel += 1;
      else if (css[j] === '}') { nivel -= 1; if (nivel === 0) { fim = j; break; } }
    }
    corpos.push(css.slice(abre + 1, fim));
    i = fim + 1;
  }
  return corpos;
}

/** Cada quadro de dentro, como `['38%', 'transform: scale(.97);']`. */
const quadrosDe = corpo => [...corpo.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .map(m => [m[1].trim(), m[2].trim()]);

test('o enchimento é transform, nunca height', () => {
  const limpo = semComentarios(css);
  /* `height` ou `width` animados num botão que fica 1,2s em movimento
     custariam layout a cada quadro. */
  const transicoes = [...limpo.matchAll(/transition:\s*([^;}]+)/g)].map(m => m[1]);
  for (const t of transicoes) {
    assert.ok(
      !/\b(height|width|top|bottom|left|right|margin|padding)\b/.test(t),
      `transição de propriedade que custa layout: ${t.trim()}`,
    );
  }
  const corpos = quadrosChave(limpo);
  assert.ok(corpos.length > 0, 'nenhum @keyframes foi lido — o teste ficaria vazio');
  let quadrosLidos = 0;
  for (const corpo of corpos) {
    for (const [seletor, declaracoes] of quadrosDe(corpo)) {
      quadrosLidos += 1;
      for (const [, p] of declaracoes.matchAll(/([a-z-]+)\s*:/g)) {
        assert.ok(
          ['transform', 'opacity'].includes(p),
          `o quadro ${seletor} mexe em "${p}": só transform e opacity são de graça`,
        );
      }
    }
  }
  assert.ok(quadrosLidos >= 3, `só li ${quadrosLidos} quadros: o teste passaria vazio`);
  assert.match(limpo, /transform-origin:\s*50% 100%/, 'a garrafa parou de encher pelo pé');
});

test('nenhum quadro-chave termina em scale(1) no lugar de none', () => {
  /* Transform diferente de `none` faz do botão o bloco de referência de
     todo `position:fixed` dentro dele, e o defeito aparece longe. */
  const corpos = quadrosChave(semComentarios(css));
  let finaisLidos = 0;
  for (const corpo of corpos) {
    for (const [seletor, declaracoes] of quadrosDe(corpo)) {
      if (!/^(100%|to)$/.test(seletor)) continue;
      finaisLidos += 1;
      assert.match(declaracoes, /transform:\s*none/, `o quadro final de ${seletor} não volta a none`);
    }
  }
  assert.ok(finaisLidos > 0, 'nenhum quadro final foi lido — o teste ficaria vazio');
});

test('movimento reduzido é atendido, e com especificidade que vence', () => {
  const limpo = semComentarios(css);
  assert.ok(!/prefers-reduced-motion/.test(limpo), 'a escolha é do jogador, não do sistema');

  /* A regra que PARA precisa repetir o caminho inteiro da que LIGA. Se o
     `[data-enchendo]` cair do seletor reduzido, a especificidade inverte
     e o botão volta a encher para quem pediu que não enchesse. */
  assert.match(
    limpo,
    /html\[data-motion='reduced'\]\s+\.segurar-excluir\[data-enchendo='sim'\]::before/,
    'o freio do enchimento perdeu o caminho completo do seletor',
  );
  assert.match(
    limpo,
    /html\[data-motion='reduced'\]\s+\.segurar-excluir\[data-enchendo='sim'\]\s*\{[^}]*transform:\s*none/,
    'o botão voltou a expandir para quem pediu menos movimento',
  );
  /* E `animation:none` nunca anda sozinho neste projeto. */
  const freioDoAssentar = limpo.match(
    /html\[data-motion='reduced'\]\s+\.segurar-excluir\[data-feito='sim'\]\s*\{([^}]*)\}/,
  );
  assert.ok(freioDoAssentar, 'o assentar deixou de ser freado no movimento reduzido');
  assert.match(freioDoAssentar[1], /opacity:\s*1/, 'animation:none sem opacity:1 esconde o botão');
});

test('a lixeira existe na biblioteca e não é o fechar disfarçado', () => {
  const icones = ler('src/core/Icone.jsx');
  const desenhos = Object.fromEntries(
    [...icones.matchAll(/^ {2}([a-zA-Z]+): *(.+),$/gm)].map(m => [m[1], m[2]]),
  );
  assert.ok(desenhos.lixeira, 'o botão pede <Icone nome="lixeira"> e ele sumiria em silêncio');
  assert.notEqual(desenhos.lixeira, desenhos.fechar);
  /* Mesmo traço dos outros. O `<svg>` em volta é montado uma vez no
     componente — com `currentColor`, traço 1,5 e caixa de 24 —, então o
     que se cobra do desenho é caber nela e não trazer cor própria: cor
     fixa aqui faria o ícone ignorar o tema da mesa. */
  for (const n of [...desenhos.lixeira.matchAll(/-?\d+(?:\.\d+)?/g)].map(Number)) {
    assert.ok(Math.abs(n) <= 24, `a lixeira desenha fora da caixa de 24: ${n}`);
  }
  assert.ok(!/#[0-9a-f]{3,6}|rgb|fill="(?!none)/i.test(desenhos.lixeira), 'a lixeira trouxe cor própria');
});

test('o botão não tem porta dos fundos: nenhum onClick que exclua', () => {
  /*
    Um clique seco neste botão não faz nada. Se um dia alguém ligar
    `aoExcluir` no `onClick` "para funcionar no teste", a proteção inteira
    vira enfeite — e ninguém notaria, porque segurar continuaria apagando.
  */
  const jsx = ler('src/core/BotaoSegurarParaExcluir.jsx');
  const onClick = jsx.match(/onClick=\{([^}]*(?:\{[^}]*\})?[^}]*)\}/);
  assert.ok(onClick, 'o onClick que barra o clique seco sumiu');
  assert.ok(
    !/aoExcluir|excluirRef/.test(onClick[1]),
    'o clique seco voltou a apagar: a exigência de segurar virou enfeite',
  );
  assert.match(jsx, /onKeyDown=\{comecar\}/, 'o teclado perdeu o caminho para segurar');
  for (const cancelamento of ['onPointerUp', 'onPointerLeave', 'onPointerCancel', 'onKeyUp', 'onBlur']) {
    assert.match(jsx, new RegExp(`${cancelamento}=\\{soltar\\}`), `${cancelamento} parou de cancelar`);
  }
});
