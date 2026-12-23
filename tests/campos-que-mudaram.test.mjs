import { test } from 'node:test';
import assert from 'node:assert/strict';
import { camposQueMudaram, juntarPatches } from '../src/features/sheets/camposQueMudaram.mjs';

test('manda só o que mudou', () => {
  const antes = { id: 'a', nome: 'Ignácio', hp: 10, pericia: 'Ocultismo' };
  const depois = { id: 'a', nome: 'Ignácio', hp: 7, pericia: 'Ocultismo' };
  assert.deepEqual(camposQueMudaram(antes, depois), { hp: 7 });
});

test('o caso que custava dado: HP do mapa não leva a perícia velha junto', () => {
  /* O Mestre muda o HP no mapa a partir de um retrato de antes do
     jogador ter corrigido a perícia. Gravando a ficha inteira, a
     correção some. Gravando só o campo, não. */
  const retratoVelho = { id: 'a', hp: 10, pericia: 'Ocultismo' };
  const oQueOMapaMandaria = { ...retratoVelho, hp: 3 };
  const patch = camposQueMudaram(retratoVelho, oQueOMapaMandaria);
  assert.deepEqual(patch, { hp: 3 });
  assert.ok(!('pericia' in patch), 'a perícia não pode viajar no patch do HP');
});

test('id nunca vai no patch', () => {
  /* É o nome do documento, não conteúdo. Mandá-lo é ruído, e numa
     renomeação seria mentira. */
  assert.deepEqual(camposQueMudaram({ id: 'a', x: 1 }, { id: 'b', x: 1 }), {});
});

test('campo apagado vira null, senão o merge o preserva para sempre', () => {
  /* Com {merge:true} o Firestore não remove o que não vem no patch.
     Sem este null, apagar um campo na ficha não teria efeito nenhum. */
  assert.deepEqual(camposQueMudaram({ id: 'a', nota: 'oi' }, { id: 'a' }), { nota: null });
});

test('objeto e lista aninhados são comparados por dentro', () => {
  const antes = { atributos: { forca: 3 }, talentos: ['a', 'b'] };
  assert.deepEqual(camposQueMudaram(antes, { atributos: { forca: 3 }, talentos: ['a', 'b'] }), {});
  assert.deepEqual(camposQueMudaram(antes, { atributos: { forca: 4 }, talentos: ['a', 'b'] }),
    { atributos: { forca: 4 } });
  assert.deepEqual(camposQueMudaram(antes, { atributos: { forca: 3 }, talentos: ['a'] }),
    { talentos: ['a'] });
});

test('ficha nova manda tudo menos o id', () => {
  assert.deepEqual(camposQueMudaram(undefined, { id: 'a', nome: 'X', hp: 5 }), { nome: 'X', hp: 5 });
});

test('nada mudou, nada vai', () => {
  const f = { id: 'a', nome: 'X', lista: [1, { z: 2 }] };
  assert.deepEqual(camposQueMudaram(f, { ...f, lista: [1, { z: 2 }] }), {});
});

test('zero, vazio e false são mudanças de verdade', () => {
  /* O erro clássico de diff: tratar valor falsy como ausente. HP 0 é
     justamente o valor que mais importa gravar. */
  assert.deepEqual(camposQueMudaram({ hp: 5, nome: 'X', vivo: true }, { hp: 0, nome: '', vivo: false }),
    { hp: 0, nome: '', vivo: false });
});

test('patches do debounce se acumulam em vez de se atropelar', () => {
  assert.deepEqual(juntarPatches({ hp: 3 }, { nome: 'X' }), { hp: 3, nome: 'X' });
  assert.deepEqual(juntarPatches({ hp: 3 }, { hp: 1 }), { hp: 1 });
  assert.deepEqual(juntarPatches(null, { hp: 1 }), { hp: 1 });
});
