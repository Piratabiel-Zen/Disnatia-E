/**
 * A CHAVE DAS CONTAS NA DINASTIA E
 *
 * O que estes testes guardam, em uma frase: que a chave desligada seja o
 * estado de hoje, e que ninguém consiga se trancar do lado de fora.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  GOVERNANCA_ABERTA, DEGRAUS, PAPEIS, DOC_GOVERNANCA, COLECAO_GOVERNANCA,
  doBanco, paraOBanco, degrauDe, governancaDoDegrau, papelNaDinastia,
  podeLer, podeEscrever, podeGirarAChave, oQueMudaAoGirar,
  membroNovo, caminhoDoMembro, ficariaSemMestre,
} from '../src/features/acesso/governanca.mjs';

/* ═══════════ DESLIGADO É O PADRÃO, E É O DE HOJE ═══════════ */

test('documento ausente é mesa aberta', () => {
  /* O teste mais importante do arquivo. Se ele falhar, subir estas regras
     aperta a Dinastia E sem ninguém ter pedido — que é exatamente a
     migração destrutiva que o pedido proíbe. */
  for (const nada of [undefined, null, {}, '', 0, [], 'sim']) {
    assert.equal(degrauDe(doBanco(nada)), DEGRAUS.ABERTA, `${JSON.stringify(nada)} devia abrir`);
    assert.equal(podeLer(nada, null), true);
    assert.equal(podeEscrever(nada, null), true);
  }
});

test('com a chave desligada todo mundo é Mestre, como hoje', () => {
  /* Não é escolha: é o que acontece hoje, porque não há a quem perguntar.
     Declarado em vez de implícito num `if` perdido num hook. */
  assert.equal(papelNaDinastia(GOVERNANCA_ABERTA, null), PAPEIS.MESTRE);
  assert.equal(papelNaDinastia({ contas: false }, { papel: 'jogador' }), PAPEIS.MESTRE);
});

test('campo que falta nunca tranca ninguém para fora', () => {
  /* `visitantes` ausente cai no degrau mais permissivo dos dois com conta,
     e não no mais trancado. */
  assert.equal(doBanco({ contas: true }).visitantes, true);
  assert.equal(degrauDe({ contas: true }), DEGRAUS.CONVIDADO);
});

/* ═══════════ OS TRÊS DEGRAUS ═══════════ */

test('os três degraus dão o acesso que prometem', () => {
  const mestre = { papel: 'mestre' };
  const jogador = { papel: 'jogador' };

  const aberta = governancaDoDegrau(DEGRAUS.ABERTA);
  assert.equal(podeLer(aberta, null), true);
  assert.equal(podeEscrever(aberta, null), true);

  const convidado = governancaDoDegrau(DEGRAUS.CONVIDADO);
  assert.equal(podeLer(convidado, null), true, 'convidado lê');
  assert.equal(podeEscrever(convidado, null), false, 'convidado NÃO escreve');
  assert.equal(podeEscrever(convidado, jogador), true);
  assert.equal(podeEscrever(convidado, mestre), true);

  const fechada = governancaDoDegrau(DEGRAUS.FECHADA);
  assert.equal(podeLer(fechada, null), false, 'fechada: visitante não lê');
  assert.equal(podeLer(fechada, jogador), true);
  assert.equal(podeEscrever(fechada, null), false);
});

test('ida e volta pelo banco não perde o degrau', () => {
  for (const degrau of Object.values(DEGRAUS)) {
    const g = governancaDoDegrau(degrau);
    assert.equal(degrauDe(doBanco(paraOBanco(g))), degrau);
  }
});

test('o banco guarda só os dois booleanos', () => {
  const guardado = paraOBanco({ contas: true, visitantes: false, lixo: 'x', uid: 'y' });
  assert.deepEqual(Object.keys(guardado).sort(), ['contas', 'visitantes']);
});

/* ═══════════ A TRAVA CONTRA SE TRANCAR DO LADO DE FORA ═══════════ */

test('não dá para girar a chave sem ser Mestre cadastrado', () => {
  /* O único erro que estragaria a mesa de uma vez. Quem gira sem registro
     perde a própria campanha, e a tela que desfaria isso fica trancada. */
  const semRegistro = podeGirarAChave(GOVERNANCA_ABERTA, null);
  assert.equal(semRegistro.pode, false);
  assert.match(semRegistro.motivo, /cadastre-se como Mestre/i);
  assert.match(semRegistro.motivo, /trancaria você para fora/i,
    'a recusa tem de dizer o que aconteceria, não só que não pode');

  assert.equal(podeGirarAChave(GOVERNANCA_ABERTA, { papel: 'jogador' }).pode, false);
  assert.equal(podeGirarAChave(GOVERNANCA_ABERTA, { papel: 'mestre' }).pode, true);
  assert.equal(podeGirarAChave({ contas: true }, { papel: 'jogador' }).pode, false);
  assert.equal(podeGirarAChave({ contas: true }, { papel: 'mestre' }).pode, true);
});

test('a mesa não fica sem Mestre', () => {
  const sozinho = [{ uid: 'a', papel: 'mestre' }, { uid: 'b', papel: 'jogador' }];
  assert.equal(ficariaSemMestre(sozinho, 'a'), true, 'o último Mestre não sai');
  assert.equal(ficariaSemMestre(sozinho, 'a', 'jogador'), true, 'nem vira jogador');
  assert.equal(ficariaSemMestre(sozinho, 'a', 'mestre'), false, 'continuar Mestre é sempre ok');
  assert.equal(ficariaSemMestre(sozinho, 'b'), false, 'jogador sai à vontade');

  const dois = [{ uid: 'a', papel: 'mestre' }, { uid: 'c', papel: 'mestre' }];
  assert.equal(ficariaSemMestre(dois, 'a'), false, 'com dois Mestres, um pode sair');
  assert.equal(ficariaSemMestre([], 'a'), false);
  assert.equal(ficariaSemMestre(null, 'a'), false);
});

/* ═══════════ NINGUÉM DESCOBRE O EFEITO DEPOIS DE GIRAR ═══════════ */

test('girar a chave diz antes o que vai mudar', () => {
  const aviso = oQueMudaAoGirar(GOVERNANCA_ABERTA, governancaDoDegrau(DEGRAUS.CONVIDADO));
  assert.ok(aviso.length >= 2);
  assert.ok(aviso.some(f => /conta para escrever/i.test(f)));
  assert.ok(aviso.some(f => /deixa de ser tratado como Mestre/i.test(f)));

  const fechando = oQueMudaAoGirar(GOVERNANCA_ABERTA, governancaDoDegrau(DEGRAUS.FECHADA));
  assert.ok(fechando.some(f => /deixa de ver a mesa/i.test(f)));

  const voltando = oQueMudaAoGirar(governancaDoDegrau(DEGRAUS.FECHADA), GOVERNANCA_ABERTA);
  assert.ok(voltando.some(f => /qualquer pessoa com o endereço/i.test(f)));
});

test('todo aviso termina dizendo que nada é apagado', () => {
  /* A pergunta que vem depois de "fecha a mesa?" é sempre "e some alguma
     coisa?". Responder antes de ser perguntado é metade do trabalho. */
  const degraus = Object.values(DEGRAUS);
  for (const de of degraus) {
    for (const para of degraus) {
      const aviso = oQueMudaAoGirar(governancaDoDegrau(de), governancaDoDegrau(para));
      if (de === para) { assert.deepEqual(aviso, [], 'girar para o mesmo degrau não avisa nada'); continue; }
      assert.match(aviso[aviso.length - 1], /Nada é apagado/,
        `${de} → ${para} não diz que nada é apagado`);
    }
  }
});

/* ═══════════ O CADASTRO ═══════════ */

test('o membro nasce jogador, não Mestre', () => {
  /* Padrão errado aqui significa mesa cheia de Mestre sem querer. */
  assert.equal(membroNovo({ uid: 'u1' }).papel, PAPEIS.JOGADOR);
  assert.equal(membroNovo({ uid: 'u1', papel: 'mestre' }).papel, PAPEIS.MESTRE);
  assert.equal(membroNovo({ uid: 'u1', papel: 'admin' }).papel, PAPEIS.JOGADOR,
    'papel inventado vira jogador, não Mestre');
  assert.equal(membroNovo({ uid: '  ' }), null);
  assert.equal(membroNovo({}), null);
});

test('o membro guarda o vínculo com a ficha', () => {
  /* É o que faz os itens chegarem a quem é dono dela: sem conta a tela
     identifica pela ficha, com conta o vínculo passa a existir de verdade,
     e os dois caminhos se encontram. */
  assert.equal(membroNovo({ uid: 'u1', fichaId: 'f9' }).fichaId, 'f9');
  assert.equal(membroNovo({ uid: 'u1' }).fichaId, '');
});

test('o cadastro mora no mesmo lugar das outras mesas', () => {
  assert.equal(caminhoDoMembro('u1'), 'campaigns/dinastia-e/membros/u1');
});

/* ═══════════ A CHAVE PRECISA ESTAR NAS REGRAS ═══════════ */

test('a chave tem coleção própria, fora do bloco aberto', () => {
  /*
    A LIÇÃO QUE ESTE PROJETO JÁ APRENDEU DUAS VEZES: as regras se SOMAM.
    Uma regra estreita ao lado de uma larga não restringe NADA.

    A chave dentro de `config` seria uma chave que qualquer um gira —
    inclusive para trancar o dono do lado de fora — porque `config` cai no
    bloco aberto da Dinastia E. Por isso ela é excluída por NOME, do mesmo
    jeito que `campaigns` e `users`.
  */
  assert.equal(COLECAO_GOVERNANCA, 'governanca');
  assert.ok(!DOC_GOVERNANCA.startsWith('config/'),
    'a chave não pode morar em `config`: lá o bloco aberto alcança');

  const regras = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  const semComentarios = regras.replace(/\/\/[^\n]*/g, '');

  assert.match(semComentarios, /colecao != 'governanca'/,
    'a coleção da chave tem de sair do bloco aberto da Dinastia E');
  assert.match(semComentarios, /match \/governanca\/\{mesa\}/,
    'a chave precisa de regra própria');
});

test('as regras leem a chave, e o ausente abre', () => {
  const regras = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  const semComentarios = regras.replace(/\/\/[^\n]*/g, '');

  /* `exists()` antes de `get()`: ler documento que não existe não devolve
     vazio, derruba a avaliação inteira. Sem isso, "ainda não criei o
     documento" viraria "a mesa não abre". */
  assert.match(semComentarios, /function chaveDasContas\(\)[\s\S]{0,260}?exists\([\s\S]{0,200}?get\(/,
    'chaveDasContas precisa de exists() ANTES do get()');
  assert.match(semComentarios, /function visitantesEntram\(\)[\s\S]{0,120}?!exists\(/,
    'sem o documento, visitantes entram');
  assert.match(semComentarios, /\.data\.get\('contas', false\)/,
    'o padrão de `contas` é false: desligado é o de hoje');
  assert.match(semComentarios, /\.data\.get\('visitantes', true\)/,
    'o padrão de `visitantes` é true: campo ausente não tranca ninguém');
});

test('girar a chave exige ser Mestre, nas regras e não só na tela', () => {
  const regras = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  const i = regras.indexOf('match /governanca/{mesa}');
  assert.ok(i > 0);
  const bloco = regras.slice(i, regras.indexOf('}', regras.indexOf('allow delete', i)));

  assert.match(bloco, /allow read: if true/, 'a chave é legível em qualquer degrau');
  assert.match(bloco, /mestre\(mesa\)/, 'escrever exige Mestre daquela mesa');
  assert.match(bloco, /hasOnly\(\['contas', 'visitantes'\]\)/,
    'só os dois booleanos entram');
  assert.match(bloco, /allow delete: if mestre\(mesa\)/,
    'apagar é desligar, e só o Mestre desliga — senão apagar vira o atalho para reabrir');
});

test('a mesa fechada exige membro para LER, e o convidado só para escrever', () => {
  const regras = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  const i = regras.indexOf('function daDinastia(colecao)');
  const bloco = regras.slice(i);
  const leitura = bloco.match(/allow read: if daDinastia\(colecao\)([\s\S]{0,180}?);/);
  const escrita = bloco.match(/allow write: if daDinastia\(colecao\)([\s\S]{0,180}?);/);
  assert.ok(leitura && escrita, 'o bloco da Dinastia E precisa separar leitura de escrita');

  assert.match(leitura[1], /visitantesEntram\(\)/,
    'a leitura é o que o modo convidado afrouxa');
  assert.ok(!/visitantesEntram\(\)/.test(escrita[1]),
    'VISITANTE NUNCA ESCREVE: é exatamente o que o modo convidado quer dizer');
  assert.match(escrita[1], /membro\('dinastia-e'\)/);
  assert.match(escrita[1], /!chaveDasContas\(\)/,
    'com a chave desligada, escrever continua livre — o de hoje');
});
