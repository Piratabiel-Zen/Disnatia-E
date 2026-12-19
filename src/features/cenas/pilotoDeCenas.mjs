/**
 * A CHAVE DO PILOTO
 *
 * O pedido é claro: "disponibilize o piloto por configuração de teste sem
 * afetar mesas existentes". Então a cena interativa nasce DESLIGADA e não
 * existe para ninguém até que alguém a ligue, mesa por mesa.
 *
 * Desligada quer dizer desligada de verdade: a aba não aparece, os
 * documentos não são assinados, a arte não é baixada. Não é um `display:
 * none` — é não montar. Uma mesa que não ligou o piloto roda hoje
 * exatamente o código que rodava ontem.
 *
 * COMO DESLIGAR DEPOIS DE LIGAR (é a resposta que o pedido cobra no fim):
 *   mestre → aba Cenários → "Desligar o piloto nesta mesa".
 *   Ou, direto no banco: o documento `config/piloto`, campo `cenas`,
 *   tirando o id da mesa da lista. As cenas ficam guardadas; só param de
 *   aparecer. Religar devolve tudo como estava.
 */

export const DOC_PILOTO = 'config/piloto';

/** O estado de fábrica: ninguém. */
export const PILOTO_VAZIO = { cenas: [] };

/** Esta mesa está no piloto? Sem o documento, sem o campo ou com a lista
    vazia, a resposta é não — o caminho do "não" é o mais curto de todos,
    de propósito. */
export function noPiloto(piloto, mesaId) {
  if (!piloto || !mesaId) return false;
  const lista = piloto.cenas;
  return Array.isArray(lista) && lista.includes(mesaId);
}

/** Liga nesta mesa, sem mexer nas outras. */
export function ligar(piloto, mesaId) {
  const lista = Array.isArray(piloto?.cenas) ? piloto.cenas : [];
  if (!mesaId || lista.includes(mesaId)) return { ...PILOTO_VAZIO, ...piloto, cenas: lista };
  return { ...PILOTO_VAZIO, ...piloto, cenas: [...lista, mesaId] };
}

/** Desliga nesta mesa. Não apaga cena nenhuma. */
export function desligar(piloto, mesaId) {
  const lista = Array.isArray(piloto?.cenas) ? piloto.cenas : [];
  return { ...PILOTO_VAZIO, ...piloto, cenas: lista.filter(id => id !== mesaId) };
}
