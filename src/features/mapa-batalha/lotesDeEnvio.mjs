/**
 * EM LOTES, NÃO UM POR UM — E NÃO TUDO DE UMA VEZ
 *
 * O mapa em qualidade original é fatiado em pedaços de 480.000
 * caracteres e guardado em `battlemap_media_chunks`. Um arquivo no teto
 * aceito (24.000.000 caracteres de Data URL, uns 18 MB de imagem) vira
 * 50 pedaços.
 *
 * Gravando um pedaço por vez, são 50 idas e voltas em série: cada uma
 * espera a anterior, e a mesa fica olhando para a tela. Mandando os 50
 * num `writeBatch` só, o Firestore recusa — um lote vai numa requisição
 * HTTP, e 24 MB passa muito do teto de 10 MiB por requisição.
 *
 * O meio-termo é o mesmo que `CronicasPage` já usa para as imagens de
 * crônica: lotes pequenos, um commit por lote. Seis pedaços por lote dão
 * ~2,9 MB por requisição, bem abaixo do teto, e cortam as 50 viagens
 * para 9.
 *
 * Este arquivo existe separado do `.jsx` para que o cálculo dos lotes
 * possa ser testado sem Firestore e sem navegador.
 */

/** Tamanho de cada pedaço, em caracteres do Data URL. */
export const TAMANHO_DO_CHUNK = 480000;

/** Quantos pedaços vão em cada `writeBatch`. */
export const CHUNKS_POR_LOTE = 6;

/** Teto de uma requisição do Firestore: 10 MiB. Um lote inteiro precisa
 *  caber aqui, senão o commit volta com erro e nada é gravado. */
export const LIMITE_DE_REQUISICAO = 10 * 1024 * 1024;

/**
 * Fatia uma contagem de pedaços nos intervalos de cada lote.
 *
 * Devolve `{inicio, fim, progresso}` por lote, com `fim` exclusivo —
 * pronto para `chunks.slice(inicio, fim)` — e `progresso` em porcentagem
 * inteira do que já foi antes deste lote começar, para o indicador de
 * tela.
 */
export function lotesDeChunks(total, tamanho = CHUNKS_POR_LOTE) {
  const quantos = Math.max(0, Math.floor(Number(total) || 0));
  const passo = Math.max(1, Math.floor(Number(tamanho) || 0));
  const lotes = [];
  for (let inicio = 0; inicio < quantos; inicio += passo) {
    lotes.push({
      inicio,
      fim: Math.min(quantos, inicio + passo),
      progresso: Math.round((inicio / quantos) * 100),
    });
  }
  return lotes;
}

/** Quantas idas e voltas ao banco um envio de `total` pedaços custa. */
export function viagensAoBanco(total, tamanho = CHUNKS_POR_LOTE) {
  return lotesDeChunks(total, tamanho).length;
}

/** Peso aproximado, em bytes, da maior requisição que um lote gera. */
export function pesoDoLote(tamanho = CHUNKS_POR_LOTE, tamanhoDoChunk = TAMANHO_DO_CHUNK) {
  return Math.max(1, Math.floor(Number(tamanho) || 0)) * Number(tamanhoDoChunk || 0);
}
