import { PUBLICO, publicoMaisFechado } from './cena.mjs';

/**
 * APRESENTAR UM NPC
 *
 * O pedido traz uma restrição que decide o desenho inteiro, e é fácil ler
 * por cima dela:
 *
 *   "deve funcionar com narração falada sem exigir linhas digitadas."
 *
 * Ou seja: o texto é OPCIONAL, e a tela tem de estar completa sem ele. Um
 * NPC sem fala digitada não pode virar um retrato com uma caixa de
 * diálogo vazia embaixo — isso é pior que não mostrar nada, porque
 * anuncia que falta alguma coisa. Sem texto, o que se mostra é quem
 * chegou; quem fala é o mestre, com a boca.
 *
 * E o pedido diz, logo depois, que a caixa de diálogo com duas figuras é
 * "um formato possível, não a única apresentação". Então o formato é uma
 * escolha do mestre e não uma consequência de ter ou não ter texto.
 *
 * O QUE ISTO REAPROVEITA: a mesma conta de público das cenas
 * (`publicoMaisFechado`, `PUBLICO`), porque apresentar um NPC a algumas
 * pessoas é uma revelação como qualquer outra. Inventar aqui um segundo
 * modo de dizer quem vê seria o começo do vazamento — foi o erro que a
 * bolsa de itens já pagou uma vez.
 */

/** Como o NPC aparece. O mestre escolhe; nenhum formato é consequência
    de ter texto ou não. */
export const FORMATOS = Object.freeze({
  /* Só quem chegou: retrato e nome, sem caixa. É o padrão, porque é o que
     funciona com narração falada. */
  CHEGADA: 'chegada',
  /* Retrato à esquerda, personagem à direita, caixa de texto embaixo. */
  DIALOGO: 'dialogo',
  /* Só o nome, numa linha. Para quem o mestre não quer mostrar ainda. */
  VOZ: 'voz',
});

export const MOMENTOS = Object.freeze({
  FECHADO: 'fechado',
  ABERTO: 'aberto',
});

export function npcNovo(parcial = {}) {
  return {
    id: parcial.id || `npc_${Date.now().toString(36)}`,
    nome: String(parcial.nome || '').trim(),
    /* Retrato OU token: os dois são imagem, e a mesa já tem token para
       todo mundo. Pedir um retrato à parte seria pedir trabalho novo para
       um NPC que já está no mapa. */
    retrato: parcial.retrato || parcial.token || null,
    formato: parcial.formato || FORMATOS.CHEGADA,
    /* As falas, quando existem. Lista, porque o mestre avança uma a uma —
       e vazia, porque narrar em voz alta é o caso normal. */
    falas: Array.isArray(parcial.falas) ? parcial.falas.map(f => String(f || '')) : [],
    publico: parcial.publico || { quem: PUBLICO.TODOS, uids: [] },
    criadoEm: parcial.criadoEm || Date.now(),
  };
}

/* ═══════════════════════════════════════════════════════════════════
   A CONDUÇÃO — abrir, avançar, fechar

   Três verbos, que são os três que o pedido nomeia. O estado vive num
   documento para a mesa inteira ver a mesma coisa; a tela não decide
   nada sozinha.
   ═══════════════════════════════════════════════════════════════════ */

export function cenaDoNpcNova() {
  return { npcId: '', momento: MOMENTOS.FECHADO, fala: 0, em: 0 };
}

export function abrir(estado, npc, agora = Date.now()) {
  if (!npc?.id) return estado;
  return { npcId: String(npc.id), momento: MOMENTOS.ABERTO, fala: 0, em: Number(agora) || 0 };
}

/**
 * Avançar.
 *
 * Com falas, anda uma. Sem falas — o caso de narração falada — não há o
 * que avançar, e avançar NÃO fecha: fechar é o outro verbo, e juntar os
 * dois faria o mestre fechar o NPC sem querer no meio da própria fala.
 */
export function avancar(estado, npc, agora = Date.now()) {
  if (!estado || estado.momento !== MOMENTOS.ABERTO) return estado;
  const quantas = (npc?.falas || []).length;
  if (quantas === 0) return estado;
  const proxima = Math.min(quantas - 1, Number(estado.fala || 0) + 1);
  if (proxima === estado.fala) return estado;
  return { ...estado, fala: proxima, em: Number(agora) || 0 };
}

export function voltar(estado, agora = Date.now()) {
  if (!estado || estado.momento !== MOMENTOS.ABERTO) return estado;
  const anterior = Math.max(0, Number(estado.fala || 0) - 1);
  if (anterior === estado.fala) return estado;
  return { ...estado, fala: anterior, em: Number(agora) || 0 };
}

export function fechar(estado, agora = Date.now()) {
  return { ...cenaDoNpcNova(), npcId: String(estado?.npcId || ''), em: Number(agora) || 0 };
}

/** Tem mais fala depois desta? O botão de avançar some quando não tem, em
    vez de ficar aceso sem fazer nada. */
export function temProxima(estado, npc) {
  const quantas = (npc?.falas || []).length;
  if (!quantas) return false;
  return Number(estado?.fala || 0) < quantas - 1;
}

/** A fala de agora, ou vazio quando o mestre narra em voz alta. */
export function falaDeAgora(estado, npc) {
  const falas = npc?.falas || [];
  if (!falas.length) return '';
  return String(falas[Math.min(falas.length - 1, Number(estado?.fala || 0))] || '');
}

/**
 * O que desenhar.
 *
 * Esta função existe para a tela não precisar de uma cadeia de `if`. Ela
 * devolve o que mostrar, e a regra que importa está aqui: **sem fala, não
 * se desenha caixa de fala.** Nem vazia, nem com reticências.
 */
export function oQueMostrar(estado, npc) {
  if (!estado || estado.momento !== MOMENTOS.ABERTO || !npc) return null;
  const fala = falaDeAgora(estado, npc);
  const formato = npc.formato || FORMATOS.CHEGADA;
  return {
    nome: npc.nome || 'alguém',
    /* No formato "voz" o retrato fica de fora mesmo havendo um: é a
       escolha de mostrar só o nome. */
    retrato: formato === FORMATOS.VOZ ? null : (npc.retrato || null),
    fala,
    /* A caixa só existe se houver o que pôr nela E o formato a pedir. */
    comCaixa: Boolean(fala) && formato === FORMATOS.DIALOGO,
    /* Duas figuras só no diálogo, e só quando há retrato para a segunda. */
    duasFiguras: formato === FORMATOS.DIALOGO,
    formato,
  };
}

/* ═══════════════════════════════════════════════════════════════════
   QUEM VÊ, E QUEM ESTÁ CONVERSANDO
   ═══════════════════════════════════════════════════════════════════ */

/** O público do NPC fechado pelo público da cena: um NPC não pode ser
    mais visível que a cena em que ele aparece. */
export function publicoDoNpcNaCena(npc, cena) {
  return publicoMaisFechado(npc?.publico, cena?.publico);
}

/**
 * Quem está nesta conversa, para o mestre ver.
 *
 * O pedido pede "visão de quem está interagindo". Numa mesa isso quer
 * dizer: quais primos estão com a cena aberta agora. Não é uma lista de
 * quem PODE ver — é quem está olhando, que é outra coisa e é a que ajuda
 * o mestre a decidir se já pode avançar.
 */
export function quemEstaNaConversa(presencas = [], { desde = 0, agora = Date.now() } = {}) {
  /* Presença velha não conta: quem fechou a aba continuaria na lista para
     sempre, e o mestre ficaria esperando alguém que já foi dormir. Trinta
     segundos é mais que o intervalo de atualização e menos que o tempo de
     uma fala. */
  const limite = 30000;
  return presencas
    .filter(p => p && String(p.fichaId || p.uid || '').trim())
    .filter(p => Number(p.em || 0) >= desde && (agora - Number(p.em || 0)) < limite)
    .map(p => ({
      quem: String(p.fichaId || p.uid),
      nome: String(p.nome || '').trim() || 'alguém',
    }));
}
