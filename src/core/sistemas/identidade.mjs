/**
 * A IDENTIDADE DE CADA SISTEMA
 *
 * O registro de sistemas já separa o que é REGRA — termos, dados, coleção
 * de fichas, abas, navegação. Este arquivo trata do que é APARÊNCIA, e os
 * dois ficam separados de propósito: mudar a cara de uma mesa não pode
 * mudar uma regra, e o pedido diz isso com todas as letras ("mudanças
 * visuais não alteram regras nem dados").
 *
 * A EXIGÊNCIA QUE MANDA AQUI: "a diferença deve ser perceptível mesmo em
 * escala de cinza."
 *
 * Isso descarta a saída fácil. Trocar o roxo da Dinastia E pelo âmbar do
 * CAIN é uma diferença de MATIZ, e matiz é a primeira coisa que some num
 * monitor ruim, numa impressão, num projetor de sala e nos olhos de quem
 * não distingue vermelho de verde — que é uma pessoa em doze. Uma
 * identidade que depende de matiz é uma identidade que algumas pessoas da
 * mesa simplesmente não recebem.
 *
 * Então cada sistema difere em pelo menos três eixos que sobrevivem ao
 * cinza:
 *
 *   CLARIDADE  — o fundo e a tinta têm luminâncias diferentes entre os
 *                sistemas, não só cores diferentes.
 *   LETRA      — famílias de desenho distinto (serifa alta versus
 *                monoespaçada), tamanho e espaçamento próprios.
 *   FORMA      — canto vivo ou arredondado, régua de espaçamento mais
 *                apertada ou mais larga, ordem das abas.
 *
 * A ordem das abas é a diferença mais forte de todas e não custa um pixel:
 * no Relatos do Macabro o cenário e as pistas vêm primeiro; na Dinastia E
 * o mapa e a ficha rápida. Quem abre as duas mesas vê duas coisas
 * diferentes antes de ler uma palavra.
 */

/* ═══════════════════════════════════════════════════════════════════
   LUMINÂNCIA

   A conta oficial (WCAG). Serve para provar no teste que a diferença
   entre dois sistemas sobrevive à perda de cor — é exatamente o que um
   monitor em escala de cinza faz.
   ═══════════════════════════════════════════════════════════════════ */

export function luminancia(hex) {
  const limpo = String(hex || '').replace('#', '');
  if (limpo.length !== 6) return 0;
  const canais = [0, 2, 4].map((i) => {
    const v = parseInt(limpo.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * canais[0] + 0.7152 * canais[1] + 0.0722 * canais[2];
}

/** O contraste entre duas cores, de 1 a 21. */
export function contraste(a, b) {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p);
  return +((x + 0.05) / (y + 0.05)).toFixed(2);
}

/* ═══════════════════════════════════════════════════════════════════
   AS IDENTIDADES
   ═══════════════════════════════════════════════════════════════════ */

export const IDENTIDADES = Object.freeze({
  /* DINASTIA E — fantasia sombria, acabamento rústico.
     Fundo quase preto com tinta clara e quente, serifa alta, canto vivo,
     régua folgada. O mapa e a ficha na frente. */
  'dinastia-e': Object.freeze({
    nome: 'Dinastia E',
    fundo: '#07050f',
    tinta: '#c8b8a0',
    realce: '#a855f7',
    letra: "'Cinzel', 'Crimson Text', Georgia, serif",
    letraCorpo: "'Crimson Text', Georgia, serif",
    escala: 1,
    entrelinha: 1.55,
    canto: '2px',
    regua: '14px',
    peso: 400,
    /* A frente da mesa: o que aparece primeiro na navegação. */
    ordemDasAbas: Object.freeze(['mapabatalha', 'fichas', 'session', 'livro', 'classes', 'cronicas']),
    /* Como as coisas se chamam na interface — não as regras, a moldura. */
    vozDosRotulos: 'heraldica',
  }),

  /* CAIN — terror investigativo. Dossiê, não grimório.
     Fundo MAIS CLARO que o da Dinastia E (papel sujo, não breu),
     monoespaçada para os rótulos, canto arredondado de pasta, régua
     apertada de formulário. As pistas e o arquivo na frente.
     
     O fundo começou em #15130f e subiu para #1e1b14 porque o teste de
     escala de cinza reprovou: a diferença de claridade para a Dinastia E
     era de 0,0047 e não dava para ver sem cor. Foi o desenho que cedeu,
     não o limiar do teste — um limiar afrouxado para o desenho passar não
     mede mais nada. */
  cain: Object.freeze({
    nome: 'CAIN',
    fundo: '#1e1b14',
    tinta: '#e8e2d2',
    realce: '#c9a961',
    letra: "'IBM Plex Mono', 'Courier New', monospace",
    letraCorpo: "'Crimson Text', Georgia, serif",
    escala: 0.94,
    entrelinha: 1.42,
    canto: '5px',
    regua: '9px',
    peso: 500,
    ordemDasAbas: Object.freeze(['documentos', 'mural', 'fichas', 'pecados', 'capitulos', 'mapamundi']),
    vozDosRotulos: 'arquivo',
  }),

  /* ONE SHOT TERROR (Relatos do Macabro) — arquivo investigativo de uma
     noite. O mais claro dos três e o mais apertado: ficha de ocorrência.
     Cenário e pistas na frente, como o pedido pede literalmente. */
  oneshot: Object.freeze({
    nome: 'Relatos do Macabro',
    fundo: '#2e2a26',
    tinta: '#f0ece4',
    realce: '#e8193c',
    letra: "'IBM Plex Mono', 'Courier New', monospace",
    letraCorpo: "'IBM Plex Mono', 'Courier New', monospace",
    escala: 0.9,
    entrelinha: 1.38,
    canto: '0px',
    regua: '7px',
    peso: 500,
    ordemDasAbas: Object.freeze(['cenarios', 'documentos', 'fichas', 'mapabatalha', 'session']),
    vozDosRotulos: 'ocorrencia',
  }),
});

export const IDENTIDADE_PADRAO = IDENTIDADES['dinastia-e'];

export function identidadeDe(sistemaId) {
  return IDENTIDADES[String(sistemaId || '')] || IDENTIDADE_PADRAO;
}

/**
 * Aplica a identidade como variáveis no `<html>`, com o id do sistema num
 * atributo para o CSS pendurar o que não cabe em variável.
 *
 * Variável de CSS e não classe por componente: assim uma tela nova herda
 * a identidade sem precisar saber que sistemas existem, que é a condição
 * para acrescentar Tormenta ou Ordem Paranormal escrevendo só mais uma
 * entrada aqui em cima.
 */
export function aplicarIdentidade(sistemaId, raiz) {
  const alvo = raiz || (typeof document !== 'undefined' ? document.documentElement : null);
  if (!alvo) return null;
  const i = identidadeDe(sistemaId);
  const vars = {
    '--sis-fundo': i.fundo,
    '--sis-tinta': i.tinta,
    '--sis-realce': i.realce,
    '--sis-letra': i.letra,
    '--sis-letra-corpo': i.letraCorpo,
    '--sis-escala': String(i.escala),
    '--sis-entrelinha': String(i.entrelinha),
    '--sis-canto': i.canto,
    '--sis-regua': i.regua,
    '--sis-peso': String(i.peso),
  };
  for (const [chave, valor] of Object.entries(vars)) alvo.style.setProperty(chave, valor);
  alvo.dataset.sistema = String(sistemaId || 'dinastia-e');
  return vars;
}

/**
 * A ordem das abas desta mesa. Abas que o sistema não nomeia vão para o
 * fim, na ordem que vieram — assim uma aba nova aparece em todo sistema
 * sem precisar ser cadastrada em cada um, só não ganha lugar de honra
 * sem alguém decidir.
 */
export function abasOrdenadas(sistemaId, abas = []) {
  const ordem = identidadeDe(sistemaId).ordemDasAbas;
  const posicao = id => {
    const onde = ordem.indexOf(String(id));
    return onde === -1 ? ordem.length : onde;
  };
  return [...abas].sort((a, b) => {
    const [pa, pb] = [posicao(a?.id ?? a), posicao(b?.id ?? b)];
    if (pa !== pb) return pa - pb;
    return abas.indexOf(a) - abas.indexOf(b);
  });
}

/**
 * Dois sistemas se distinguem em escala de cinza?
 *
 * A resposta não é "as cores são diferentes" — é "a CLARIDADE é
 * diferente, e além dela há pelo menos mais uma diferença que não é cor
 * nenhuma". Duas condições, não uma, porque claridade sozinha pode ser
 * sutil demais num projetor ruim e forma sozinha pode passar
 * despercebida numa tela pequena.
 */
export function distinguemNoCinza(a, b) {
  const [x, y] = [identidadeDe(a), identidadeDe(b)];
  const difDeClaridade = Math.abs(luminancia(x.fundo) - luminancia(y.fundo));
  const naoCor = [
    x.letra !== y.letra,
    x.canto !== y.canto,
    x.regua !== y.regua,
    x.escala !== y.escala,
    String(x.ordemDasAbas) !== String(y.ordemDasAbas),
  ].filter(Boolean).length;
  return {
    distinguem: difDeClaridade >= 0.005 && naoCor >= 2,
    difDeClaridade: +difDeClaridade.toFixed(4),
    diferencasQueNaoSaoCor: naoCor,
  };
}

/* ═══════════════════════════════════════════════════════════════════
   OS SISTEMAS QUE AINDA NÃO ENTRARAM

   O pedido manda preparar estrutura para Tormenta20, D&D, Ordem
   Paranormal e uma adaptação de Jujutsu Kaisen — e, na mesma frase, não
   publicar conteúdo de terceiros sem verificar as permissões.

   As duas coisas juntas significam exatamente isto: uma lista de ids
   reservados, com a licença de cada um marcada como NÃO VERIFICADA, e
   nenhuma regra, ficha, logotipo, personagem ou texto. Acrescentar o
   sistema depois é escrever o arquivo dele e a identidade aqui em cima —
   a estrutura já aceita, e é isso que "preparar estrutura" quer dizer
   sem virar publicação.

   O que já está cadastrado e vale a pena registrar por escrito, porque
   foi auditado: `dinastia-e` é autoral; `oneshot` é autoral; `cain` NÃO
   é — é obra de Tom Bloom, vendida pela CHASM. O que existe no site são
   nomes de coisas, resumos mecânicos escritos com as nossas palavras e
   sigilos desenhados por nós; o texto do livro fica no PDF do Mestre.
   Isso serve para mesa de amigos. Se o site um dia cobrar, o resumo
   mecânico das blasfêmias é a peça a rever primeiro.
   ═══════════════════════════════════════════════════════════════════ */

export const RESERVADOS = Object.freeze([
  Object.freeze({ id: 'tormenta20', nome: 'Tormenta20', licenca: 'nao-verificada' }),
  Object.freeze({ id: 'dnd', nome: 'D&D', licenca: 'nao-verificada', nota: 'edição a confirmar' }),
  Object.freeze({ id: 'ordem-paranormal', nome: 'Ordem Paranormal RPG', licenca: 'nao-verificada' }),
  Object.freeze({ id: 'jjk', nome: 'Adaptação de Jujutsu Kaisen', licenca: 'nao-verificada' }),
]);

/** Pode cadastrar este sistema? Enquanto a licença não for verificada, não
    — e a resposta diz por quê, para a tela não inventar o motivo. */
export function podeCadastrar(sistemaId) {
  if (IDENTIDADES[sistemaId]) return { pode: true };
  const reservado = RESERVADOS.find(r => r.id === sistemaId);
  if (reservado) {
    return {
      pode: false,
      motivo: `${reservado.nome} tem lugar reservado, mas a licença para este uso ainda não foi verificada. `
        + 'Até lá o site não publica regras, fichas, logotipos, personagens nem textos dele.',
    };
  }
  return { pode: false, motivo: 'Sistema desconhecido.' };
}
