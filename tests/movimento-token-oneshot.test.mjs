import test from 'node:test';
import assert from 'node:assert/strict';
import { posicaoAposSeta } from '../src/features/oneshot/movimentoDeToken.mjs';

test('move um passo do tamanho do token, com proporções separadas do mapa', () => {
  const start = { x: 50, y: 50 };
  const moved = posicaoAposSeta(start, 'ArrowRight', { mapWidth: 1000, mapHeight: 500, tokenSize: 100 });
  assert.equal(moved.x, 60);
  assert.equal(moved.y, 50);
  const down = posicaoAposSeta(start, 'ArrowDown', { mapWidth: 1000, mapHeight: 500, tokenSize: 100 });
  assert.equal(down.x, 50);
  assert.equal(down.y, 70);
});

test('mantém o centro do token dentro dos limites visíveis do mapa', () => {
  assert.deepEqual(
    posicaoAposSeta({ x: 99, y: 1 }, 'ArrowRight', { mapWidth: 1000, mapHeight: 1000, tokenSize: 100 }),
    { x: 95, y: 5 },
  );
});

import { direcaoDasTeclas, passoNoMapa, ehTeclaDeAndar } from '../src/features/oneshot/movimentoDeToken.mjs';

test('WASD e setas valem igual', () => {
  /* Num teclado pequeno, sem bloco numérico, a mão esquerda no WASD é
     mais confortável; quem já está com a mão no mouse usa as setas.
     Nenhuma das duas é "a certa". */
  assert.deepEqual(direcaoDasTeclas(['a']), direcaoDasTeclas(['ArrowLeft']));
  assert.deepEqual(direcaoDasTeclas(['W']), direcaoDasTeclas(['ArrowUp']));
  assert.ok(ehTeclaDeAndar('s') && ehTeclaDeAndar('ArrowDown'));
  assert.ok(!ehTeclaDeAndar('Enter'));
});

test('duas teclas juntas viram diagonal, não dois passos em L', () => {
  assert.deepEqual(direcaoDasTeclas(['ArrowUp', 'ArrowRight']), { dx: 1, dy: -1 });
  const p = passoNoMapa({ x: 50, y: 50 }, { dx: 1, dy: -1 },
    { mapWidth: 1000, mapHeight: 1000, tokenSize: 100 });
  /* Passo inteiro nos dois eixos andaria 1,41 vezes mais rápido na
     diagonal: o boneco correria mais de lado do que de frente. */
  assert.ok(Math.abs(p.x - 50) < 10 && Math.abs(p.x - 50) > 6, `passo oblíquo errado: ${p.x}`);
  assert.equal(Math.round((p.x - 50) * 100), Math.round((50 - p.y) * 100));
});

test('teclas opostas param, em vez de tremer', () => {
  assert.deepEqual(direcaoDasTeclas(['a', 'd']), { dx: 0, dy: 0 });
  assert.deepEqual(direcaoDasTeclas([]), { dx: 0, dy: 0 });
});
