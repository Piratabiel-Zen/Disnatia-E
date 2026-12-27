/**
 * A DATA DA ÚLTIMA SESSÃO
 *
 * A tela de Sessão Atual mostrava título, local e objetivo, todos escritos à
 * mão, e nenhuma data — enquanto `config/session` já gravava `updatedAt` e
 * `startedAt`. Quem volta depois de um mês procura exatamente isso.
 *
 * O teste que mais importa aqui é o da AUSÊNCIA: mesa nova, documento sem o
 * campo, carimbo em segundos, lixo no campo. Em nenhum desses casos pode
 * aparecer "Invalid Date", "1969" ou uma data inventada — a linha simplesmente
 * não existe.
 *
 * As datas são montadas com o construtor local de propósito: a regra fala em
 * DIA do calendário de quem está lendo, não em blocos de 24 horas, e o teste
 * tem de valer no fuso do Gabriel e no da máquina que roda isto.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { quandoAMesaParou } from '../src/adventure/quandoAMesaParou.mjs';

const emPonto = (ano, mes, dia, hora = 21) => new Date(ano, mes, dia, hora, 0, 0).getTime();
const AGORA = emPonto(2026, 11, 26, 22); // 26 de dezembro de 2026, 22h

test('a mesa que parou em novembro diz em novembro, e há quantos dias', () => {
  const linha = quandoAMesaParou({ updatedAt: emPonto(2026, 10, 14) }, AGORA);
  assert.equal(linha.texto, 'A mesa parou aqui em 14 de novembro, há 42 dias');
  assert.equal(linha.ativa, false);
  assert.match(linha.iso, /^2026-11-1[45]T/);
});

test('sem data, nenhuma linha — e nada de 1969 nem de Invalid Date', () => {
  const vazios = [
    undefined, null, {}, { title: 'Sua próxima aventura' },
    { updatedAt: 0 }, { updatedAt: null }, { updatedAt: '' }, { updatedAt: 'ontem' },
    { updatedAt: NaN }, { updatedAt: -1 },
    // O erro clássico: carimbo em segundos em vez de milissegundos.
    { updatedAt: 1763000000 },
  ];
  for (const session of vazios) {
    assert.equal(quandoAMesaParou(session, AGORA), null, JSON.stringify(session));
  }
});

test('hoje e ontem são ditos com palavra, não com número', () => {
  // Mesma data, hora diferente: continua sendo hoje.
  assert.equal(quandoAMesaParou({ updatedAt: emPonto(2026, 11, 26, 3) }, AGORA).texto,
    'A mesa parou aqui hoje');
  // 23 horas antes, mas no dia anterior do calendário: é ontem.
  assert.equal(quandoAMesaParou({ updatedAt: emPonto(2026, 11, 25, 23) }, AGORA).texto,
    'A mesa parou aqui ontem');
  assert.equal(quandoAMesaParou({ updatedAt: emPonto(2026, 11, 24) }, AGORA).texto,
    'A mesa parou aqui em 24 de dezembro, há 2 dias');
});

test('de outro ano, o ano aparece; do ano corrente, não', () => {
  assert.match(quandoAMesaParou({ updatedAt: emPonto(2025, 7, 9) }, AGORA).texto,
    /em 9 de agosto de 2025, há 1 ano/);
  assert.ok(!quandoAMesaParou({ updatedAt: emPonto(2026, 1, 9) }, AGORA).texto.includes('de 2026'));
});

test('ausência vira meses depois de dois, e anos depois de doze', () => {
  assert.match(quandoAMesaParou({ updatedAt: emPonto(2026, 9, 1) }, AGORA).texto, /há 3 meses/);
  assert.match(quandoAMesaParou({ updatedAt: emPonto(2024, 11, 20) }, AGORA).texto, /há 2 anos/);
});

test('sessão aberta conta desde quando, não quando parou', () => {
  const aberta = { active: true, startedAt: emPonto(2026, 11, 26, 20), updatedAt: AGORA };
  assert.equal(quandoAMesaParou(aberta, AGORA).texto, 'Esta sessão está aberta desde hoje');

  const arrastada = { active: true, startedAt: emPonto(2026, 11, 20), updatedAt: AGORA };
  assert.equal(quandoAMesaParou(arrastada, AGORA).texto,
    'Esta sessão está aberta desde 20 de dezembro, há 6 dias');
});

test('quando só um dos dois carimbos existe, usa o que existe', () => {
  assert.match(quandoAMesaParou({ startedAt: emPonto(2026, 10, 14) }, AGORA).texto, /14 de novembro/);
  assert.match(quandoAMesaParou({ active: true, updatedAt: emPonto(2026, 10, 14) }, AGORA).texto, /14 de novembro/);
});

test('relógio adiantado mostra a data e cala sobre a distância', () => {
  // Carimbo no futuro acontece por relógio errado de aparelho. "há −3 dias"
  // seria pior que não dizer nada.
  const linha = quandoAMesaParou({ updatedAt: emPonto(2026, 11, 29) }, AGORA);
  assert.equal(linha.texto, 'A mesa parou aqui em 29 de dezembro');
  assert.equal(linha.distancia, '');
  assert.ok(!/NaN|Invalid|-/.test(linha.texto));
});
