import { test } from 'node:test';
import assert from 'node:assert/strict';
import { patchAoInscrever, patchAoRemover, formularioVazio } from '../src/features/livro/habilidadesDeArtefato.mjs';

const EXISTENTE = {
  'oculos-de-cera': [{ id: 1, nome: 'Sopro' }],
  'notacao-cientifica-do-leite': [{ id: 2, nome: 'Gênese' }],
};

test('antes do primeiro retrato, não se grava nada', () => {
  /* O estado nasce {} e só é preenchido quando o snapshot chega. Gravar
     nessa janela mandava um documento quase vazio e apagava os poderes de
     todos os artefatos. */
  assert.equal(patchAoInscrever({}, 'oculos-de-cera', { nome: 'Novo' }, false), null);
  assert.equal(patchAoRemover({}, 'oculos-de-cera', 1, false), null);
});

test('o patch leva só a chave do artefato tocado', () => {
  /* É o conserto que importa: com {merge:true}, a chave do outro artefato
     não viaja, então a aba que salva depois não desfaz a inscrição feita
     na outra. */
  const patch = patchAoInscrever(EXISTENTE, 'oculos-de-cera', { nome: 'Novo' }, true);
  assert.deepEqual(Object.keys(patch), ['oculos-de-cera']);
  assert.ok(!('notacao-cientifica-do-leite' in patch),
    'o artefato que ninguém tocou não pode ir na escrita');
});

test('o caso das duas abas do Mestre', () => {
  /* Aba A inscreve em um artefato; aba B, com um retrato de antes, inscreve
     em outro. Antes, a segunda escrita mandava o documento inteiro do
     retrato velho e a primeira inscrição sumia. Como cada patch tem uma
     chave só, as duas sobrevivem ao merge. */
  const retrato = { a: [{ id: 1 }], b: [{ id: 2 }] };
  const daAbaA = patchAoInscrever(retrato, 'a', { nome: 'Poder A' }, true);
  const daAbaB = patchAoInscrever(retrato, 'b', { nome: 'Poder B' }, true);
  const depoisDoMerge = { ...retrato, ...daAbaA, ...daAbaB };
  assert.equal(depoisDoMerge.a.length, 2);
  assert.equal(depoisDoMerge.b.length, 2);
  assert.equal(depoisDoMerge.a.at(-1).nome, 'Poder A');
  assert.equal(depoisDoMerge.b.at(-1).nome, 'Poder B');
});

test('o poder novo entra no fim e os antigos continuam inteiros', () => {
  const patch = patchAoInscrever(EXISTENTE, 'oculos-de-cera', { nome: 'Novo', dano: '3d6' }, true);
  const lista = patch['oculos-de-cera'];
  assert.equal(lista.length, 2);
  assert.deepEqual(lista[0], { id: 1, nome: 'Sopro' });
  assert.equal(lista[1].nome, 'Novo');
  assert.equal(lista[1].dano, '3d6');
  assert.ok(lista[1].id, 'poder sem id não teria como ser removido depois');
});

test('artefato que ainda não tem poder nenhum aceita o primeiro', () => {
  const patch = patchAoInscrever(EXISTENTE, 'espada', { nome: 'Corte' }, true);
  assert.equal(patch.espada.length, 1);
});

test('formulário sem nome não vira escrita', () => {
  assert.equal(patchAoInscrever(EXISTENTE, 'oculos-de-cera', undefined, true), null);
  assert.equal(patchAoInscrever(EXISTENTE, 'oculos-de-cera', { nome: '' }, true), null);
  assert.equal(patchAoInscrever(EXISTENTE, 'oculos-de-cera', { nome: '   ' }, true), null);
});

test('remover tira só o poder apontado', () => {
  const habs = { arco: [{ id: 1, nome: 'A' }, { id: 2, nome: 'B' }, { id: 3, nome: 'C' }] };
  const patch = patchAoRemover(habs, 'arco', 2, true);
  assert.deepEqual(patch.arco.map(h => h.id), [1, 3]);
  assert.deepEqual(Object.keys(patch), ['arco']);
});

test('remover o que não está lá não gera escrita', () => {
  /* Clique duplo no "Remover" gravaria duas vezes a mesma lista. */
  assert.equal(patchAoRemover({ arco: [{ id: 1 }] }, 'arco', 99, true), null);
  assert.equal(patchAoRemover({}, 'arco', 1, true), null);
});

test('dado estranho no banco não vira lista quebrada', () => {
  /* Se a chave vier como texto ou nulo, a inscrição recomeça a lista em vez
     de estourar com `.length` de não-lista. */
  assert.deepEqual(patchAoInscrever({ arco: 'lixo' }, 'arco', { nome: 'X' }, true).arco.length, 1);
  assert.equal(patchAoRemover({ arco: null }, 'arco', 1, true), null);
});

test('sem id de artefato, nenhuma escrita', () => {
  assert.equal(patchAoInscrever(EXISTENTE, '', { nome: 'X' }, true), null);
  assert.equal(patchAoRemover(EXISTENTE, '', 1, true), null);
});

test('o formulário volta limpo com todos os campos', () => {
  assert.deepEqual(formularioVazio(), { nome: '', descricao: '', custo: '', dano: '', cooldown: '' });
  const a = formularioVazio(); a.nome = 'sujo';
  assert.equal(formularioVazio().nome, '', 'o formulário vazio não pode ser compartilhado');
});
