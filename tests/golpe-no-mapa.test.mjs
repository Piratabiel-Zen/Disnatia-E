/**
 * O GOLPE NO MAPA: O QUE ELE NÃO PODE FAZER
 *
 * Este arquivo guarda as fronteiras do componente que desenha o golpe. Ele
 * lê o código em vez de montá-lo, porque as garantias que importam aqui
 * são sobre o que o componente NÃO faz — e isso se vê na fonte.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const jsx = readFileSync(new URL('../src/experience/GolpeNoMapa.jsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/experience/golpe-no-mapa.css', import.meta.url), 'utf8');
const mapa = readFileSync(new URL('../src/features/mapa-batalha/BattleMapPage.jsx', import.meta.url), 'utf8');
const semComentarios = t => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/[^\n]*/gm, '');

/* ═══════════ A ANIMAÇÃO NÃO MEXE NO JOGO ═══════════ */

test('o componente não grava nada em lugar nenhum', () => {
  /* "A animação não calcula nem aplica dano." Se ele falhar, sumir ou
     nunca montar, o jogo segue idêntico — e isso só é verdade enquanto
     ele for somente leitura. */
  const fonte = semComentarios(jsx);
  for (const escrita of ['setDoc', 'addDoc', 'updateDoc', 'deleteDoc', 'runTransaction', 'writeBatch']) {
    assert.ok(!fonte.includes(escrita), `${escrita} apareceu: o componente virou escritor`);
  }
  assert.ok(fonte.includes('onSnapshot'), 'ele precisa ler, e só');
});

test('ele não inventa canal novo', () => {
  /* "Não invente uma nova camada de sincronização se o fluxo atual já
     resolve isso." Os dois canais existiam antes dele. */
  const fonte = semComentarios(jsx);
  const colecoes = [...fonte.matchAll(/col\('([a-z_]+)'\)/g)].map(m => m[1]);
  assert.deepEqual([...new Set(colecoes)].sort(), ['combat_action_events', 'public_dice_events']);
});

/* ═══════════ NÃO DUPLICAR ═══════════ */

test('quem reconecta não assiste ao combate inteiro de uma vez', () => {
  /* O primeiro snapshot traz o que JÁ está no banco. Sem marcá-lo como
     visto, reconectar dispararia todos os golpes guardados em sequência. */
  const fonte = semComentarios(jsx);
  assert.match(fonte, /primeiraAcao/, 'falta a guarda do primeiro snapshot das ações');
  assert.match(fonte, /primeiroDado/, 'falta a guarda do primeiro snapshot dos dados');
  assert.match(fonte, /jaMostrados\.current\.add\(`visto:\$\{d\.id\}`\)/);
});

test('a mesma dupla nunca toca duas vezes', () => {
  /* As duas metades chegam separadas e podem formar o mesmo par de novo.
     Por isso a chave é da DUPLA, não de cada evento. */
  assert.match(semComentarios(jsx), /chaveDoGolpe\(acao, rolagem\)/);
  assert.match(semComentarios(jsx), /jaMostrados\.current\.has\(chave\)/);
});

test('a lista de vistos não cresce para sempre', () => {
  /* Numa sessão de quatro horas isso vazaria memória até a aba travar. */
  assert.match(semComentarios(jsx), /jaMostrados\.current\.size > \d+/);
});

/* ═══════════ O CUSTO ═══════════ */

test('um golpe por vez', () => {
  /* O pedido manda limitar simultâneos. Aqui também é desenho: dois
     golpes sobrepostos não são duas cenas, são borrão. */
  assert.match(semComentarios(jsx), /const \[cena, setCena\] = useState\(VAZIO\)/,
    'um estado só = uma cena só');
});

test('sem golpe, nenhum nó e nenhuma animação viva', () => {
  /* "Não manter efeitos ativos em telas fechadas." */
  assert.match(semComentarios(jsx), /if \(!ligado \|\| !cena\.chave \|\| !moldura\) return null;/);
});

test('o componente é carregado sob demanda', () => {
  /* "Carregue efeitos pesados sob demanda." Quem nunca usa habilidade
     nunca baixa este pedaço. */
  assert.match(mapa, /React\.lazy\(\(\) => import\('\.\.\/\.\.\/experience\/GolpeNoMapa\.jsx'\)\)/);
  assert.match(mapa, /<React\.Suspense fallback=\{null\}>/);
});

test('só transform e opacity animam, e nada tem filtro', () => {
  /* Medido neste projeto: a existência de um filtro num elemento animado
     custa mais que o raio dele. E esta tela roda em celular. */
  const limpo = semComentarios(css);
  assert.ok(!/filter\s*:/.test(limpo), 'filtro numa folha que anima o tempo todo');
  assert.ok(!/backdrop-filter/.test(limpo));
  /*
    Extrair @keyframes CONTANDO CHAVES, e não com um regex solto.

    A primeira versão usava `[\s\S]*?\n\}` e atravessava o bloco quando os
    quadros estavam numa linha só, pegando a regra seguinte junto. Ela
    acusou "animation animando", que é uma frase que nem faz sentido — o
    sinal de que o teste estava errado, não o CSS.
  */
  const blocosDeQuadro = [];
  for (let i = limpo.indexOf('@keyframes'); i !== -1; i = limpo.indexOf('@keyframes', i + 1)) {
    const abre = limpo.indexOf('{', i);
    let nivel = 0, fim = abre;
    for (let j = abre; j < limpo.length; j++) {
      if (limpo[j] === '{') nivel++;
      else if (limpo[j] === '}') { nivel--; if (nivel === 0) { fim = j; break; } }
    }
    blocosDeQuadro.push(limpo.slice(abre, fim));
  }
  assert.ok(blocosDeQuadro.length >= 5, `só achei ${blocosDeQuadro.length} blocos de quadro`);
  for (const quadro of blocosDeQuadro) {
    for (const [, p] of quadro.matchAll(/[{;]\s*([a-z-]+)\s*:/g)) {
      assert.ok(['transform', 'opacity', '--golpe-x', '--golpe-y'].includes(p),
        `"${p}" animando: só transform e opacity são de graça na GPU`);
    }
  }
});

/* ═══════════ O NÚMERO ═══════════ */

test('o número é o dado que caiu, e não uma conta nova', () => {
  /*
    O componente não calcula dano, PV nem nada de jogo — e o número é
    exatamente o ponto onde essa fronteira seria atravessada sem ninguém
    perceber. Ele mostra o valor que a mesa VIU cair.
  */
  const fonte = semComentarios(jsx);
  assert.match(fonte, /className="gnm-numero"[^]*?\{valorDoDado\}/,
    'o número desenhado tem de ser o valor do dado');
  for (const proibido of ['dano', 'damage', 'hp', 'vigor']) {
    assert.ok(!new RegExp(`\\b${proibido}\\b`, 'i').test(fonte),
      `"${proibido}" apareceu: a apresentação começou a decidir coisa de jogo`);
  }
});

test('o número aparece TAMBÉM na falha, e sai diferente', () => {
  /*
    A curva da falha já distinguia "passei raspando" de "nem perto", e a
    diferença era invisível: a falha não desenhava número nenhum. Agora
    desenha — em outro peso e sem brilho, para ninguém confundir com
    acerto.
  */
  const fonte = semComentarios(jsx);
  /*
    O número não pode morar DENTRO do bloco que só o acerto desenha.

    A primeira versão desta checagem procurava a primeira ocorrência de
    "acertou !== false" no arquivo — e caía no aviso do contato, lá em
    cima, muito antes do bloco. Com isso ela aprovava o número preso ao
    acerto: o teste existia e não pegava nada. Agora ela procura o
    CONDICIONAL exato, e cobra que ele tenha fechado antes do número.
  */
  const abre = fonte.indexOf('{acertou !== false && (');
  const onde = fonte.indexOf('gnm-numero');
  assert.ok(abre > 0 && onde > 0, 'não achei o bloco do acerto ou o número');
  if (onde > abre) {
    assert.ok(fonte.slice(abre, onde).includes(')}'),
      'o número está preso ao bloco que só o acerto desenha: a falha volta a não mostrar nada');
  }

  const limpo = semComentarios(css);
  const bloco = limpo.slice(
    limpo.indexOf('.gnm[data-acertou="nao"] .gnm-numero b{'),
    limpo.indexOf('}', limpo.indexOf('.gnm[data-acertou="nao"] .gnm-numero b{')),
  );
  assert.ok(bloco.length > 0, 'falta a regra da falha');
  assert.match(bloco, /font-weight:\s*400/, 'a falha tem de vir em outro peso');
  /* "Sem brilho" não é "sem sombra": um contorno de 1px é contraste. O
     que não pode é o halo colorido do acerto. */
  assert.ok(!/text-shadow:[^;]*color-mix/.test(bloco), 'a falha não pode brilhar na cor da habilidade');
});

test('o número para no quadro final em transform:none', () => {
  /*
    Com `both` o elemento guarda o último quadro para sempre, e um
    transform diferente de `none` faz dele o bloco de referência de todo
    `position:fixed` que cair dentro. O defeito aparece longe — rolando a
    página, ou num modal junto da borda —, então ele é barrado aqui.
  */
  const limpo = semComentarios(css);
  for (const nome of ['gnmNumero', 'gnmNumeroFalho']) {
    const i = limpo.indexOf(`@keyframes ${nome}{`);
    assert.ok(i > 0, `faltou ${nome}`);
    const abre = limpo.indexOf('{', i);
    let nivel = 0, fim = abre;
    for (let j = abre; j < limpo.length; j++) {
      if (limpo[j] === '{') nivel++;
      else if (limpo[j] === '}') { nivel--; if (nivel === 0) { fim = j; break; } }
    }
    const quadros = limpo.slice(abre, fim);
    const ultimo = quadros.slice(quadros.lastIndexOf('100%'));
    assert.match(ultimo, /transform:none/, `${nome} termina com transform diferente de none`);
    assert.ok(!/scale\(1\)/.test(ultimo), `${nome} termina em scale(1) em vez de none`);
  }
});

test('sem movimento o número continua LEGÍVEL, não só parado', () => {
  /*
    `animation:none` sozinho é a armadilha: com `both` o elemento fica
    congelado no PRIMEIRO quadro, que aqui é opacidade 0. Quem pediu
    menos movimento ficaria sem o número — justamente o que resta de
    informação quando nada mais se mexe.
  */
  const limpo = semComentarios(css);
  const i = limpo.indexOf('html[data-motion="reduced"] .gnm .gnm-numero b');
  assert.ok(i > 0, 'falta a regra do número com movimento reduzido');
  const bloco = limpo.slice(limpo.indexOf('{', i), limpo.indexOf('}', i));
  assert.match(bloco, /opacity:1/, 'o número tem de ficar com opacidade cheia, parado');
  /* E o caminho da falha repetido, senão a regra com um atributo a mais
     vence calada — a especificidade já mordeu quatro vezes neste projeto. */
  assert.match(limpo, /html\[data-motion="reduced"\] \.gnm\[data-acertou="nao"\] \.gnm-numero b/);
  /* O que sobra só pode apagar: nada de deslocar. */
  const quadro = limpo.slice(limpo.indexOf('@keyframes gnmNumeroParado'));
  const corpo = quadro.slice(0, quadro.indexOf('}', quadro.indexOf('{')) + 1);
  assert.ok(!/transform/.test(corpo), 'a animação que sobra não pode mexer em transform');
});

/* ═══════════ DOIS REGISTROS DE TEMPO ═══════════ */

test('a cena dura o que o modelo diz, não um número cravado na mão', () => {
  /*
    Antes a saída era `2400` fixo, e o vigésimo golpe custava o mesmo que
    o primeiro. Com a duração vindo de `duracaoDoGolpe`, encurtar a
    repetição encurta a cena de verdade — e não sobra um relógio para
    sair de sincronia com o outro.
  */
  const fonte = semComentarios(jsx);
  assert.match(fonte, /duracaoDoGolpe\(\{[^}]*curto: ritmo === 'curto'/);
  assert.match(fonte, /ritmoDoGolpe\(acao, \{ absurdo: absurdoAgora \}\)/);
  assert.ok(!/setTimeout\(\(\) => setCena\(VAZIO\), 2400\)/.test(fonte),
    'a saída voltou a ser um número cravado');
});

test('um compasso só governa a folha e o componente', () => {
  /* Duas contagens separadas sairiam de sincronia no primeiro ajuste, e
     o defeito apareceria como a cena sumindo no meio do próprio quadro. */
  const limpo = semComentarios(css);
  const animacoes = [...limpo.matchAll(/animation(?:-duration|-delay)?:(?!none)[^;}]+/g)]
    .map(m => m[0])
    /* A reação do ALVO fica de fora, e não por esquecimento: ela mora no
       token, que é irmão da cena e não filho dela — a variável do
       compasso não chega lá. O recuo é curto o bastante para caber
       mesmo na versão encurtada. */
    .filter(a => !/gnmLevarGolpe|gnmEsquivar/.test(a));
  assert.ok(animacoes.length >= 8, `só achei ${animacoes.length} tempos para conferir`);
  for (const a of animacoes) {
    assert.match(a, /var\(--ritmo/, `tempo fora do compasso: ${a.slice(0, 70)}`);
  }
  assert.match(semComentarios(jsx), /'--ritmo': cena\.ritmo === 'curto' \? RITMO_CURTO : 1/);
});

/* ═══════════ NÃO ATRAPALHAR ═══════════ */

test('o golpe nunca engole um clique', () => {
  /* "O terror não pode impedir o clique", e um golpe muito menos: ele
     acontece no meio da cena, sobre os tokens que a mesa está usando. */
  assert.match(semComentarios(css), /\.gnm\{[^}]*pointer-events:none/);
  assert.match(semComentarios(css), /\.gnm > \*\{position:absolute;pointer-events:none\}/);
});

test('o mapa inteiro não repinta por causa do golpe', () => {
  assert.match(semComentarios(css), /\.gnm\{[^}]*contain:layout style/);
});

/* ═══════════ MOVIMENTO REDUZIDO ═══════════ */

test('quem pede menos movimento consegue parar o golpe', () => {
  /*
    A ARMADILHA DE ESPECIFICIDADE, pela terceira vez neste projeto.

    A regra que LIGA a animação tem duas classes e um atributo. Uma regra
    de parar com menos especificidade perde calada, e quem pediu menos
    movimento vê o golpe inteiro assim mesmo.
  */
  const limpo = semComentarios(css);
  assert.match(limpo, /html\[data-motion="reduced"\] \.gnm\[data-acertou="nao"\] \.gnm-lanca/,
    'a regra de parar precisa repetir o caminho da regra que liga');
  assert.match(limpo, /html\[data-motion="reduced"\] \[data-token-id\]\[data-golpe\]\{animation:none\}/);
});

test('sem movimento o golpe ainda é visto acontecer', () => {
  /* `animation:none` sozinho deixaria tudo no estado inicial do `both`,
     que é opacity 0: quem pediu menos movimento simplesmente não saberia
     que foi atingido. */
  const limpo = semComentarios(css);
  const i = limpo.indexOf('html[data-motion="reduced"] .gnm .gnm-lanca{');
  assert.ok(i > 0);
  const bloco = limpo.slice(i, limpo.indexOf('}', i));
  assert.match(bloco, /opacity:\.8\d/, 'a lança tem de ficar visível, parada');
});

/* ═══════════ A REAÇÃO DO ALVO ═══════════ */

test('o recuo convive com o transform inline do token', () => {
  /*
    Estilo inline ganha de folha. Uma animação de `transform` na CSS
    perderia calada do `translate(-50%,-50%)` que o token já tem — e o
    alvo ficaria parado enquanto o mundo explode em volta dele.

    Por variável, as duas coisas convivem. E as variáveis precisam ser
    registradas com `@property`, senão não interpolam: um token que
    teletransporta 20px não lê como impacto, lê como defeito.
  */
  assert.match(mapa, /translate\(-50%, -50%\) translate\(var\(--golpe-x, 0px\), var\(--golpe-y, 0px\)\)/);
  assert.match(css, /@property --golpe-x\{syntax:'<length>'/);
  assert.match(css, /@property --golpe-y\{syntax:'<length>'/);
});

test('o alvo reage na direção do golpe, e desvia de lado no erro', () => {
  /* "Reação direcional do alvo." Sem direção o impacto vira uma explosão
     redonda que não diz de onde veio. */
  const limpo = semComentarios(css);
  assert.match(limpo, /\[data-golpe="atingido"\]\{[^}]*gnmLevarGolpe/);
  assert.match(limpo, /\[data-golpe="esquivou"\]\{[^}]*gnmEsquivar/);
  assert.match(limpo, /@keyframes gnmLevarGolpe\{[\s\S]*?--golpe-x:var\(--empurrao-x\)/);
  assert.match(limpo, /@keyframes gnmEsquivar\{[\s\S]*?--golpe-x:var\(--lado-x\)/);
});

test('a marca do golpe sai sozinha do token', () => {
  /* Estado preso faria o token ficar marcado para sempre, e o próximo
     golpe não reanimaria. */
  assert.match(mapa, /setTokenAtingido\(null\)/);
});

test('a moldura é observada, não medida uma vez', () => {
  /* Tela cheia e zoom mudam o tamanho do mapa. Um golpe calculado com a
     moldura velha sai fora do lugar. */
  assert.match(mapa, /new ResizeObserver\(medir\)/);
  assert.match(mapa, /observador\.disconnect\(\)/);
});

/* ═══════════ SEM ALVO, NADA QUEBRA ═══════════ */

test('habilidade sem alvo não quebra nem desenha', () => {
  /* Acontece sempre que ninguém selecionou um token. O anúncio de
     habilidade que já existia continua dando conta sozinho. */
  assert.match(semComentarios(jsx), /if \(!de \|\| !para\) return null;/);
});
