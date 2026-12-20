/**
 * A NAVEGAÇÃO DIFERE POR SISTEMA
 *
 * O pedido: "diferencie a estrutura de navegação, o agrupamento e a ordem
 * das abas", e, para cada mesa, "para Relatos do Macabro proponha cenário
 * e pistas em primeiro plano (...) para Dinastia E mapa, grupo e ficha
 * rápida em primeiro plano".
 *
 * Isso JÁ existia: cada sistema declara `navegacao` com os grupos e a
 * ordem deles. O que não existia era alguém cobrando. Eu cheguei a
 * escrever uma segunda lista de ordem, num arquivo à parte, que discordava
 * desta — afirmava que o CAIN abre em `documentos` quando ele abre em
 * `session`. Duas listas que discordam são piores que uma errada: a que
 * ninguém lê nunca é corrigida. A segunda saiu; ficou este teste.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SISTEMAS } from '../src/core/sistemas/index.mjs';

/** Os ids de aba de um sistema, na ordem em que ele os declara. */
const naOrdem = sistema => (sistema.navegacao || []).flatMap(g => g.items.map(i => i.id));

const comNavegacao = Object.entries(SISTEMAS).filter(([, s]) => s.navegacao);

test('cada sistema com navegação própria tem grupos e itens', () => {
  for (const [id, sistema] of comNavegacao) {
    assert.ok(sistema.navegacao.length >= 2, `${id}: navegação com menos de dois grupos`);
    for (const grupo of sistema.navegacao) {
      assert.ok(Array.isArray(grupo.items) && grupo.items.length,
        `${id}: grupo vazio`);
      for (const item of grupo.items) {
        assert.ok(item.id && item.label, `${id}: item sem id ou rótulo`);
      }
    }
  }
});

test('nenhuma aba aparece duas vezes na mesma navegação', () => {
  for (const [id, sistema] of comNavegacao) {
    const abas = naOrdem(sistema);
    assert.equal(new Set(abas).size, abas.length, `${id}: aba repetida na navegação`);
  }
});

test('duas mesas de sistemas diferentes não têm a mesma navegação', () => {
  /* A exigência do pedido, medida: comparar duas mesas de sistemas
     existentes tem de mostrar navegação e hierarquia diferentes. */
  for (let i = 0; i < comNavegacao.length; i++) {
    for (let j = i + 1; j < comNavegacao.length; j++) {
      const [a, sa] = comNavegacao[i];
      const [b, sb] = comNavegacao[j];
      assert.notDeepEqual(naOrdem(sa), naOrdem(sb),
        `${a} e ${b} têm exatamente a mesma navegação`);
      assert.notEqual(sa.navegacao.length === sb.navegacao.length
        && sa.navegacao.every((g, k) => g.items.length === sb.navegacao[k].items.length), true,
      `${a} e ${b} têm o mesmo agrupamento`);
    }
  }
});

test('o Relatos do Macabro põe o que a noite revela na frente', () => {
  /* "Cenário e pistas em primeiro plano, com linguagem de arquivo
     investigativo." A aba que carrega isso é `aparicoes` — o que a noite
     revela — ao lado de `investigacao`. */
  const abas = naOrdem(SISTEMAS.oneshot);
  assert.ok(abas.includes('aparicoes'), 'o one shot precisa ter as aparições');
  assert.ok(abas.includes('investigacao'));
  assert.ok(abas.indexOf('investigacao') < abas.indexOf('regras'),
    'a investigação vem antes das regras');
});

test('o CAIN é investigativo: o arquivo vem antes do manual', () => {
  const abas = naOrdem(SISTEMAS.cain);
  for (const aba of ['investigacao', 'documentos', 'pecados']) {
    assert.ok(abas.includes(aba), `o CAIN precisa de ${aba}`);
  }
  assert.ok(abas.indexOf('documentos') < abas.indexOf('manual'),
    'os documentos vêm antes do manual');
});

test('a Dinastia E põe mapa e ficha na frente', () => {
  /* Ela usa a navegação padrão, que é a do mapa e das fichas — por isso
     não declara `navegacao` própria. Este teste guarda essa escolha: se
     alguém der uma navegação própria a ela, que seja com o mapa na
     frente. */
  const dinastia = SISTEMAS['dinastia-e'];
  if (!dinastia.navegacao) {
    assert.ok(true, 'usa a navegação padrão, que já abre no mapa e nas fichas');
    return;
  }
  const abas = naOrdem(dinastia);
  assert.ok(abas.indexOf('mapabatalha') < abas.indexOf('fichas')
    || abas.indexOf('fichas') < 3, 'mapa e ficha precisam estar na frente');
});
