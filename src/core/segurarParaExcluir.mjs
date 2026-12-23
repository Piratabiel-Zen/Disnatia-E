/**
 * SEGURAR PARA EXCLUIR: A MÁQUINA, SEM TELA
 *
 * ═══════════════════════════════════════════════════════════════════
 * POR QUE ISTO EXISTE
 * ═══════════════════════════════════════════════════════════════════
 *
 * O site tinha dois `✕` lado a lado fazendo coisas opostas: um fechava o
 * painel, o outro apagava conteúdo do banco para sempre. O mesmo glifo, o
 * mesmo tamanho, a mesma cor em metade dos casos. Era o defeito esperando
 * acontecer, e a confusão foi o que motivou esta mudança inteira.
 *
 * A resposta aprovada pelo Gabriel: o botão de apagar passa a EXIGIR QUE
 * SEGURE, e enche de vermelho de baixo para cima enquanto o dedo está lá
 * — "como se estivesse enchendo uma garrafa". O tempo escolhido foi o
 * LONGO, 1,2 segundo. As outras duas opções do protótipo (0,55s e 0,8s)
 * foram vistas e descartadas por ele; ficam aqui só como registro de que
 * o número não foi inventado.
 *
 * ═══════════════════════════════════════════════════════════════════
 * O QUE MORA NESTE ARQUIVO E O QUE NÃO MORA
 * ═══════════════════════════════════════════════════════════════════
 *
 * Aqui mora a MÁQUINA: quem pode começar, o que cancela, quanto tempo a
 * drenagem leva, e a garantia de que a exclusão dispara UMA VEZ SÓ. Tudo
 * puro, sem `document`, sem `window`, sem timer — para `node --test`
 * poder cobrar cada garantia sem abrir navegador.
 *
 * A aparência mora em `segurarParaExcluir.css`; a ligação com o dedo e
 * com o teclado mora em `BotaoSegurarParaExcluir.jsx`.
 *
 * A razão de separar não é elegância. A garantia que mais importa — "soltar
 * antes do fim NÃO apaga" — é uma regra de estado, não de pixel, e teste de
 * navegador é caro demais para ser o único lugar onde ela é cobrada.
 */

/** O tempo que o Gabriel escolheu, em milissegundos. */
export const DURACAO_PADRAO = 1200;

/** As três opções que foram à tela antes da escolha. Registro, não uso. */
export const TEMPOS_OFERECIDOS = Object.freeze({ curto: 550, medio: 800, longo: 1200 });

/** Quanto o botão cresce enquanto enche. 4,5%: perceptível sem empurrar
 *  a linha vizinha numa lista apertada. */
export const EXPANSAO = 1.045;

/**
 * O piso da drenagem, em segundos.
 *
 * Desistir tem de PARECER imediato. Sem piso, um toque de 20ms drenaria em
 * 6ms e viraria um pisca-pisca; com piso alto demais, o botão parece
 * travado depois que o dedo já saiu. 0,12s é curto o bastante para ler
 * como "soltou" e longo o bastante para não piscar.
 */
export const MINIMO_PARA_DRENAR = 0.12;

/** A fração da drenagem em relação ao que encheu. Drenar é sempre MAIS
 *  RÁPIDO do que encher: o vermelho sobe devagar porque é um aviso, e
 *  desce depressa porque não é aviso nenhum. */
export const PROPORCAO_DA_DRENAGEM = 0.3;

/** Abaixo disto o dedo nem chegou a encostar de verdade: não vale avisar
 *  "soltou antes", porque não houve intenção nenhuma para desfazer. */
export const TOQUE_SEM_INTENCAO = 0.08;

export const PARADO = 'parado';
export const ENCHENDO = 'enchendo';
export const DRENANDO = 'drenando';
export const FEITO = 'feito';

export const ESTADO_INICIAL = Object.freeze({
  fase: PARADO,
  comecouEm: 0,
  duracao: DURACAO_PADRAO,
  /* Em SEGUNDOS, porque vai direto para `transition-duration` no CSS. */
  drenar: MINIMO_PARA_DRENAR,
  /* Quantas vezes a exclusão foi de fato disparada. É o contador que o
     teste cobra: tem de ser 0 em toda desistência e exatamente 1 no fim. */
  disparos: 0,
  /* "Soltou antes. Nada foi apagado." — só quando houve intenção. */
  avisarQueSoltou: false,
});

/**
 * Esta tecla começa a segurar?
 *
 * Espaço e Enter, e `repeat` nunca. Sem a guarda do `repeat`, o teclado
 * dispara `keydown` dezenas de vezes por segundo enquanto a tecla está
 * baixa: cada repetição reiniciaria o enchimento do zero e o botão nunca
 * chegaria ao fim. Quem navega por teclado simplesmente não conseguiria
 * apagar nada, e ficaria sem saber por quê.
 */
export function teclaQueSegura(key, repeat = false) {
  if (repeat) return false;
  return key === ' ' || key === 'Spacebar' || key === 'Enter';
}

/**
 * Quanto do caminho foi percorrido, de 0 a 1.
 *
 * Nunca passa de 1 nem desce de 0: relógio do sistema pode andar para trás
 * (troca de aba, suspensão do aparelho), e uma fração negativa viraria uma
 * `transition-duration` negativa, que o navegador descarta em silêncio —
 * e aí a barra sumiria de uma vez em vez de drenar.
 */
export function fracaoCheia(decorrido, duracao = DURACAO_PADRAO) {
  const d = Number(duracao);
  if (!Number.isFinite(d) || d <= 0) return 1;
  const t = Number(decorrido);
  if (!Number.isFinite(t)) return 0;
  return Math.max(0, Math.min(1, t / d));
}

/**
 * Quanto tempo a drenagem leva, em segundos.
 *
 * Proporcional ao quanto encheu: largar no finzinho escorre de cima a
 * baixo, largar no começo some na hora. É isso que faz o botão parecer
 * líquido e não uma barra de progresso.
 */
export function tempoParaDrenar(decorrido, duracao = DURACAO_PADRAO) {
  const quanto = fracaoCheia(decorrido, duracao);
  return Math.max(MINIMO_PARA_DRENAR, quanto * PROPORCAO_DA_DRENAGEM);
}

/**
 * O próximo estado, dado um evento.
 *
 * Os eventos são quatro: `pressionar` (o dedo), `tecla` (o teclado),
 * `soltar` (tudo que cancela — soltar, sair de cima, perder o foco,
 * cancelamento do navegador) e `completar` (o relógio chegou ao fim).
 *
 * A regra que segura a garantia inteira: `completar` só conta quando a
 * fase é `enchendo`. Um relógio que dispara depois do dedo sair não apaga
 * nada, mesmo que alguém esqueça de limpar o `setTimeout`.
 */
export function proximoEstado(estado = ESTADO_INICIAL, evento = {}) {
  const atual = estado || ESTADO_INICIAL;
  const tipo = evento?.tipo;
  const agora = Number(evento?.agora) || 0;

  if (tipo === 'pressionar' || tipo === 'tecla') {
    /* Já está enchendo: ignorar. Dois dedos no mesmo botão, ou o teclado
       repetindo, não podem reiniciar a contagem. */
    if (atual.fase === ENCHENDO) return atual;
    if (tipo === 'tecla' && !teclaQueSegura(evento.key, evento.repeat)) return atual;
    const duracao = Number(evento.duracao) > 0 ? Number(evento.duracao) : atual.duracao;
    return Object.freeze({
      ...atual,
      fase: ENCHENDO,
      comecouEm: agora,
      duracao,
      avisarQueSoltou: false,
    });
  }

  if (tipo === 'soltar') {
    if (atual.fase !== ENCHENDO) return atual;
    const decorrido = agora - atual.comecouEm;
    return Object.freeze({
      ...atual,
      fase: DRENANDO,
      drenar: tempoParaDrenar(decorrido, atual.duracao),
      avisarQueSoltou: fracaoCheia(decorrido, atual.duracao) > TOQUE_SEM_INTENCAO,
    });
  }

  if (tipo === 'completar') {
    /* AQUI mora a garantia. Fora de `enchendo`, completar não é nada. */
    if (atual.fase !== ENCHENDO) return atual;
    return Object.freeze({
      ...atual,
      fase: FEITO,
      drenar: MINIMO_PARA_DRENAR,
      disparos: atual.disparos + 1,
      avisarQueSoltou: false,
    });
  }

  if (tipo === 'assentou') {
    /* O assentar acabou: o botão volta a ser um botão. */
    if (atual.fase !== FEITO) return atual;
    return Object.freeze({ ...atual, fase: PARADO, comecouEm: 0 });
  }

  return atual;
}

/**
 * O que o CSS precisa saber, pronto para virar atributo e variável.
 *
 * O componente não faz conta no meio da animação: ele lê daqui. Mesma
 * ideia de `medidasDoGolpe` em `experience/golpe.mjs`.
 */
export function marcasDoBotao(estado = ESTADO_INICIAL) {
  const atual = estado || ESTADO_INICIAL;
  return Object.freeze({
    enchendo: atual.fase === ENCHENDO ? 'sim' : 'nao',
    feito: atual.fase === FEITO ? 'sim' : 'nao',
    /* `--tempo` governa a subida; `--drenar`, a descida. Duas variáveis
       separadas porque elas nunca valem a mesma coisa. */
    '--tempo': `${atual.duracao}ms`,
    '--drenar': `${Number(atual.drenar.toFixed(3))}s`,
  });
}
