/**
 * APRESENTAR UM NPC
 *
 * A restrição que decide o desenho inteiro: "deve funcionar com narração
 * falada sem exigir linhas digitadas". O texto é opcional, e a tela tem de
 * estar completa sem ele.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  npcNovo, cenaDoNpcNova, abrir, avancar, voltar, fechar,
  temProxima, falaDeAgora, oQueMostrar, publicoDoNpcNaCena, quemEstaNaConversa,
  FORMATOS, MOMENTOS,
} from '../src/features/cenas/npc.mjs';
import { PUBLICO } from '../src/features/cenas/cena.mjs';

/* ═══════════════ NARRAÇÃO FALADA ═══════════════ */

test('NPC sem fala digitada não desenha caixa de fala', () => {
  /* Nem vazia, nem com reticências. Uma caixa vazia é pior que nenhuma
     caixa: ela anuncia que falta alguma coisa. */
  const avo = npcNovo({ nome: 'Hiroshi', retrato: 'r.png' });
  const mostra = oQueMostrar(abrir(cenaDoNpcNova(), avo), avo);
  assert.equal(mostra.comCaixa, false);
  assert.equal(mostra.fala, '');
  assert.equal(mostra.nome, 'Hiroshi', 'mas quem chegou aparece');
  assert.equal(mostra.retrato, 'r.png');
});

test('avançar sem falas não faz nada — e não fecha', () => {
  /* Juntar avançar e fechar faria o mestre fechar o NPC sem querer no
     meio da própria fala. */
  const avo = npcNovo({ nome: 'Hiroshi' });
  const aberto = abrir(cenaDoNpcNova(), avo);
  const depois = avancar(aberto, avo);
  assert.equal(depois.momento, MOMENTOS.ABERTO);
  assert.equal(depois.fala, 0);
  assert.equal(temProxima(aberto, avo), false, 'o botão de avançar nem aparece');
});

test('o formato padrão é o que serve para narrar em voz alta', () => {
  assert.equal(npcNovo({ nome: 'x' }).formato, FORMATOS.CHEGADA);
});

/* ═══════════════ COM FALAS ═══════════════ */

const falante = () => npcNovo({
  nome: 'Hiroshi', retrato: 'r.png', formato: FORMATOS.DIALOGO,
  falas: ['Você não devia ter vindo.', 'Ela ainda está aqui.', 'Vá embora.'],
});

test('avançar anda uma fala por vez e para na última', () => {
  const npc = falante();
  let e = abrir(cenaDoNpcNova(), npc);
  assert.equal(falaDeAgora(e, npc), 'Você não devia ter vindo.');
  e = avancar(e, npc);
  assert.equal(falaDeAgora(e, npc), 'Ela ainda está aqui.');
  e = avancar(e, npc);
  assert.equal(falaDeAgora(e, npc), 'Vá embora.');
  assert.equal(temProxima(e, npc), false);
  e = avancar(e, npc);
  assert.equal(falaDeAgora(e, npc), 'Vá embora.', 'não passa do fim');
  assert.equal(e.momento, MOMENTOS.ABERTO, 'e não fecha sozinho');
});

test('voltar desfaz um passo, e não passa do começo', () => {
  /* O mestre avança sem querer no meio da cena: voltar é mais barato que
     fechar e abrir de novo, que reiniciaria a apresentação para a mesa. */
  const npc = falante();
  let e = avancar(avancar(abrir(cenaDoNpcNova(), npc), npc), npc);
  e = voltar(e);
  assert.equal(falaDeAgora(e, npc), 'Ela ainda está aqui.');
  e = voltar(voltar(voltar(e)));
  assert.equal(e.fala, 0);
});

test('a caixa de fala aparece só no diálogo, mesmo havendo fala', () => {
  /* "A caixa com duas figuras é um formato possível, não a única
     apresentação": o formato é escolha do mestre, não consequência de
     existir texto. */
  const comTexto = npcNovo({ nome: 'H', falas: ['Oi.'], formato: FORMATOS.CHEGADA });
  const mostra = oQueMostrar(abrir(cenaDoNpcNova(), comTexto), comTexto);
  assert.equal(mostra.fala, 'Oi.', 'a fala existe');
  assert.equal(mostra.comCaixa, false, 'mas o formato escolhido não tem caixa');

  const dialogo = falante();
  assert.equal(oQueMostrar(abrir(cenaDoNpcNova(), dialogo), dialogo).comCaixa, true);
});

test('o formato "voz" esconde o retrato mesmo havendo um', () => {
  const soVoz = npcNovo({ nome: 'Uma voz', retrato: 'r.png', formato: FORMATOS.VOZ });
  const mostra = oQueMostrar(abrir(cenaDoNpcNova(), soVoz), soVoz);
  assert.equal(mostra.retrato, null);
  assert.equal(mostra.nome, 'Uma voz');
});

/* ═══════════════ ABRIR, FECHAR ═══════════════ */

test('fechado não mostra nada', () => {
  const npc = falante();
  assert.equal(oQueMostrar(cenaDoNpcNova(), npc), null);
  assert.equal(oQueMostrar(fechar(abrir(cenaDoNpcNova(), npc)), npc), null);
});

test('fechar guarda quem era, para o mestre reabrir sem procurar', () => {
  const npc = falante();
  const fechado = fechar(abrir(cenaDoNpcNova(), npc));
  assert.equal(fechado.npcId, npc.id);
  assert.equal(fechado.momento, MOMENTOS.FECHADO);
  assert.equal(fechado.fala, 0, 'e reabre do começo');
});

test('abrir de novo recomeça a apresentação', () => {
  const npc = falante();
  const adiantado = avancar(avancar(abrir(cenaDoNpcNova(), npc), npc), npc);
  assert.equal(abrir(adiantado, npc).fala, 0);
});

test('abrir sem NPC não muda nada', () => {
  const e = cenaDoNpcNova();
  assert.deepEqual(abrir(e, null), e);
  assert.deepEqual(abrir(e, {}), e);
});

test('avançar num NPC fechado não o abre pela porta dos fundos', () => {
  const npc = falante();
  const fechado = cenaDoNpcNova();
  assert.equal(avancar(fechado, npc).momento, MOMENTOS.FECHADO);
  assert.equal(voltar(fechado).momento, MOMENTOS.FECHADO);
});

/* ═══════════════ QUEM VÊ ═══════════════ */

test('o NPC não pode ser mais visível que a cena em que aparece', () => {
  const npc = npcNovo({ nome: 'H', publico: { quem: PUBLICO.TODOS, uids: [] } });
  const cenaRestrita = { publico: { quem: PUBLICO.ESCOLHIDOS, uids: ['haru'] } };
  const resolvido = publicoDoNpcNaCena(npc, cenaRestrita);
  assert.equal(resolvido.quem, PUBLICO.ESCOLHIDOS);
  assert.deepEqual(resolvido.uids, ['haru']);
});

test('NPC restrito numa cena aberta continua restrito', () => {
  const npc = npcNovo({ nome: 'H', publico: { quem: PUBLICO.ESCOLHIDOS, uids: ['lee'] } });
  const resolvido = publicoDoNpcNaCena(npc, { publico: { quem: PUBLICO.TODOS, uids: [] } });
  assert.deepEqual(resolvido.uids, ['lee']);
});

/* ═══════════════ QUEM ESTÁ CONVERSANDO ═══════════════ */

test('a lista mostra quem está olhando agora, não quem poderia olhar', () => {
  const agora = 1_000_000;
  const presencas = [
    { fichaId: 'haru', nome: 'Haru', em: agora - 2000 },
    { fichaId: 'lee', nome: 'Lee', em: agora - 500 },
    /* Este fechou a aba há um minuto: sem o corte, ele ficaria na lista
       para sempre e o mestre esperaria alguém que já foi dormir. */
    { fichaId: 'sakai', nome: 'Sakai', em: agora - 60000 },
  ];
  const vivos = quemEstaNaConversa(presencas, { agora }).map(p => p.quem);
  assert.deepEqual(vivos.sort(), ['haru', 'lee']);
});

test('presença sem identidade nenhuma é descartada', () => {
  const agora = 1_000_000;
  const lista = quemEstaNaConversa([
    { nome: 'ninguém', em: agora }, { fichaId: '  ', em: agora }, { uid: 'u', em: agora },
  ], { agora });
  assert.deepEqual(lista.map(p => p.quem), ['u']);
});

test('presença sem nome ainda conta, com um rótulo honesto', () => {
  const agora = 1_000_000;
  const [p] = quemEstaNaConversa([{ fichaId: 'x', em: agora }], { agora });
  assert.equal(p.nome, 'alguém');
});
