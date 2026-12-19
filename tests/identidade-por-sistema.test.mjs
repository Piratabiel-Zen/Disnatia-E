/**
 * A IDENTIDADE DE CADA SISTEMA
 *
 * A exigência que manda nestes testes: "a diferença deve ser perceptível
 * mesmo em escala de cinza". Cor diferente não basta — matiz é a primeira
 * coisa que some num monitor ruim, num projetor de sala e nos olhos de
 * quem não distingue vermelho de verde.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  IDENTIDADES, RESERVADOS, identidadeDe, aplicarIdentidade, abasOrdenadas,
  luminancia, contraste, distinguemNoCinza, podeCadastrar,
} from '../src/core/sistemas/identidade.mjs';
import { SISTEMAS } from '../src/core/sistemas/index.mjs';

const ids = Object.keys(IDENTIDADES);

test('todo sistema cadastrado tem identidade, e vice-versa', () => {
  /* Um sistema sem identidade herda a da Dinastia E em silêncio e a mesa
     nova nasce parecida com a antiga sem ninguém ter decidido isso. */
  for (const id of Object.keys(SISTEMAS)) {
    assert.ok(IDENTIDADES[id], `o sistema ${id} não tem identidade declarada`);
  }
  for (const id of ids) {
    assert.ok(SISTEMAS[id], `a identidade ${id} não corresponde a sistema nenhum`);
  }
});

test('os três sistemas se distinguem em escala de cinza, dois a dois', () => {
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const r = distinguemNoCinza(ids[i], ids[j]);
      assert.ok(r.distinguem,
        `${ids[i]} e ${ids[j]} não se distinguem sem cor `
        + `(claridade ${r.difDeClaridade}, ${r.diferencasQueNaoSaoCor} diferenças que não são cor)`);
    }
  }
});

test('a diferença não depende de matiz nenhuma', () => {
  /* A prova direta: zerando a cor e ficando só com a claridade, os fundos
     continuam diferentes. */
  const claridades = ids.map(id => luminancia(identidadeDe(id).fundo));
  for (let i = 0; i < claridades.length; i++) {
    for (let j = i + 1; j < claridades.length; j++) {
      assert.notEqual(claridades[i].toFixed(3), claridades[j].toFixed(3),
        `${ids[i]} e ${ids[j]} têm a mesma claridade de fundo`);
    }
  }
});

test('cada sistema tem letra, forma e régua próprias', () => {
  const letras = new Set(ids.map(id => identidadeDe(id).letra));
  const cantos = new Set(ids.map(id => identidadeDe(id).canto));
  const reguas = new Set(ids.map(id => identidadeDe(id).regua));
  assert.ok(letras.size >= 2, 'pelo menos duas famílias de letra diferentes');
  assert.equal(cantos.size, ids.length, 'cada sistema com o seu canto');
  assert.equal(reguas.size, ids.length, 'cada sistema com a sua régua de espaçamento');
});

test('o texto continua legível em todos eles', () => {
  /* Identidade não pode custar leitura. 4,5:1 é o piso de corpo de texto. */
  for (const id of ids) {
    const i = identidadeDe(id);
    const c = contraste(i.fundo, i.tinta);
    assert.ok(c >= 4.5, `${id}: contraste de ${c}:1 entre fundo e tinta`);
  }
});

test('a ordem das abas põe outra coisa na frente em cada mesa', () => {
  /* É a diferença mais forte de todas e não custa um pixel: quem abre as
     duas mesas vê coisas diferentes antes de ler uma palavra. */
  const primeiras = ids.map(id => identidadeDe(id).ordemDasAbas[0]);
  assert.equal(new Set(primeiras).size, ids.length, `as primeiras abas se repetem: ${primeiras}`);

  /* E o que o pedido nomeia: cenário e pistas na frente no Relatos do
     Macabro; mapa e ficha na frente na Dinastia E. */
  assert.equal(identidadeDe('oneshot').ordemDasAbas[0], 'cenarios');
  assert.equal(identidadeDe('oneshot').ordemDasAbas[1], 'documentos');
  assert.equal(identidadeDe('dinastia-e').ordemDasAbas[0], 'mapabatalha');
  assert.equal(identidadeDe('dinastia-e').ordemDasAbas[1], 'fichas');
  assert.equal(identidadeDe('cain').ordemDasAbas[0], 'documentos');
});

test('aba que o sistema não nomeia vai para o fim, não some', () => {
  const abas = [{ id: 'fichas' }, { id: 'abaNova' }, { id: 'mapabatalha' }];
  const ordenadas = abasOrdenadas('dinastia-e', abas).map(a => a.id);
  assert.deepEqual(ordenadas, ['mapabatalha', 'fichas', 'abaNova']);
  assert.equal(ordenadas.length, abas.length, 'nenhuma aba pode sumir na ordenação');
});

test('ordenar aceita lista de ids, não só de objetos', () => {
  assert.deepEqual(abasOrdenadas('oneshot', ['fichas', 'cenarios']), ['cenarios', 'fichas']);
});

test('a identidade vira variáveis de CSS e um atributo', () => {
  /* Variável e não classe por componente: uma tela nova herda a
     identidade sem saber que sistemas existem. */
  const falso = { style: { setProperty(k, v) { this[k] = v; } }, dataset: {} };
  const vars = aplicarIdentidade('cain', falso);
  assert.equal(falso.dataset.sistema, 'cain');
  assert.equal(vars['--sis-fundo'], IDENTIDADES.cain.fundo);
  assert.equal(falso.style['--sis-canto'], '5px');
  assert.ok(vars['--sis-letra'].includes('Mono'));
});

test('sistema desconhecido cai no padrão sem quebrar', () => {
  assert.equal(identidadeDe('nao-existe').nome, 'Dinastia E');
  assert.equal(identidadeDe(undefined).nome, 'Dinastia E');
  assert.equal(identidadeDe('').nome, 'Dinastia E');
});

/* ═══════════════ OS SISTEMAS QUE AINDA NÃO ENTRARAM ═══════════════ */

test('os quatro sistemas pedidos têm lugar reservado, sem conteúdo', () => {
  const reservados = RESERVADOS.map(r => r.id);
  for (const id of ['tormenta20', 'dnd', 'ordem-paranormal', 'jjk']) {
    assert.ok(reservados.includes(id), `${id} não tem lugar reservado`);
  }
  /* Reservar lugar não é cadastrar: nenhum deles vira sistema ativo. */
  for (const r of RESERVADOS) {
    assert.ok(!SISTEMAS[r.id], `${r.id} foi cadastrado sem licença verificada`);
    assert.ok(!IDENTIDADES[r.id]);
  }
});

test('nenhum reservado pode ser cadastrado, e a recusa diz por quê', () => {
  for (const r of RESERVADOS) {
    const resposta = podeCadastrar(r.id);
    assert.equal(resposta.pode, false);
    assert.match(resposta.motivo, /licença/i);
    assert.match(resposta.motivo, /não publica|nao publica/i);
  }
  assert.equal(podeCadastrar('cain').pode, true);
  assert.equal(podeCadastrar('inventado').pode, false);
});

test('a licença de todo reservado está marcada como não verificada', () => {
  for (const r of RESERVADOS) assert.equal(r.licenca, 'nao-verificada');
});

test('a auditoria do Cain está escrita onde quem for mexer vai ler', () => {
  /* O pedido manda auditar como Cain e Estrela de Absinto estão
     cadastrados e não assumir nada. O resultado: Estrela de Absinto é
     CAMPANHA, não sistema, e roda o sistema `cain`; e o CAIN não é
     autoral. Isso fica no código, não só num relatório que se perde. */
  const fonte = new URL('../src/core/sistemas/identidade.mjs', import.meta.url);
  const texto = readFileSync(fonte, 'utf8');
  assert.match(texto, /Tom Bloom/, 'quem escreveu o CAIN');
  assert.match(texto, /CHASM/, 'quem publica');
  assert.match(texto, /autoral/, 'a distinção entre o que é nosso e o que não é');
  assert.match(texto, /PDF do Mestre/, 'onde o texto do livro fica, que é fora do site');
  /* E Estrela de Absinto não é sistema nenhum: */
  assert.ok(!SISTEMAS['estrela-de-absinto']);
  assert.ok(!IDENTIDADES['estrela-de-absinto']);
});
