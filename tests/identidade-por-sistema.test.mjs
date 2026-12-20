/**
 * OS SISTEMAS COM LUGAR RESERVADO
 *
 * Este arquivo já testou uma paleta por sistema e uma ordem de abas por
 * sistema. As duas eram duplicatas do que o projeto já fazia, e melhor:
 * a paleta vive em `src/core/temas.mjs`, por MESA; a ordem vive no campo
 * `navegacao` de cada sistema. O porquê está no cabeçalho de
 * `src/core/sistemas/identidade.mjs`.
 *
 * Para onde foram as garantias, porque garantia apagada é garantia
 * perdida e isso seria pior que a duplicata:
 *   escala de cinza  → tests/temas-em-escala-de-cinza.test.mjs
 *   ordem das abas   → tests/navegacao-por-sistema.test.mjs
 *
 * Aqui ficou o que não existia em lugar nenhum.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RESERVADOS, podeCadastrar } from '../src/core/sistemas/identidade.mjs';
import { SISTEMAS } from '../src/core/sistemas/index.mjs';

/* ═══════════════ OS SISTEMAS QUE AINDA NÃO ENTRARAM ═══════════════ */

test('os quatro sistemas pedidos têm lugar reservado, sem conteúdo', () => {
  const reservados = RESERVADOS.map(r => r.id);
  for (const id of ['tormenta20', 'dnd', 'ordem-paranormal', 'jjk']) {
    assert.ok(reservados.includes(id), `${id} não tem lugar reservado`);
  }
  for (const r of RESERVADOS) {
    assert.ok(!SISTEMAS[r.id], `${r.id} foi cadastrado sem licença verificada`);
    assert.ok(!r.navegacao, `${r.id} não pode trazer navegação sem licença`);
    assert.ok(!r.abas && !r.regras && !r.fichas,
      `${r.id} não pode trazer conteúdo sem licença`);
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
  const texto = readFileSync(
    new URL('../src/core/sistemas/identidade.mjs', import.meta.url), 'utf8');
  assert.match(texto, /Tom Bloom/, 'quem escreveu o CAIN');
  assert.match(texto, /CHASM/, 'quem publica');
  assert.match(texto, /autoral/, 'a distinção entre o que é nosso e o que não é');
  assert.match(texto, /PDF do Mestre/, 'onde o texto do livro fica, que é fora do site');
  /* E Estrela de Absinto não é sistema nenhum: é campanha rodando `cain`. */
  assert.ok(!SISTEMAS['estrela-de-absinto'],
    'Estrela de Absinto é campanha rodando `cain`, não um sistema');
});

test('a paleta e a ordem por sistema não voltaram', () => {
  /* Duas fontes decidindo a mesma coisa terminam com uma delas
     desatualizada — e a que ninguém lê nunca é corrigida. A paleta é por
     MESA, em core/temas.mjs; a ordem é o campo `navegacao` do sistema. */
  const texto = readFileSync(
    new URL('../src/core/sistemas/identidade.mjs', import.meta.url), 'utf8');
  const semComentarios = texto.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  for (const campo of ['fundo:', 'tinta:', 'realce:', 'letra:', 'canto:', 'regua:']) {
    assert.ok(!semComentarios.includes(campo),
      `voltou a paleta por sistema: "${campo}" em identidade.mjs`);
  }
  for (const nome of ['ORDEM_DAS_ABAS', 'abasOrdenadas', 'ordemDoSistema']) {
    assert.ok(!semComentarios.includes(nome),
      `voltou a ordem de abas por sistema: "${nome}" em identidade.mjs`);
  }
});
