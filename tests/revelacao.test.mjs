/**
 * ANTES DE REVELAR, DIGA A QUEM
 *
 * "Mostre quem vai receber uma revelação privada antes de confirmar."
 * Revelar para a pessoa errada não dá para desfazer: ela já viu.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  perguntaDaRevelacao, plateiaEmNomes, listaEmPortugues, estaAbrindo, quemEntra,
} from '../src/features/oneshot/revelacao.mjs';
import { alternarPessoa, comAlcance } from '../src/features/oneshot/aparicoes.mjs';

const carta = (parcial = {}) => ({ id: 'c', tipo: 'item', titulo: 'a carta do avô', ...parcial });
const nomes = { haru: 'Haru', sakai: 'Sakai', lee: 'Lee' };
const paraAlguns = (base, quem) => quem.reduce((a, q) => alternarPessoa(a, q), base);

test('a pergunta diz os nomes, e os diz antes do fim da frase', () => {
  /* "Mostrar a carta para o Haru?" se lê inteiro. "Confirmar revelação da
     carta para os destinatários selecionados?" não se lê — se pula. */
  const p = perguntaDaRevelacao(paraAlguns(carta(), ['haru']), { nomePorChave: nomes });
  assert.equal(p.pergunta, 'Mostrar a carta do avô para Haru?');
  assert.equal(p.aviso, 'Só essa pessoa vê.');
});

test('com duas ou mais pessoas, a frase lista todas com "e"', () => {
  const p = perguntaDaRevelacao(paraAlguns(carta(), ['haru', 'lee']), { nomePorChave: nomes });
  assert.equal(p.pergunta, 'Mostrar a carta do avô para Haru e Lee?');
  assert.equal(p.aviso, 'Só essas 2 pessoas veem.');
  const tres = perguntaDaRevelacao(paraAlguns(carta(), ['haru', 'lee', 'sakai']), { nomePorChave: nomes });
  assert.equal(tres.pergunta, 'Mostrar a carta do avô para Haru, Lee e Sakai?');
});

test('a mesa inteira tem a sua própria frase, e um aviso mais duro', () => {
  const p = perguntaDaRevelacao(comAlcance(carta(), 'mesa'), { nomePorChave: nomes });
  assert.equal(p.pergunta, 'Mostrar a carta do avô para a mesa inteira?');
  assert.match(p.aviso, /não dá para desfazer/);
});

test('guardar não pede confirmação', () => {
  /* Metade do desenho. Pedir confirmação para o movimento seguro ensina o
     mestre a clicar em "sim" sem ler — e aí, quando vier a pergunta que
     importa, ele clica em "sim" sem ler. */
  assert.equal(perguntaDaRevelacao(comAlcance(carta(), 'ninguem'), { nomePorChave: nomes }), null);
  assert.equal(perguntaDaRevelacao(null), null);
});

test('alcance "alguns" sem ninguém dentro não é pergunta', () => {
  const vazio = comAlcance(carta(), 'alguns');
  assert.equal(perguntaDaRevelacao(vazio, { nomePorChave: nomes }), null);
});

test('chave sem nome cadastrado não vira uma frase quebrada', () => {
  const p = perguntaDaRevelacao(paraAlguns(carta(), ['fantasma']), { nomePorChave: nomes });
  assert.equal(p.pergunta, 'Mostrar a carta do avô para alguém sem nome?');
});

test('item sem título usa o termo genérico em vez de ficar sem sujeito', () => {
  const p = perguntaDaRevelacao(paraAlguns(carta({ titulo: '' }), ['haru']),
    { nomePorChave: nomes, oQue: 'este item' });
  assert.equal(p.pergunta, 'Mostrar este item para Haru?');
});

test('os nomes saem ordenados, para a frase não mudar de ordem sozinha', () => {
  const a = plateiaEmNomes(paraAlguns(carta(), ['sakai', 'haru']), nomes);
  const b = plateiaEmNomes(paraAlguns(carta(), ['haru', 'sakai']), nomes);
  assert.deepEqual(a, b);
  assert.deepEqual(a, ['Haru', 'Sakai']);
});

/* ═══════════════ SÓ O QUE ABRE PEDE CONFIRMAÇÃO ═══════════════ */

test('abrir pede confirmação; recolher, não', () => {
  const guardado = comAlcance(carta(), 'ninguem');
  const doHaru = paraAlguns(carta(), ['haru']);
  const daMesa = comAlcance(carta(), 'mesa');

  assert.equal(estaAbrindo(guardado, doHaru), true, 'de ninguém para alguém abre');
  assert.equal(estaAbrindo(doHaru, daMesa), true, 'de alguém para a mesa abre');
  assert.equal(estaAbrindo(guardado, daMesa), true);

  assert.equal(estaAbrindo(daMesa, doHaru), false, 'da mesa para alguém recolhe');
  assert.equal(estaAbrindo(doHaru, guardado), false, 'de alguém para ninguém recolhe');
  assert.equal(estaAbrindo(daMesa, daMesa), false, 'nada mudou');
});

test('acrescentar uma pessoa abre; tirar uma, não', () => {
  const soHaru = paraAlguns(carta(), ['haru']);
  const haruELee = paraAlguns(carta(), ['haru', 'lee']);
  assert.equal(estaAbrindo(soHaru, haruELee), true);
  assert.equal(estaAbrindo(haruELee, soHaru), false);
});

test('trocar uma pessoa por outra abre, porque alguém novo entrou', () => {
  /* Mesmo alcance e mesma quantidade — e ainda assim alguém que não via
     passou a ver. */
  const soHaru = paraAlguns(carta(), ['haru']);
  const soLee = paraAlguns(carta(), ['lee']);
  assert.equal(estaAbrindo(soHaru, soLee), true);
});

test('a pergunta fala de quem ENTRA, não da plateia inteira', () => {
  /* Quando o mestre acrescenta o Lee a uma revelação que o Haru já via,
     dizer "para o Haru e o Lee" faria parecer que o Haru está recebendo
     agora — e numa mesa ao vivo isso é o mestre narrando a cena errada. */
  const soHaru = paraAlguns(carta(), ['haru']);
  const haruELee = alternarPessoa(soHaru, 'lee');
  assert.deepEqual(quemEntra(soHaru, haruELee), ['lee']);
  assert.deepEqual(quemEntra(haruELee, soHaru), [], 'tirar não faz ninguém entrar');
});

/* ═══════════════ A LISTA EM PORTUGUÊS ═══════════════ */

test('a lista em português monta e limpa', () => {
  assert.equal(listaEmPortugues(['Haru']), 'Haru');
  assert.equal(listaEmPortugues(['Haru', 'Lee']), 'Haru e Lee');
  assert.equal(listaEmPortugues(['Haru', 'Lee', 'Sakai']), 'Haru, Lee e Sakai');
  assert.equal(listaEmPortugues([]), '');
  assert.equal(listaEmPortugues(['', '  ', 'Haru']), 'Haru');
});
