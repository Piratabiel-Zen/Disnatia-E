/**
 * O ALVO VEM DA ESCOLHA DA PESSOA
 *
 * "O usuário deve selecionar o alvo que quer acertar."
 *
 * Antes disto o evento da habilidade gravava `targetId:''` fixo. Sem alvo
 * não há direção, e sem direção não há golpe — só uma luz no meio da tela.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lembrarAlvo, esquecerAlvo, alvoDeAgora, alvoParaOEvento } from '../src/experience/alvoDoGolpe.mjs';

test('guarda só o necessário, e por valor', () => {
  /* Guardar o token inteiro seria segurar uma referência que o mapa troca
     embaixo de nós no próximo arrasto. */
  lembrarAlvo({ id: 't1', nome: 'Carniçal', tipo: 'enemy', x: 40, y: 60, foto: 'x', hp: 12 });
  const a = alvoDeAgora();
  assert.deepEqual(Object.keys(a).sort(), ['id', 'nome', 'tipo', 'x', 'y']);
  assert.equal(a.id, 't1');
  assert.equal(Object.isFrozen(a), true);
});

test('o token continua andando sem mexer no alvo guardado', () => {
  const token = { id: 't1', nome: 'Carniçal', x: 10, y: 10 };
  lembrarAlvo(token);
  token.x = 90; token.y = 90;
  assert.equal(alvoDeAgora().x, 10, 'o golpe sai de onde o alvo estava quando a habilidade foi usada');
});

test('sem seleção, o evento sai como sempre saiu', () => {
  /* Quem usa a habilidade sem ter escolhido alvo não pode quebrar, e o
     formato do documento não pode mudar para quem lê eventos antigos. */
  esquecerAlvo();
  assert.deepEqual(alvoParaOEvento(), { targetId: '', targetName: '', targetType: 'none' });
  for (const nada of [null, undefined, {}, { nome: 'sem id' }]) {
    lembrarAlvo(nada);
    assert.equal(alvoDeAgora(), null, `${JSON.stringify(nada)} não é alvo`);
  }
});

test('o evento ganha o alvo sem perder os campos que já tinha', () => {
  lembrarAlvo({ id: 't9', nome: 'Jansen', tipo: 'player', x: 25, y: 75 });
  const e = alvoParaOEvento();
  assert.equal(e.targetId, 't9');
  assert.equal(e.targetName, 'Jansen');
  assert.equal(e.targetType, 'player');
  assert.equal(e.targetX, 25);
  assert.equal(e.targetY, 75);
});

test('posição inválida vira null, não NaN', () => {
  /* NaN no documento contamina tudo que o lê, e um NaN que atravessa o
     banco só aparece na tela de outra pessoa. */
  lembrarAlvo({ id: 't1', x: 'perto', y: undefined });
  const e = alvoParaOEvento();
  assert.equal(e.targetX, null);
  assert.equal(e.targetY, null);
});

test('isto é memória de aba, não sincronização', () => {
  /* O pedido: "não invente uma nova camada de sincronização se o fluxo
     atual já resolve isso". Este módulo não pode encostar no banco. */
  const fonte = readFileSync(new URL('../src/experience/alvoDoGolpe.mjs', import.meta.url), 'utf8');
  for (const proibido of ['firebase', 'firestore', 'setDoc', 'onSnapshot', 'docIn', 'col(']) {
    assert.ok(!fonte.includes(proibido), `${proibido} apareceu: virou sincronização`);
  }
});

test('a ponte do evento usa o alvo escolhido', () => {
  const ponte = readFileSync(new URL('../src/experience/AbilityFeedbackBridge.jsx', import.meta.url), 'utf8');
  assert.match(ponte, /alvoParaOEvento\(\)/);
  assert.ok(!/targetId:''/.test(ponte), 'o alvo fixo e vazio não pode voltar');
});

test('o mapa avisa quando a seleção muda de lugar, não só de token', () => {
  /* Se o efeito só olha o id, arrastar o token selecionado deixa o alvo
     guardado numa posição velha, e o golpe sai torto. */
  const mapa = readFileSync(new URL('../src/features/mapa-batalha/BattleMapPage.jsx', import.meta.url), 'utf8');
  assert.match(mapa, /lembrarAlvo\(selectedToken \|\| null\)/);
  assert.match(mapa, /\[selectedToken\?\.id, selectedToken\?\.x, selectedToken\?\.y\]/);
});
