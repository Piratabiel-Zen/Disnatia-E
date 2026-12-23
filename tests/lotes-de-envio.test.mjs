import { readFileSync } from 'node:fs';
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
  /* Quantos pedaços o teto produz é consequência do tamanho do pedaço,
     não uma constante do projeto. Cravar 50 aqui fazia o teste reprovar
     uma refatoração correta: baixar o pedaço para 400.000 dá 60 viagens,
     continua abaixo do limite de requisição, e mesmo assim reprovava.
     O que importa é que caiba em poucas viagens, não que sejam 50. */
  assert.ok(CHUNKS_NO_TETO > 1 && CHUNKS_NO_TETO < 200,
    `${CHUNKS_NO_TETO} pedaços no teto: fora da faixa que este teste sabe avaliar`);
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

test('todo chamador de deleteBattleMapChunks passa a assinatura certa', () => {
  /*
    ESTE TESTE NASCEU DE UM DEFEITO QUE EU MESMO CRIEI.

    A função tinha um parâmetro `mapId` órfão, nunca usado no corpo.
    Removi — e dois dos três chamadores continuaram passando três
    argumentos, mandando o id do mapa onde o uploadId deveria estar.
    Apagaria os pedaços errados, ou nenhum.

    A suíte inteira passou: nada cobria a chamada. É o buraco clássico
    de mudança de assinatura num arquivo de 4 mil linhas, onde o olho
    acha o primeiro chamador e para.
  */
  const fonte = readFileSync(
    new URL('../src/features/mapa-batalha/BattleMapPage.jsx', import.meta.url), 'utf8');

  const assinatura = fonte.match(/const deleteBattleMapChunks = async \(([^)]*)\)/);
  assert.ok(assinatura, 'cadê a função');
  const quantosParametros = assinatura[1].split(',').filter(p => p.trim()).length;

  const chamadas = [...fonte.matchAll(/deleteBattleMapChunks\(([^;]*?)\)(?:\.catch|;|\s)/g)]
    .map(m => m[1])
    .filter(a => !a.includes('= async'));

  assert.ok(chamadas.length >= 3, `só achei ${chamadas.length} chamadas`);
  for (const args of chamadas) {
    /* Conta vírgulas no nível de cima: String(a, b) não é duas. */
    let nivel = 0, virgulas = 0;
    for (const c of args) {
      if (c === '(') nivel++;
      else if (c === ')') nivel--;
      else if (c === ',' && nivel === 0) virgulas++;
    }
    assert.equal(virgulas + 1, quantosParametros,
      `chamada com ${virgulas + 1} argumentos para ${quantosParametros} parâmetros: "${args.trim()}"`);
  }
});
