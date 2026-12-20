/**
 * A CAMADA DE PERSEGUIÇÃO
 *
 * Não é um modo de jogo. É uma camada sobre a cena interativa que já
 * existe: o mapa, as câmeras, as fichas, o inventário e as regras de cada
 * sistema continuam valendo e nada aqui os substitui. O pedido diz isso
 * duas vezes, e a diferença é prática — um modo separado teria o seu
 * próprio estado de personagem, e aí a mesa teria duas verdades.
 *
 * AS QUATRO PROIBIÇÕES, que são o desenho inteiro:
 *
 *   1. SEM RELÓGIO. Nenhuma fase avança sozinha. Não há `setTimeout` que
 *      mude de fase, não há contagem regressiva, não há "você tem 10
 *      segundos". Quem avança é o mestre, quando ele quiser.
 *
 *   2. SEM PERSEGUIDOR AUTOMÁTICO. Não existe criatura com posição, rota
 *      ou decisão própria. A coisa está onde o mestre disser que está.
 *
 *   3. SEM DANO, MORTE OU PAVOR AUTOMÁTICOS. Esta camada nunca escreve
 *      numa ficha. Ela acende rotas e sinais; quem resolve teste e
 *      consequência é o mestre, pelo sistema da mesa. Se o sistema já tem
 *      Pavor, é o dele que vale — esta camada não tem Pavor nenhum.
 *
 *   4. NENHUM EFEITO ESCONDE A ESCOLHA. Nada aqui pode tapar um botão,
 *      interromper um clique ou fazer o jogador adivinhar onde clicar. É
 *      por isso que `rotasLegiveis` existe e é testada: a urgência se faz
 *      com som, luz e texto, nunca cobrindo o que precisa ser apertado.
 *
 * A referência de ritmo é Outlast — vulnerabilidade, som e escuro — e a
 * de exploração é Deep Sleep, com imagem estática e efeito pontual. Nada
 * de vídeo, renderização contínua ou partícula.
 */

/* ═══════════════════════════════════════════════════════════════════
   AS QUATRO FASES
   ═══════════════════════════════════════════════════════════════════ */

export const FASES = Object.freeze({
  EXPLORACAO: 'exploracao',
  SUSPEITA: 'suspeita',
  CACADA: 'cacada',
  RASTRO: 'rastro',
});

export const ORDEM_DAS_FASES = Object.freeze([
  FASES.EXPLORACAO, FASES.SUSPEITA, FASES.CACADA, FASES.RASTRO,
]);

/**
 * O que cada fase faz com a cena.
 *
 * `sinal` é o que a mesa percebe na troca — e vem SEMPRE em texto, além
 * do som. Som é equivalente opcional: quem joga sem áudio, ou com o
 * celular no silencioso, precisa receber a mesma informação. Uma mudança
 * de fase que só se ouve é uma mudança que metade da mesa não recebe.
 */
/*
  O SOM DE CADA FASE SAI DO VOCABULÁRIO QUE A MESA JÁ TEM.

  `ambiente` e `toque` são os nomes de `src/features/oneshot/som.mjs` —
  quatro ambientes (silencio, chuva, vento, porao) e cinco toques (passo,
  porta, batida, sussurro, estalo), todos sintetizados no navegador, sem
  arquivo de áudio. A primeira versão disto inventou nomes próprios
  ('ambiente', 'batida') e teria exigido um segundo motor de som para
  tocá-los. O pedido diz "reutilizando o áudio existente", e o motor que
  existe é bom: tudo entra e sai com rampa, e ele espera o primeiro gesto
  da pessoa, como o navegador exige.

  `tensao` vai de 0 a 1 e é o que o motor usa para subir o volume do
  ambiente e, acima de 0,55, começar o coração. Por isso a caçada está em
  0,8: é onde o coração entra. A suspeita fica em 0,45, logo ABAIXO do
  corte, de propósito — o coração batendo a cena inteira vira ruído de
  fundo e, na hora de assustar, não assusta mais.
*/
export const EFEITO_DA_FASE = Object.freeze({
  [FASES.EXPLORACAO]: Object.freeze({
    nome: 'Exploração',
    sinal: 'A casa está quieta.',
    ambiente: 'porao',
    toque: '',
    tensao: 0.15,
    /* Tudo clicável. É a cena interativa normal. */
    rotas: Object.freeze([]),
    luz: 'normal',
  }),
  [FASES.SUSPEITA]: Object.freeze({
    nome: 'Suspeita',
    /* O pedido pede exatamente isto: na suspeita, os passos no corredor
       PARAM. O silêncio é o sinal — e por isso ele precisa de uma linha
       escrita, senão quem está sem som não percebe nada.
       
       Nenhum `toque` aqui, e isso é a parte sutil: tocar 'passo' na
       suspeita seria tocar passos justamente na fase em que eles param.
       O que muda é o AMBIENTE, que cai para o silêncio. */
    sinal: 'Os passos no corredor pararam.',
    ambiente: 'silencio',
    toque: '',
    tensao: 0.45,
    rotas: Object.freeze([]),
    luz: 'baixa',
  }),
  [FASES.CACADA]: Object.freeze({
    nome: 'Caçada',
    sinal: 'A maçaneta se move.',
    ambiente: 'silencio',
    /* 'porta' é a porta rangendo devagar — que é o que uma maçaneta
       girando do outro lado faz. */
    toque: 'porta',
    tensao: 0.8,
    /* As três rotas ficam legíveis. Cada uma com risco ou custo
       diferente, em palavras — não em número, porque o número é do
       sistema da mesa e não desta camada. */
    rotas: Object.freeze(['fugir', 'esconder', 'ganhar-tempo']),
    luz: 'baixa',
  }),
  [FASES.RASTRO]: Object.freeze({
    nome: 'Rastro',
    sinal: 'Ficou o cheiro, e o que você escolheu fazer.',
    ambiente: 'vento',
    toque: 'estalo',
    tensao: 0.3,
    rotas: Object.freeze([]),
    luz: 'normal',
  }),
});

/* As três rotas da caçada. O custo é dito em palavras de propósito: cada
   mesa resolve pelo seu sistema, e um número aqui seria uma regra nova
   que ninguém pediu. */
export const ROTAS = Object.freeze({
  fugir: Object.freeze({
    nome: 'Fugir',
    custo: 'Rápido, e barulhento. Você sai daqui, mas ela sabe para onde.',
  }),
  esconder: Object.freeze({
    nome: 'Esconder-se',
    custo: 'Silencioso, e sem saída. Se ela olhar aqui, acabou.',
  }),
  'ganhar-tempo': Object.freeze({
    nome: 'Ganhar tempo',
    custo: 'Trancar, empilhar, improvisar. Custa alguma coisa que você carrega.',
  }),
});

/* ═══════════════════════════════════════════════════════════════════
   O ESTADO
   ═══════════════════════════════════════════════════════════════════ */

export function perseguicaoNova(cenaId = '') {
  return {
    cenaId: String(cenaId || ''),
    fase: FASES.EXPLORACAO,
    /* `correndo` separa "a camada está ligada" de "a fase é caçada". O
       mestre pausa sem trocar de tela: a fase continua, os efeitos param. */
    correndo: false,
    pausada: false,
    /* A fase anterior, para o reverter do menu secundário. UMA só: um
       histórico inteiro convida a desfazer a cena toda, e desfazer a cena
       toda é narrar de novo o que a mesa já viveu. */
    faseAnterior: '',
    /* O que a mesa escolheu. Isto NÃO é desfeito ao reverter a fase. */
    rotaEscolhida: '',
    em: 0,
  };
}

/** Ligar a camada. A cena continua a mesma; o que muda é a fase. */
export function comecar(estado, agora = Date.now()) {
  return {
    ...perseguicaoNova(estado?.cenaId),
    correndo: true,
    em: Number(agora) || 0,
  };
}

/**
 * Trocar de fase. SÓ PELA MÃO DO MESTRE.
 *
 * Não existe caminho automático para cá. Se um dia alguém quiser pôr um
 * relógio, vai ter que escrever o relógio — e o teste
 * `tests/perseguicao.test.mjs` reprova o arquivo que o fizer.
 */
export function trocarFase(estado, fase, agora = Date.now()) {
  if (!estado?.correndo) return estado;
  if (!ORDEM_DAS_FASES.includes(fase)) return estado;
  if (fase === estado.fase) return estado;
  return {
    ...estado,
    faseAnterior: estado.fase,
    fase,
    /* Trocar de fase sai da pausa: o mestre que avança está retomando. */
    pausada: false,
    em: Number(agora) || 0,
  };
}

export function avancarFase(estado, agora = Date.now()) {
  const onde = ORDEM_DAS_FASES.indexOf(estado?.fase);
  if (onde < 0 || onde === ORDEM_DAS_FASES.length - 1) return estado;
  return trocarFase(estado, ORDEM_DAS_FASES[onde + 1], agora);
}

/**
 * Reverter a última troca de fase.
 *
 * O pedido é explícito: "reverter a fase não desfaz inventário, dados ou
 * resultados". Então isto mexe em `fase` e em mais nada — a rota que a
 * mesa escolheu fica, o item que alguém pegou fica, o dado que rolou
 * fica. Reverter é para o mestre que trocou de fase cedo demais, não para
 * apagar o que a mesa viveu.
 */
export function reverterFase(estado, agora = Date.now()) {
  if (!estado?.faseAnterior) return estado;
  return {
    ...estado,
    fase: estado.faseAnterior,
    faseAnterior: '',
    em: Number(agora) || 0,
  };
}

/** Pausar e retomar, sem trocar de tela. */
export function pausar(estado, agora = Date.now()) {
  if (!estado?.correndo || estado.pausada) return estado;
  return { ...estado, pausada: true, em: Number(agora) || 0 };
}

export function retomar(estado, agora = Date.now()) {
  if (!estado?.correndo || !estado.pausada) return estado;
  return { ...estado, pausada: false, em: Number(agora) || 0 };
}

/**
 * Encerrar.
 *
 * "Encerrar cessa os efeitos e devolve a interação normal sem apagar o
 * resultado narrativo." Então `rotaEscolhida` ATRAVESSA o encerramento:
 * a mesa fugiu pela janela, e isso aconteceu — encerrar a camada não
 * desfaz a fuga, só para de piscar.
 */
export function encerrar(estado, agora = Date.now()) {
  return {
    ...perseguicaoNova(estado?.cenaId),
    rotaEscolhida: String(estado?.rotaEscolhida || ''),
    correndo: false,
    em: Number(agora) || 0,
  };
}

/** A mesa escolheu uma rota. Isto não resolve nada: só registra. */
export function escolherRota(estado, rota, agora = Date.now()) {
  if (!estado?.correndo || estado.pausada) return estado;
  if (!ROTAS[rota]) return estado;
  if (estado.fase !== FASES.CACADA) return estado;
  return { ...estado, rotaEscolhida: String(rota), em: Number(agora) || 0 };
}

/* ═══════════════════════════════════════════════════════════════════
   O QUE A TELA DESENHA
   ═══════════════════════════════════════════════════════════════════ */

/**
 * As rotas legíveis agora.
 *
 * O nome da função é a regra: LEGÍVEIS. Com a camada pausada elas somem,
 * porque a pausa para os efeitos — mas então a fase também não pede
 * escolha nenhuma, e ninguém fica diante de um botão que não responde.
 */
export function rotasLegiveis(estado) {
  if (!estado?.correndo || estado.pausada) return [];
  const efeito = EFEITO_DA_FASE[estado.fase];
  return (efeito?.rotas || []).map(id => ({ id, ...ROTAS[id] }));
}

/** O sinal da fase, em texto. Sempre existe, mesmo sem som. */
export function sinalDaFase(estado) {
  if (!estado?.correndo) return '';
  const efeito = EFEITO_DA_FASE[estado.fase];
  if (!efeito) return '';
  if (estado.pausada) return `${efeito.sinal} (pausado)`;
  return efeito.sinal;
}

/**
 * Quais áreas da cena respondem nesta fase.
 *
 * Cada fase escolhe o que está ativo, e é aqui que mora a parte delicada:
 * REDUZIR não é ESCONDER. Na caçada a cena fica mais apertada, mas as
 * áreas que a mesa precisa apertar continuam apertáveis. Uma fase que
 * desligasse tudo deixaria o jogador olhando uma imagem bonita sem nada
 * para fazer, que é o oposto de urgência: é impotência.
 */
export function areasAtivas(cena, estado) {
  const todas = cena?.areas || [];
  if (!estado?.correndo) return todas;
  if (estado.pausada) return todas;

  if (estado.fase === FASES.CACADA) {
    /* Na caçada, o que leva a algum lugar continua valendo — portas,
       armários, janelas. O que é só leitura (olhar de perto um retrato)
       sai: ninguém para para ler quando a maçaneta está girando. */
    return todas.filter(a => a.acao !== 'olhar' || a.naCacada === true);
  }
  return todas;
}

/**
 * O SOM DE AGORA.
 *
 * Cada tela da mesa calcula o próprio som a partir da fase sincronizada,
 * em vez de o mestre mandar o som por um canal à parte: a fase já viaja,
 * então mandar o som junto seria mandar a mesma informação duas vezes e
 * abrir a chance de as duas discordarem.
 *
 * `tocadoEm` é o instante da troca de fase, e serve de carimbo: o motor
 * descarta toque velho, então quem chega atrasado na cena pega o ambiente
 * que está valendo sem levar na cara a batida que já tocou.
 *
 * Pausado, o ambiente continua e o toque não. A pausa é o mestre pensando,
 * não a casa ficando quieta — cortar o som na pausa avisaria a mesa de que
 * alguém está mexendo nos controles.
 */
export function somDaFase(estado, { silenciado = false, ambienteDaCena = '' } = {}) {
  if (!estado?.correndo || silenciado) {
    return { ligado: false, ambiente: 'silencio', toque: '', tocadoEm: 0, tensao: 0 };
  }
  const efeito = EFEITO_DA_FASE[estado.fase] || EFEITO_DA_FASE[FASES.EXPLORACAO];
  return {
    ligado: true,
    /* A cena pode ter um ambiente próprio, e ele vale na exploração: um
       pátio na chuva não vira porão porque a camada ligou. Nas fases de
       aperto, quem manda é a fase. */
    ambiente: (estado.fase === FASES.EXPLORACAO && ambienteDaCena)
      ? String(ambienteDaCena) : efeito.ambiente,
    toque: estado.pausada ? '' : (efeito.toque || ''),
    tocadoEm: Number(estado.em) || 0,
    tensao: efeito.tensao,
  };
}

/**
 * O resultado narrativo que sobrevive a tudo.
 *
 * Existe para a tela conseguir dizer, depois que a camada encerrou, o que
 * a mesa fez — sem ler o estado da perseguição, que já foi zerado.
 */
export function resultadoNarrativo(estado) {
  const rota = ROTAS[estado?.rotaEscolhida];
  if (!rota) return '';
  return `A mesa escolheu: ${rota.nome}.`;
}
