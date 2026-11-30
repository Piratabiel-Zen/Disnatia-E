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
