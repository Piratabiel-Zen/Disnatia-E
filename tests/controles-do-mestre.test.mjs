/**
 * OS CONTROLES DO MESTRE, AGRUPADOS
 *
 * "Organize controles por contexto (ações mais usadas na sessão, raras em
 * menu secundário)" e "se já existir um controle equivalente, integre em
 * vez de duplicar".
 *
 * O modo de falhar que estes testes guardam é específico: agrupar é a
 * operação em que um controle SOME. Ele fica fora de todos os grupos, ou
 * em dois, e ninguém percebe até o mestre procurar por ele no meio de uma
 * sessão.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  GRUPOS, CONTROLES, NOME_DO_GRUPO,
  controlesDoGrupo, gruposDaBarra, abrirGrupo, controleVisivel,
} from '../src/features/oneshot/controlesDoMestre.mjs';

test('todo controle tem exatamente um grupo', () => {
  /* Agrupar é a operação em que um controle some. */
  const vistos = new Map();
  for (const c of CONTROLES) {
    assert.ok(Object.values(GRUPOS).includes(c.grupo), `${c.id}: grupo inválido (${c.grupo})`);
    assert.ok(!vistos.has(c.id), `${c.id} aparece duas vezes`);
    vistos.set(c.id, c.grupo);
  }
  /* E todo grupo da barra tem pelo menos um controle: um botão que abre o
     nada é pior que botão nenhum. */
  for (const g of gruposDaBarra()) {
    assert.ok(controlesDoGrupo(g).length > 0, `o grupo ${g} está vazio`);
  }
});

test('nenhum controle se perde no agrupamento', () => {
  const nosGrupos = gruposDaBarra().flatMap(g => controlesDoGrupo(g)).map(c => c.id);
  assert.equal(nosGrupos.length, CONTROLES.length,
    `${CONTROLES.length} controles declarados, ${nosGrupos.length} alcançáveis pela barra`);
  for (const c of CONTROLES) {
    assert.ok(nosGrupos.includes(c.id), `${c.id} não é alcançável por nenhum grupo`);
  }
});

test('todo controle tem nome e resumo em português', () => {
  /* O resumo é o que o mestre lê para lembrar o que o botão faz quando ele
     está no meio de uma cena e não tem tempo de descobrir. */
  for (const c of CONTROLES) {
    assert.ok(c.nome && c.nome.length > 2, `${c.id} sem nome`);
    assert.ok(c.resumo && c.resumo.length > 15, `${c.id} sem resumo que explique`);
    assert.ok(['sessao', 'raro'].includes(c.frequencia), `${c.id}: frequência inválida`);
  }
  for (const g of Object.values(GRUPOS)) {
    assert.ok(NOME_DO_GRUPO[g], `o grupo ${g} não tem nome na tela`);
  }
});

test('o que se usa na sessão vem antes do que é raro', () => {
  for (const g of gruposDaBarra()) {
    const ordem = controlesDoGrupo(g).map(c => c.frequencia);
    const primeiroRaro = ordem.indexOf('raro');
    if (primeiroRaro === -1) continue;
    assert.ok(!ordem.slice(primeiroRaro).includes('sessao'),
      `no grupo ${g}, um controle de sessão ficou depois de um raro`);
  }
});

test('"Mais ações" é o último da barra', () => {
  const barra = gruposDaBarra();
  assert.equal(barra[barra.length - 1], GRUPOS.MAIS);
});

test('marcar esconderijos vai para "Mais ações"', () => {
  /* Não por ser menos importante — é importante. Por ser preparação: uma
     vez por mapa, antes de a mesa começar. A barra da frente é para a mão
     que está conduzindo. */
  assert.deepEqual(controlesDoGrupo(GRUPOS.MAIS).map(c => c.id), ['marcar-esconderijos']);
});

test('a Pressão tem só o que se conduz ao vivo', () => {
  assert.deepEqual(controlesDoGrupo(GRUPOS.PRESSAO).map(c => c.id), ['cacada', 'vigia']);
});

test('o painel de ligar ficha fica FORA da barra', () => {
  /* Ele é resposta a um gesto, não item de menu: aparece quando o mestre
     seleciona um token sem ficha. Pô-lo atrás de "Mais ações" faria
     selecionar um token não produzir resposta nenhuma — organização
     ganhando de reação. */
  assert.ok(!CONTROLES.some(c => c.id === 'ligar-ficha'));
});

test('abrir um grupo fecha o anterior, e o mesmo grupo fecha sozinho', () => {
  /* Um grupo por vez. Hoje são seis painéis sobre o mapa ao mesmo tempo, e
     o mapa é a coisa que a mesa está olhando. */
  assert.equal(abrirGrupo('', GRUPOS.PRESSAO), GRUPOS.PRESSAO);
  assert.equal(abrirGrupo(GRUPOS.PRESSAO, GRUPOS.REVELAR), GRUPOS.REVELAR);
  assert.equal(abrirGrupo(GRUPOS.PRESSAO, GRUPOS.PRESSAO), '',
    'um segundo toque devolve o mapa, sem o mestre procurar um X');
  assert.equal(abrirGrupo(GRUPOS.PRESSAO, ''), '');
});

test('só os controles do grupo aberto aparecem', () => {
  assert.equal(controleVisivel('som', GRUPOS.AMBIENTE), true);
  assert.equal(controleVisivel('som', GRUPOS.PRESSAO), false);
  assert.equal(controleVisivel('cacada', GRUPOS.PRESSAO), true);
  assert.equal(controleVisivel('cacada', ''), false);
  assert.equal(controleVisivel('inventado', GRUPOS.PRESSAO), false);
});

test('os painéis que já existem não foram reescritos', () => {
  /* A prova de que isto é arrumação e não reconstrução: os componentes
     continuam lá, com os nomes de antes. Se algum dia alguém "integrar"
     copiando o conteúdo deles para dentro da barra, este teste acusa. */
  for (const arquivo of ['MesaDeSom.jsx', 'VigiaDoEsconderijo.jsx',
    'ComecarCacada.jsx', 'EntregarBilhete.jsx', 'ItensDaNoite.jsx']) {
    const texto = readFileSync(new URL(`../src/features/oneshot/${arquivo}`, import.meta.url), 'utf8');
    assert.match(texto, /export default function/, `${arquivo} deixou de existir`);
  }
});
