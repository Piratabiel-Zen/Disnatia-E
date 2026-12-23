/**
 * O QUE MUDOU NA FICHA, E SÓ ISSO
 *
 * Gravar a ficha inteira parece inofensivo e não é. O objeto vem de um
 * `onSnapshot`, ou seja, é um retrato de algum instante anterior. Entre
 * aquele retrato e a gravação, com 700 ou 900ms de espera, outra pessoa
 * pode ter mudado outro campo — e a gravação inteira o apaga.
 *
 * O caso real, ao vivo, com as duas telas abertas: o Mestre muda o HP de
 * um token no mapa; o jogador tinha acabado de corrigir a perícia dele
 * na ficha; a gravação do mapa manda a ficha inteira com a perícia
 * velha. O jogador vê o que escreveu desaparecer sozinho.
 *
 * O projeto já resolve isso para tokens, em `tokenPersistence.mjs`.
 * Aqui é a mesma ideia: comparar, mandar a diferença, e deixar o
 * `{merge:true}` cuidar do resto.
 */

/** Comparação profunda só até onde a ficha precisa: valores soltos,
 *  listas e objetos aninhados. Não tenta ser geral — tenta estar certa
 *  para o formato que a ficha tem. */
function igual(a, b) {
  if (a === b) return true;
  if (a === null || b === null || a === undefined || b === undefined) return false;
  if (typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    if (a.length !== b.length) return false;
    return a.every((v, i) => igual(v, b[i]));
  }
  const ca = Object.keys(a), cb = Object.keys(b);
  if (ca.length !== cb.length) return false;
  return ca.every(k => Object.prototype.hasOwnProperty.call(b, k) && igual(a[k], b[k]));
}

/**
 * Devolve só os campos de `depois` que diferem de `antes`.
 *
 * Campo apagado precisa de tratamento explícito: com `{merge:true}` o
 * Firestore não remove o que não vem no patch, então uma chave que
 * sumiu em `depois` tem de ser mandada como `null` para de fato sair.
 * Sem isso, apagar um campo na ficha não teria efeito nenhum — e um
 * apagamento que não apaga é pior que gravar demais.
 *
 * `id` nunca vai no patch: é o nome do documento, não conteúdo dele.
 */
export function camposQueMudaram(antes, depois) {
  const patch = {};
  if (!depois || typeof depois !== 'object') return patch;
  const base = antes && typeof antes === 'object' ? antes : {};

  for (const chave of Object.keys(depois)) {
    if (chave === 'id') continue;
    if (!igual(base[chave], depois[chave])) patch[chave] = depois[chave];
  }
  for (const chave of Object.keys(base)) {
    if (chave === 'id') continue;
    if (!Object.prototype.hasOwnProperty.call(depois, chave)) patch[chave] = null;
  }
  return patch;
}

/**
 * Junta patches que se acumularam durante a espera do debounce.
 *
 * Duas mudanças rápidas no mesmo campo: vale a última. Em campos
 * diferentes: valem as duas. Sem isso, a segunda chamada do debounce
 * descartaria a primeira e a mudança mais antiga se perderia.
 */
export function juntarPatches(anterior, novo) {
  return { ...(anterior || {}), ...(novo || {}) };
}

export const _igual = igual;
