import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  lotesDeChunks, viagensAoBanco, pesoDoLote,
  TAMANHO_DO_CHUNK, CHUNKS_POR_LOTE, LIMITE_DE_REQUISICAO,
} from '../src/features/mapa-batalha/lotesDeEnvio.mjs';

/* O envio do mapa no tamanho máximo aceito: 24.000.000 caracteres de Data
   URL em pedaços de 480.000. */
const CHUNKS_NO_TETO = Math.ceil(24000000 / TAMANHO_DO_CHUNK);

test('o mapa no teto cabe em poucas viagens, não em cinquenta', () => {
  /* Era um setDoc por pedaço, em série: 50 esperas encadeadas com a mesa
     olhando para a tela. */
  assert.equal(CHUNKS_NO_TETO, 50);
  assert.ok(viagensAoBanco(CHUNKS_NO_TETO) <= 10,
    `${viagensAoBanco(CHUNKS_NO_TETO)} viagens ainda é perto demais de 50`);
});

test('um lote inteiro cabe numa requisição do Firestore', () => {
  /* É a razão de o lote ser pequeno em vez de um writeBatch só com tudo.
     Se alguém aumentar CHUNKS_POR_LOTE, este teste reprova antes de o
     commit voltar com erro na mão do Gabriel. */
  assert.ok(pesoDoLote() < LIMITE_DE_REQUISICAO,
    `lote de ${pesoDoLote()} bytes passa do teto de ${LIMITE_DE_REQUISICAO}`);
});

test('o lote único com o mapa inteiro é exatamente o que não cabe', () => {
  /* Prova que o teste acima tem o que pegar: o caminho recusado estoura. */
  assert.ok(pesoDoLote(CHUNKS_NO_TETO) > LIMITE_DE_REQUISICAO);
});

test('nenhum pedaço fica de fora e nenhum vai duas vezes', () => {
  for (const total of [0, 1, 5, 6, 7, 12, 49, 50]) {
    const enviados = [];
    for (const lote of lotesDeChunks(total)) {
      for (let i = lote.inicio; i < lote.fim; i++) enviados.push(i);
    }
    assert.deepEqual(enviados, Array.from({ length: total }, (_, i) => i),
      `cobertura errada para ${total} pedaços`);
  }
});

test('nenhum lote passa do tamanho combinado', () => {
  for (const lote of lotesDeChunks(50)) {
    assert.ok(lote.fim - lote.inicio <= CHUNKS_POR_LOTE);
    assert.ok(lote.fim > lote.inicio, 'lote vazio geraria commit à toa');
  }
});

test('sem pedaço nenhum, nenhum commit', () => {
  /* Um commit vazio seria uma ida ao banco por nada. */
  assert.deepEqual(lotesDeChunks(0), []);
  assert.deepEqual(lotesDeChunks(-3), []);
});

test('o progresso vai de 0 a menos de 100 e nunca anda para trás', () => {
  const lotes = lotesDeChunks(50);
  assert.equal(lotes[0].progresso, 0);
  for (let i = 1; i < lotes.length; i++) {
    assert.ok(lotes[i].progresso > lotes[i - 1].progresso);
    assert.ok(lotes[i].progresso < 100, 'o último lote ainda não terminou');
  }
});
