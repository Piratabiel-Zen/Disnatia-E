import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AMBIENTES, TOQUES, ehAmbiente, ehToque, ambientePara, toquePara,
  volumeDoAmbiente, coracao, COMECO_DO_CORACAO,
} from '../src/features/oneshot/som.mjs';

test('ambiente e toque desconhecidos não entram na mesa', () => {
  assert.equal(ambientePara('coisa-que-nao-existe').ambiente, 'silencio');
  assert.equal(toquePara('xablau').toque, '');
  assert.ok(ehAmbiente('chuva') && !ehAmbiente('chuvaX'));
  assert.ok(ehToque('porta') && !ehToque('portao'));
  assert.ok(AMBIENTES.length >= 3 && TOQUES.length >= 4);
});

test('o carimbo é o que faz o segundo passo tocar', () => {
  /* Dois passos seguidos escrevem o mesmo `toque`. Sem o carimbo, a tela
     da mesa veria "nada mudou" e o segundo não sairia — justamente
     quando o Mestre está marcando um ritmo. */
  const a = toquePara('passo');
  const b = toquePara('passo');
  assert.equal(a.toque, b.toque);
  assert.ok(Number.isFinite(a.tocadoEm) && Number.isFinite(b.tocadoEm));
});

test('o ambiente sobe pouco no começo e muito no fim', () => {
  const inicio = volumeDoAmbiente(0);
  const meio = volumeDoAmbiente(0.5);
  const fim = volumeDoAmbiente(1);
  assert.ok(inicio < meio && meio < fim);
  // Curva ao quadrado: a primeira metade sobe menos que a segunda.
  assert.ok((meio - inicio) < (fim - meio), 'a subida virou linha reta');
  // E nunca abafa quem está narrando: é fundo, não trilha.
  assert.ok(fim <= 0.62, `volume alto demais: ${fim}`);
});

test('o coração só entra no aperto de verdade', () => {
  /* Batendo a caçada inteira ele vira ruído de fundo e a pessoa para de
     escutar — e aí, na hora de assustar, não assusta. */
  assert.equal(coracao(0).batendo, false);
  assert.equal(coracao(COMECO_DO_CORACAO - 0.01).batendo, false);
  const aperto = coracao(1);
  assert.equal(aperto.batendo, true);
  assert.ok(aperto.porMinuto > coracao(COMECO_DO_CORACAO + 0.01).porMinuto,
    'o coração não acelera com a tensão');
  assert.ok(aperto.porMinuto <= 130, 'passou de coração para britadeira');
});

test('valor estranho não vira som estranho', () => {
  for (const v of [NaN, undefined, null, -3, 9]) {
    const vol = volumeDoAmbiente(v);
    assert.ok(vol >= 0 && vol <= 0.62, `volume fora da faixa: ${vol}`);
    const c = coracao(v);
    assert.ok(c.volume >= 0 && c.volume <= 0.4);
  }
});
