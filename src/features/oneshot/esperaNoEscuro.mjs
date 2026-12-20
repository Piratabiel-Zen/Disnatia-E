/**
 * O QUE A ESPERA MOSTRA, CONFORME ELA SE ARRASTA
 *
 * A correção anterior do esconderijo resolveu metade do problema: o texto
 * virou legível e passou a existir uma saída. Mas a TELA PRETA continuava
 * preta, porque o defeito de verdade era outro — a encenação acabava.
 *
 * A sombra atravessava a fresta uma vez, em 2,1 segundos, com `both`, e
 * parava para sempre. Depois disso sobrava um fundo #050507 com uma linha
 * de texto, pelo tempo que o Mestre levasse para decidir. Em mesa isso são
 * minutos. Uma tela quase preta e completamente imóvel durante minutos não
 * é tensão: é uma tela que travou, e foi exatamente assim que o defeito foi
 * descrito.
 *
 * Então a espera passou a CONTAR ALGUMA COISA. As linhas abaixo trocam
 * devagar, e cada troca é prova viva de que o jogo não morreu — sem dizer
 * nada sobre o resultado, que continua sendo só do Mestre.
 *
 * Elas descrevem o corpo de quem está parado no escuro, que é a única coisa
 * que o jogador de fato sabe. Nenhuma delas insinua se ele foi visto: "O
 * mestre resolve testes e consequências segundo o sistema da mesa", e uma
 * frase que adiantasse o resultado tiraria dele a decisão.
 *
 * A última fica. Inventar uma quinta seria encher linguiça, e uma frase a
 * mais não faz a espera passar mais rápido.
 */

export const LINHAS_DA_ESPERA = Object.freeze([
  Object.freeze({ aos: 0, texto: 'Fique quieto.' }),
  Object.freeze({ aos: 14, texto: 'O joelho começa a doer. Não mexa.' }),
  Object.freeze({ aos: 32, texto: 'Dá para ouvir o próprio sangue.' }),
  Object.freeze({ aos: 58, texto: 'Ainda tem alguém lá fora.' }),
]);

/**
 * A frase desta altura da espera.
 *
 * Valor estranho cai na primeira linha em vez de devolver vazio: uma tela
 * sem texto nenhum é, de novo, a tela preta.
 */
export function linhaDaEspera(segundos) {
  const s = Number.isFinite(Number(segundos)) ? Number(segundos) : 0;
  let escolhida = LINHAS_DA_ESPERA[0];
  for (const linha of LINHAS_DA_ESPERA) if (s >= linha.aos) escolhida = linha;
  return escolhida.texto;
}
