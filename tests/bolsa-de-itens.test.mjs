/**
 * A BOLSA: PROCURAR E ENTREGAR SÃO DOIS TRABALHOS
 *
 * O pedido do Gabriel foi direto: "arrume a parte dos itens que eu disse
 * sobre aparecer para todo mundo, ao invés de aparecer só para certos
 * personagens. Eu preciso disso."
 *
 * Quem vê o quê é guardado por `tests/quem-ve-o-item.test.mjs`. Este
 * arquivo guarda a outra metade, que é onde o erro de entregar para a
 * pessoa errada de fato acontece: a TELA.
 *
 * O que estava quebrado, medido na tela renderizada e não deduzido do
 * código: o cartão do Mestre tinha 86px de largura e carregava foto, nome,
 * selo, "quem vê" em 9px, três botões de alcance e a lista de fichas. Os
 * três botões ficavam com 30x19, 36x19 e 44x19 pixels, contra um piso de
 * 44x44. Os cartões estouravam a coluna e vazavam para fora do painel.
 *
 * Numa tela onde o erro é mostrar o item para a pessoa errada — e esse
 * erro não tem desfazer, porque ela já viu — alvo de 19 pixels de altura é
 * o jeito de fazer o erro acontecer.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MARCAS, marcaDoItem, estaEntregue, resumoDaBolsa } from '../src/features/oneshot/marcaDaPlateia.mjs';

const jsx = readFileSync(new URL('../src/features/oneshot/ItensDaNoite.jsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/features/oneshot/itens-da-noite.css', import.meta.url), 'utf8');
const semComentarios = css.replace(/\/\*[\s\S]*?\*\//g, '');

/* ═══════════ A MARCA DE QUEM VÊ ═══════════ */

test('os três estados têm forma própria, não só cor', () => {
  /*
    A MESMA REGRA QUE ACABOU DE VALER PARA OS TEMAS, E AQUI VALE MAIS.

    Esta tela é usada de madrugada, com o brilho baixo, em seis celulares
    diferentes — e uma pessoa em doze não distingue vermelho de verde. Um
    ponto dourado e um ponto cinza são o mesmo ponto em escala de cinza.

    Os círculos são DESENHADOS em CSS: cheio, meio cheio, vazio. Eram
    glifos (○ ◑ ●), e na tela renderizada o ◑ saiu como um triangulozinho,
    porque as fontes do projeto não têm esses caracteres e cada uma cai
    numa fonte de recurso diferente.
  */
  assert.ok(!/simbolo/.test(JSON.stringify(MARCAS)),
    'o símbolo não pode voltar a ser um caractere: ele depende da fonte');

  assert.match(semComentarios, /\.itn-marca i\{[^}]*border-radius:50%/,
    'a marca da grade é um círculo desenhado');
  assert.match(semComentarios, /\.itn-marca\[data-estado="mesa"\] i\{[^}]*background:currentColor/,
    'a mesa inteira = círculo cheio');
  assert.match(semComentarios, /\.itn-marca\[data-estado="alguns"\] i\{[^}]*linear-gradient\(90deg,currentColor 0 50%/,
    'alguns = meio cheio');
  /* "ninguém" é o círculo só com borda, que é o estado base: não precisa
     de regra própria, e é por isso que não tem uma. */
});

test('a marca diz quantas pessoas, não só que são "algumas"', () => {
  assert.equal(marcaDoItem('alguns', 2).texto, '2 pessoas');
  assert.equal(marcaDoItem('alguns', 1).texto, '1 pessoa');
  assert.equal(marcaDoItem('mesa').texto, 'a mesa');
  assert.equal(marcaDoItem('ninguem').texto, 'ninguém');
});

test('"alguns" com ninguém apontado é marcado como engano', () => {
  /* Parece liberado e não é. Já enganou uma vez — o comentário do código
     antigo registra isso: "o botão aceso sozinho já enganou uma vez". */
  assert.equal(marcaDoItem('alguns', 0).enganoso, true);
  assert.equal(marcaDoItem('alguns', 1).enganoso, false);
  assert.equal(marcaDoItem('mesa').enganoso, false);
  assert.equal(marcaDoItem('ninguem').enganoso, false);

  assert.match(semComentarios, /\.itn-marca\[data-engano="sim"\]\{[^}]*border-style:dashed/,
    'o cartão precisa marcar visualmente o estado que engana');
  assert.match(jsx, /itn-engano/, 'e a gaveta precisa dizer por extenso');
});

test('alcance desconhecido não vira "entregue" por acidente', () => {
  for (const ruim of [undefined, null, '', 'qualquer', 0, {}]) {
    assert.equal(marcaDoItem(ruim).id, 'ninguem',
      `${JSON.stringify(ruim)} tem de cair no mais fechado`);
    assert.equal(estaEntregue(ruim), false);
  }
});

test('o resumo responde "já entreguei tudo?" sem conferir item por item', () => {
  assert.equal(resumoDaBolsa([]), '');
  assert.equal(resumoDaBolsa([{ alcance: 'ninguem' }]), '1 item, nada entregue');
  assert.equal(resumoDaBolsa([{ alcance: 'mesa' }, { alcance: 'mesa' }]), '2 itens, tudo entregue');
  assert.equal(
    resumoDaBolsa([{ alcance: 'mesa' }, { alcance: 'alguns', quantos: 2 }, { alcance: 'ninguem' }]),
    '2 de 3 entregues',
  );
  /* "alguns" sem ninguém apontado NÃO conta como entregue: é justamente o
     caso que engana. */
  assert.equal(resumoDaBolsa([{ alcance: 'alguns', quantos: 0 }]), '1 item, nada entregue');
});

/* ═══════════ OS ALVOS DE TOQUE ═══════════ */

test('tudo que decide quem vê tem alvo de 44px', () => {
  const alvos = {
    '.itn-opcao': 48,       // as três opções de alcance
    '.itn-quem label': 44,  // cada pessoa da lista
    '.itn-gaveta-pronto': 44,
  };
  for (const [seletor, piso] of Object.entries(alvos)) {
    const i = semComentarios.indexOf(`${seletor}{`);
    assert.ok(i > 0, `falta a regra de ${seletor}`);
    const bloco = semComentarios.slice(i, semComentarios.indexOf('}', i));
    const m = bloco.match(/min-height:(\d+)px/);
    assert.ok(m && Number(m[1]) >= piso,
      `${seletor}: alvo de ${m?.[1]}px, piso ${piso}px`);
  }
});

test('as opções não voltam a ficar lado a lado', () => {
  /* Três botões numa linha dentro de um cartão de 86px foi o que produziu
     os alvos de 30x19. Empilhadas, cada uma ocupa a largura inteira. */
  const i = semComentarios.indexOf('.itn-opcoes{');
  const bloco = semComentarios.slice(i, semComentarios.indexOf('}', i));
  assert.match(bloco, /display:grid/, 'empilhadas, não lado a lado');
  assert.ok(!/display:flex/.test(bloco));
});

/* ═══════════ A GRADE NÃO PODE VAZAR ═══════════ */

test('nada na grade pode estourar a coluna', () => {
  /*
    Duas armadilhas da mesma família, as duas medidas na tela:

    1. Os cartões antigos vazavam para fora do painel — o último de cada
       linha saía cortado pela borda.
    2. O texto `nowrap` da marca virava a largura mínima do botão, que
       passava a medir 124px dentro de um cartão de 112.

    Todo filho de grid nasce com `min-width:auto`, que quer dizer "não
    encolha abaixo do conteúdo". Sem `min-width:0` o conteúdo manda na
    coluna, e não o contrário.
  */
  assert.match(semComentarios, /\.itn-grade > li\{min-width:0\}/);
  assert.match(semComentarios, /\.itn-carta-botao > \*\{min-width:0/);
  assert.match(semComentarios, /\.itn-grade\{[^}]*minmax\(100px,1fr\)/,
    'a coluna precisa de largura mínima declarada');
});

test('o cartão do Mestre é o próprio botão, sem caixa no meio', () => {
  /* Caixa dentro de caixa: o grid externo dimensionava a linha em 116px
     enquanto o botão precisava de 152, e o cartão cortava a marca de quem
     vê — a informação mais importante da tela do Mestre.
     `display:contents` tira a caixa do meio do caminho. A lista continua
     uma lista para leitor de tela: isso muda a caixa, não o papel. */
  assert.match(semComentarios, /\.itn-carta:has\(\.itn-carta-botao\)\{display:contents\}/);
  assert.ok(!/all:unset/.test(semComentarios),
    '`all:unset` zera o box-sizing junto, e foi o que estourou o botão');
});

/* ═══════════ O QUE CHEGA NO MEIO DA CENA ═══════════ */

test('item novo se anuncia uma vez, e só uma', () => {
  /* O Mestre entrega com a bolsa já aberta na tela do jogador. Sem marca,
     a chave só aparece e ninguém nota. Com marca permanente, vira enfeite
     e para de significar "chegou agora". */
  assert.match(semComentarios, /\.itn-carta\[data-chegando="sim"\]\{[^}]*animation:itnChegou/);
  assert.match(semComentarios, /@keyframes itnChegou/);
  assert.match(jsx, /jaVistos\.current\.add\(id\)/,
    'item já visto não pode reanimar quando a bolsa é reaberta');
  assert.match(jsx, /clearTimeout\(t\)/, 'o temporizador precisa ser limpo');
});

test('sem movimento, o item novo ainda é notado', () => {
  /* `animation:none` sozinho deixaria o cartão no estado inicial do
     `both`, que é opacity 0: o item novo ficaria invisível justamente
     para quem pediu menos movimento. */
  const i = semComentarios.indexOf('html[data-motion="reduced"] .itn-carta[data-chegando="sim"]');
  assert.ok(i > 0, 'falta a regra de movimento reduzido para o item novo');
  const bloco = semComentarios.slice(semComentarios.indexOf('{', i), semComentarios.indexOf('}', i));
  assert.match(bloco, /box-shadow/, 'sem animação, o destaque tem de ficar');
  assert.ok(!/opacity:0/.test(bloco));
});

test('nada que anima na bolsa usa filtro', () => {
  /* Medido neste projeto: a existência de um filtro num elemento animado
     custa mais que o raio dele. */
  for (const regra of ['@keyframes itnChegou', '@keyframes itnGaveta']) {
    const i = semComentarios.indexOf(regra);
    assert.ok(i > 0, `falta ${regra}`);
    const fim = semComentarios.indexOf('\n}', i);
    assert.ok(!/filter:/.test(semComentarios.slice(i, fim)), `${regra} não pode ter filtro`);
  }
});

/* ═══════════ O QUE NÃO PODE SE PERDER NA REFORMA ═══════════ */

test('a conferência de quem vê continua na tela, e não só no banco', () => {
  /* Na mesa principal todo visitante nasce com papel de mestre, porque ela
     existe desde antes do login — então a consulta devolve a coleção
     inteira para qualquer um. A tela desenhava o que recebia, e os itens
     apareciam para todo mundo. */
  assert.match(jsx, /aparicoesVisiveis\(bolsaDeItens\(aparicoes\), euVejo\)/);
  assert.match(jsx, /fichaId: String\(fichaDoJogador/);
});

test('revelar continua pedindo confirmação; recolher continua indo direto', () => {
  /* Mostrar para a pessoa errada não tem desfazer. Confirmar os dois
     igualmente treinaria o Mestre a clicar em "sim" sem ler. */
  assert.match(jsx, /estaAbrindo\(base, proximo\)/);
  assert.match(jsx, /setAConfirmar\(\{ proximo, pergunta \}\)/);
});

test('o jogador não recebe cartão clicável', () => {
  /* Ele não entrega nada, e um cartão que afunda ao toque sem fazer nada é
     uma promessa falsa. */
  assert.match(jsx, /return mestre \? \(/);
});
