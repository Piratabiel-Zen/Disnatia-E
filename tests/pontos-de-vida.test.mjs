import test from 'node:test';
import assert from 'node:assert/strict';
import { quadradosDeVida, cabeEmQuadrados, MAXIMO_DE_QUADRADOS } from '../src/features/oneshot/pontosDeVida.mjs';

const conta = (lista, tipo) => lista.filter(q => q === tipo).length;

test('a fileira mostra o que sobrou e o que falta', () => {
  /* Sem os vazios, quem está com 3 de 15 desenha igual a quem está com
     3 de 4 — e aí o quadradinho não diz nada que o número já não dissesse
     melhor. */
  const r = quadradosDeVida({ vida: 3, maximo: 15 });
  assert.equal(r.length, 15);
  assert.equal(conta(r, 'cheio'), 3);
  assert.equal(conta(r, 'vazio'), 12);
});

test('vida cheia e vida zerada', () => {
  assert.equal(conta(quadradosDeVida({ vida: 15, maximo: 15 }), 'cheio'), 15);
  assert.equal(conta(quadradosDeVida({ vida: 0, maximo: 15 }), 'cheio'), 0);
  assert.equal(quadradosDeVida({ vida: 0, maximo: 15 }).length, 15);
});

test('o bônus fica no fim, porque é o primeiro a sumir', () => {
  const r = quadradosDeVida({ vida: 12, maximo: 12, bonus: 3 });
  assert.equal(conta(r, 'bonus'), 3);
  assert.equal(conta(r, 'cheio'), 9);
  assert.deepEqual(r.slice(-3), ['bonus', 'bonus', 'bonus']);
  // Gastou o temporário: os três últimos esvaziam antes dos outros.
  const gasto = quadradosDeVida({ vida: 10, maximo: 12, bonus: 3 });
  assert.equal(conta(gasto, 'bonus'), 1);
  assert.equal(conta(gasto, 'cheio'), 9);
});

test('número fora da conta não desenha fileira torta', () => {
  for (const caso of [{ vida: 99, maximo: 10 }, { vida: -4, maximo: 10 }]) {
    const r = quadradosDeVida(caso);
    assert.equal(r.length, 10);
    assert.ok(conta(r, 'cheio') >= 0 && conta(r, 'cheio') <= 10);
  }
  assert.deepEqual(quadradosDeVida({ vida: 3, maximo: 0 }), []);
  assert.deepEqual(quadradosDeVida({}), []);
});

test('muita vida volta a ser barra, e isso é de propósito', () => {
  /* Trinta quadradinhos num token de quarenta pixels viram uma linha
     cinza: a mesma mancha para 30 e para 24. */
  assert.deepEqual(quadradosDeVida({ vida: 20, maximo: MAXIMO_DE_QUADRADOS + 1 }), []);
  assert.equal(cabeEmQuadrados(MAXIMO_DE_QUADRADOS), true);
  assert.equal(cabeEmQuadrados(MAXIMO_DE_QUADRADOS + 1), false);
  assert.equal(cabeEmQuadrados(0), false);
});
