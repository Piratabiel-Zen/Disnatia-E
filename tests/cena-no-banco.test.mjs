/**
 * O QUE AS REGRAS DO BANCO PRECISAM DIZER SOBRE AS CENAS
 *
 * Estes testes leem o `firestore.rules` e conferem o texto. Não emulam o
 * Firestore — a prova de que a regra funciona de verdade é a checagem de
 * navegador, com dois clientes brigando pelo mesmo item. O que se prova
 * aqui é mais estreito e mesmo assim vale: que a regra não saiu do
 * arquivo numa refatoração e que ela ainda exige o que precisa exigir.
 *
 * Este arquivo existe porque este projeto já perdeu uma proteção assim.
 * A regra estreita das aparições foi escrita ao lado da regra geral, que
 * já liberava tudo para qualquer membro — e como as regras do Firestore
 * se somam, a restrição não restringia nada. Era segredo de tela.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const regras = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');

const trecho = (de, ate) => regras.slice(
  regras.indexOf(de),
  ate ? regras.indexOf(ate) : undefined,
);

test('as quatro coleções da cena ficam fora da regra geral da mesa', () => {
  /* Dentro de acessoSeletivo elas escapam do bloco que deixa qualquer
     membro ler tudo. Fora dele, nenhuma regra própria adianta. */
  const seletivo = trecho('function acessoSeletivo', 'function daMesaComum');
  for (const colecao of ['cenas', 'cena_segredos', 'cena_arte', 'cena_coleta']) {
    assert.match(seletivo, new RegExp(`c__\\[a-z0-9-\\]\\+__${colecao}`),
      `${colecao} ficou na mesa comum: qualquer membro lê tudo dela`);
  }
});

test('ler cena exige liberação, não só ser da mesa', () => {
  const bloco = trecho('// AS CENAS INTERATIVAS — ler', '// O REGISTRO DE QUEM PEGOU');
  assert.match(bloco, /allow read/);
  assert.match(bloco, /liberadoParaTodos/);
  assert.match(bloco, /liberadoPara/);
  assert.match(bloco, /mestre\(idNaColecao\(colecao\)\)/);
  for (const colecao of ['cenas', 'cena_segredos', 'cena_arte']) {
    assert.match(bloco, new RegExp(`c__\\[a-z0-9-\\]\\+__${colecao}`));
  }
});

test('escrever cena é só do Mestre', () => {
  const bloco = trecho('// AS CENAS INTERATIVAS — ler', '// O REGISTRO DE QUEM PEGOU');
  const escrita = bloco.slice(bloco.indexOf('allow write'));
  assert.match(escrita, /mestre\(idNaColecao\(colecao\)\)/);
  assert.ok(!/liberadoPara/.test(escrita),
    'a escrita não pode aceitar jogador liberado — cena é material do Mestre');
});

test('a coleta é um documento por item, e o create é quem entrega uma vez só', () => {
  const bloco = trecho('// O REGISTRO DE QUEM PEGOU', '// Cartões do mural');

  /* `allow create` e não `allow update`: é o create que o Firestore recusa
     sozinho quando o documento já existe. Trocar isto por update devolve o
     problema que a regra existe para resolver. */
  assert.match(bloco, /allow create:/);
  assert.ok(!/allow update:/.test(bloco),
    'update reabriria a porta: dois cliques escreveriam por cima um do outro');
  assert.ok(!/allow write:\s*if colecao\.matches\('c__\[a-z0-9-\]\+__cena_coleta'\)[\s\S]{0,200}membro\(/.test(bloco),
    'um allow write largo anularia a estreiteza do create');
});

test('a coleta grava o uid de quem grava, e não o do primo', () => {
  const bloco = trecho('// O REGISTRO DE QUEM PEGOU', '// Cartões do mural');
  assert.match(bloco, /request\.resource\.data\.get\('uid', ''\) == request\.auth\.uid/);
});

test('a coleta confere a autorização no documento de segredo', () => {
  /* Esta é a linha que separa "autorizar" de "esconder o botão". */
  const bloco = trecho('// O REGISTRO DE QUEM PEGOU', '// Cartões do mural');
  assert.match(bloco, /autorizadoNaArea\(colecao, documento\)/);
  assert.match(bloco, /cena_segredos/);
  assert.match(bloco, /liberadoParaTodos/);
  assert.match(bloco, /liberadoPara/);
});

test('todo get() da cena vem guardado por exists()', () => {
  /* get() em documento inexistente derruba a avaliação inteira da regra.
     Foi assim que a senha da mesa parou de funcionar uma vez: a mesa
     ficou com uma senha certa que o banco recusava. */
  const bloco = trecho('// O REGISTRO DE QUEM PEGOU', '// Cartões do mural');
  const autorizacao = bloco.slice(bloco.indexOf('function autorizadoNaArea'));
  const corpo = autorizacao.slice(0, autorizacao.indexOf('allow read'));
  assert.ok(corpo.indexOf('exists(') < corpo.indexOf('get('),
    'o exists() precisa vir antes do primeiro get()');
  assert.match(corpo, /exists\(segredoDaColeta/);
});

test('desfazer uma coleta é só do Mestre, e só apagando', () => {
  const bloco = trecho('// O REGISTRO DE QUEM PEGOU', '// Cartões do mural');
  const apagar = bloco.slice(bloco.indexOf('allow delete'));
  assert.match(apagar, /mestre\(idNaColecao\(colecao\)\)/);
});

test('as chaves abrem e fecham no arquivo de regras', () => {
  /* Chave sobrando aqui não quebra build nenhum — o arquivo só é lido
     quando alguém o publica, e aí a mesa inteira perde a permissão de
     uma vez. Barato de conferir, caro de descobrir tarde. */
  const semComentario = regras.replace(/\/\/[^\n]*/g, '');
  const abre = (semComentario.match(/\{/g) || []).length;
  const fecha = (semComentario.match(/\}/g) || []).length;
  assert.equal(abre, fecha, `${abre} abrem, ${fecha} fecham`);
});
