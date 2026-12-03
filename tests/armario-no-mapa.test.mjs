import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VISTA, registroDaFicha, vistaDoToken, segundosFechando } from '../src/features/oneshot/armarioNoMapa.mjs';
import { entrandoNoArmario, portasAbrem, saiuDoArmario } from '../src/features/oneshot/vigiaDoEsconderijo.mjs';

const AGORA = 1_700_000_000_000;
const entrando = (quem = 'ana') => entrandoNoArmario({ quem, nome: 'Ana', chance: 0.6, agora: AGORA });
const token = (extra = {}) => ({ id: 't1', sheetId: 'ana', ...extra });

test('sem esconderijo e sem campo, o token é um token', () => {
  assert.equal(vistaDoToken({ token: token(), registro: null }), VISTA.NORMAL);
  assert.equal(registroDaFicha([], 'ana'), null);
  assert.equal(registroDaFicha([entrando()], ''), null, 'ficha sem id casou com alguém');
});

test('o registro esconde mesmo quando o campo do token não foi gravado', () => {
  /* Era a falha silenciosa da mesa: quem apertava "Esconder" sem token
     ligado via a tela do armário abrir e continuava plantado no mapa
     para todo mundo. O que manda é o ATO de se esconder. */
  assert.equal(vistaDoToken({ token: token({ hidden: false }), registro: entrando() }), VISTA.FECHANDO);
  const guardado = portasAbrem(entrando(), { passou: true }, AGORA + 3400);
  assert.equal(vistaDoToken({ token: token({ hidden: false }), registro: guardado }), VISTA.SUMIDO);
});

test('o campo do token sozinho também esconde', () => {
  // É assim que o Mestre tira um token qualquer da vista.
  assert.equal(vistaDoToken({ token: token({ hidden: true }), registro: null }), VISTA.SUMIDO);
});

test('na tela de quem se escondeu, o boneco continua lá', () => {
  for (const r of [entrando(), portasAbrem(entrando(), { passou: true }, AGORA + 3400)]) {
    assert.equal(vistaDoToken({ token: token({ hidden: true }), registro: r, ehMinhaFicha: true }), VISTA.NORMAL);
  }
});

test('pega ou saiu, o boneco volta', () => {
  const pega = portasAbrem(entrando(), { passou: false }, AGORA + 3400);
  assert.equal(vistaDoToken({ token: token(), registro: pega }), VISTA.NORMAL);
  const saiu = saiuDoArmario(portasAbrem(entrando(), { passou: true }, AGORA + 3400));
  assert.equal(vistaDoToken({ token: token(), registro: saiu }), VISTA.NORMAL);
});

test('registro estranho não prende ninguém fora da tela', () => {
  /* O pior erro possível aqui é o boneco de alguém sumir e não voltar.
     Na dúvida, o token aparece. */
  for (const registro of [{ quem: 'ana' }, { quem: 'ana', estado: 'seila' }]) {
    assert.equal(vistaDoToken({ token: token(), registro }), VISTA.NORMAL);
  }
});

test('quem chega no meio vê a porta no ponto em que ela está', () => {
  assert.equal(segundosFechando(entrando(), AGORA + 2000), 2);
  assert.equal(segundosFechando(null), 0);
  assert.equal(segundosFechando({ em: 'nada' }), 0);
});

test('o mapa não decide sozinho quem é dono da ficha', () => {
  const fonte = readFileSync(new URL('../src/features/oneshot/armarioNoMapa.mjs', import.meta.url), 'utf8');
  for (const proibido of ['uid', 'auth', 'currentUser', 'masterMode']) {
    assert.ok(!new RegExp(`\\b${proibido}\\b`).test(fonte),
      `armarioNoMapa passou a decidir permissão por conta própria (${proibido})`);
  }
});
