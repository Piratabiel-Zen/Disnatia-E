/**
 * O SOM DA CASA
 *
 * A mesa tinha névoa, escuridão, caçada e vulto — tudo pelos olhos. Um
 * horror sem ouvido perde metade: o que assusta numa casa velha é o que
 * se ouve no cômodo ao lado.
 *
 * NADA DE ARQUIVO DE ÁUDIO
 *
 * Os sons são sintetizados no próprio navegador. Não é economia de
 * espaço: é que um arquivo precisa baixar, e um susto que chega meio
 * segundo depois do momento não é um susto. Sintetizado, o passo na
 * escada toca no instante em que o Mestre aperta, mesmo na internet dos
 * primos. E não há licença, nem pasta de mídia, nem mapa pesando mais.
 *
 * O preço é honesto: um rangido sintetizado não é a gravação de uma
 * porta de verdade. Para uma casa de madeira no escuro, com a cena já
 * montada pela imagem, ele resolve.
 *
 * TRÊS CAMADAS, E CADA UMA MANDA NUMA COISA
 *
 *   AMBIENTE  um leito contínuo por mapa (chuva, vento, o silêncio que
 *             não é silêncio). Entra e sai devagar — ambiente que começa
 *             de uma vez vira efeito sonoro.
 *   TOQUE     o que o Mestre dispara: passo, porta, batida, sussurro.
 *             Acontece uma vez e vai embora.
 *   TENSÃO    a caçada apertando. Não é um som novo: é o ambiente
 *             ficando mais alto e o coração entrando por baixo.
 */

export const AMBIENTES = Object.freeze([
  { id: 'silencio', nome: 'Silêncio', resumo: 'O ar parado da casa.' },
  { id: 'chuva', nome: 'Chuva', resumo: 'No telhado e nas janelas.' },
  { id: 'vento', nome: 'Vento', resumo: 'Entrando por onde não devia.' },
  { id: 'porao', nome: 'Porão', resumo: 'Gotejando, longe.' },
]);

export const TOQUES = Object.freeze([
  { id: 'passo', nome: 'Passos', resumo: 'Alguém andando no andar de cima.' },
  { id: 'porta', nome: 'Porta', resumo: 'Rangendo devagar.' },
  { id: 'batida', nome: 'Batida', resumo: 'Três batidas secas na madeira.' },
  { id: 'sussurro', nome: 'Sussurro', resumo: 'Perto demais do ouvido.' },
  { id: 'estalo', nome: 'Estalo', resumo: 'A casa se ajeitando.' },
]);

export const ehAmbiente = id => AMBIENTES.some(a => a.id === String(id));
export const ehToque = id => TOQUES.some(t => t.id === String(id));

/** O que o Mestre manda para a mesa quando escolhe um ambiente. */
export const ambientePara = id => ({
  ambiente: ehAmbiente(id) ? String(id) : 'silencio',
  mudouEm: Date.now(),
});

/**
 * O que ele manda quando dispara um toque.
 *
 * O carimbo serve para a tela saber que é um toque NOVO: dois passos
 * seguidos escrevem o mesmo `toque`, e sem o carimbo o segundo não
 * tocaria. Por isso ele é o identificador, não o enfeite.
 */
export const toquePara = id => ({
  toque: ehToque(id) ? String(id) : '',
  tocadoEm: Date.now(),
});

/**
 * O volume do ambiente conforme a caçada aperta.
 *
 * Sobe pouco no começo e muito no fim, igual à tensão que a tela já usa:
 * os últimos segundos têm de pesar mais que os primeiros. Nunca chega a
 * abafar o que o Mestre fala — é fundo, não trilha.
 */
export function volumeDoAmbiente(tensao = 0, base = 0.32) {
  const t = Math.max(0, Math.min(1, Number(tensao) || 0));
  return Math.min(0.62, base + (0.3 * t * t));
}

/**
 * O coração só entra no aperto de verdade.
 *
 * Batendo a caçada inteira, ele vira ruído de fundo e a pessoa para de
 * escutar — e aí, no momento em que deveria assustar, não assusta mais.
 */
export const COMECO_DO_CORACAO = 0.55;

export function coracao(tensao = 0) {
  const t = Math.max(0, Math.min(1, Number(tensao) || 0));
  if (t < COMECO_DO_CORACAO) return { batendo: false, porMinuto: 0, volume: 0 };
  const dentro = (t - COMECO_DO_CORACAO) / (1 - COMECO_DO_CORACAO);
  return {
    batendo: true,
    porMinuto: Math.round(62 + 58 * dentro),
    volume: 0.1 + 0.26 * dentro,
  };
}
