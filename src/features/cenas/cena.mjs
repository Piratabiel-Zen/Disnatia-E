/**
 * A CENA INTERATIVA — O MIOLO, SEM TELA
 *
 * Tudo aqui é função pura: entra um estado, sai um estado. Nada de React,
 * nada de Firebase. É o que dá para testar sem abrir navegador, e é onde
 * moram as três contas que erram fácil:
 *
 *   1. ONDE O PONTO ESTÁ. Guardado em por cento da IMAGEM, nunca em pixel
 *      da tela. O mapa abre em 1440, o jogador abre em 1080, o mestre dá
 *      zoom de 300% e põe em tela cheia: o ponto tem que continuar na
 *      maçaneta. Pixel não sobrevive a nada disso; por cento sobrevive a
 *      tudo. A conta que falta é a da moldura — a imagem deitada numa
 *      caixa em pé sobra barra preta em cima e embaixo, e um clique na
 *      barra preta não é um clique na imagem.
 *
 *   2. QUEM VÊ. O ponto e o resultado têm públicos separados. Dá para o
 *      jogador ver a porta e não ver o que saiu dela, e dá para um ver o
 *      ponto que os outros não veem. "Esconder o botão" não é autorizar:
 *      isto aqui decide o que DESENHAR, e a regra do banco decide o que
 *      PODE. As duas contas são a mesma, escritas duas vezes de propósito.
 *
 *   3. QUEM PEGOU. Um item sai uma vez. Dois cliques no mesmo segundo,
 *      dois jogadores na mesma porta, um recarregando a página no meio:
 *      o registro de quem pegou é a única verdade, e ele é escrito antes
 *      de o item sumir da cena — nunca depois.
 */

/* Quantas áreas cabem numa cena. Não é limite de banco: é limite de
   mestre. Passou disso, a cena virou um caça-palavras. */
export const MAXIMO_DE_AREAS = 40;

/* O que uma área faz quando clicada. */
export const ACOES = {
  OLHAR: 'olhar',        /* mostra texto e/ou uma imagem de perto */
  PEGAR: 'pegar',        /* entrega um item a quem tem direito */
  ABRIR_CENA: 'abrir',   /* leva para outra cena */
  TROCAR_MAPA: 'mapa',   /* troca o mapa da mesa — só pelo gatilho do mestre */
  FALAR: 'falar',        /* apresenta um NPC (fase 3) */
};

/* Quem pode ver uma coisa. */
export const PUBLICO = {
  TODOS: 'todos',
  NINGUEM: 'ninguem',
  ESCOLHIDOS: 'escolhidos',
};

/* Quando a área pode ser usada. */
export const LIBERACAO = {
  LIVRE: 'livre',           /* o jogador clica quando quiser */
  PELO_MESTRE: 'mestre',    /* só depois que o mestre liberar */
};

/* ═══════════════════════════════════════════════════════════════════
   A MOLDURA

   `object-fit: contain` põe a imagem inteira dentro da caixa e sobra
   espaço de um lado só: barra em cima e embaixo se a imagem for mais
   deitada que a caixa, nas laterais se for o contrário. Esse espaço não
   é imagem. Um clique nele não é um clique em lugar nenhum da cena, e
   tratá-lo como se fosse põe o ponto deslocado — que foi exatamente o
   erro que fez os pontos "andarem" quando a janela mudava de forma.
   ═══════════════════════════════════════════════════════════════════ */
export function areaDaImagem({ quadroL, quadroA, imagemL, imagemA }) {
  if (!quadroL || !quadroA || !imagemL || !imagemA) {
    return { x: 0, y: 0, largura: quadroL || 0, altura: quadroA || 0, escala: 1 };
  }
  const escala = Math.min(quadroL / imagemL, quadroA / imagemA);
  const largura = imagemL * escala;
  const altura = imagemA * escala;
  return {
    x: (quadroL - largura) / 2,
    y: (quadroA - altura) / 2,
    largura, altura, escala,
  };
}

/** Por cento da imagem → pixel da caixa. É assim que o ponto é desenhado. */
export function pontoNoQuadro({ x, y }, moldura) {
  return {
    esquerda: moldura.x + (x / 100) * moldura.largura,
    topo: moldura.y + (y / 100) * moldura.altura,
  };
}

/** Pixel da caixa → por cento da imagem. É assim que o mestre desenha.
    Devolve `null` para clique na barra preta: ali não há imagem. */
export function pontoNaImagem({ px, py }, moldura) {
  if (!moldura.largura || !moldura.altura) return null;
  const x = ((px - moldura.x) / moldura.largura) * 100;
  const y = ((py - moldura.y) / moldura.altura) * 100;
  if (x < 0 || x > 100 || y < 0 || y > 100) return null;
  return { x: +x.toFixed(3), y: +y.toFixed(3) };
}

/* ═══════════════════════════════════════════════════════════════════
   QUEM VÊ O QUÊ
   ═══════════════════════════════════════════════════════════════════ */

/** O público de uma coisa, resolvido para um uid. O mestre vê tudo —
    mas vê sabendo: a tela dele marca o que o jogador não vê. */
export function alcanca(publico, uid, ehMestre = false) {
  if (ehMestre) return true;
  if (!publico || publico.quem === PUBLICO.TODOS) return true;
  if (publico.quem === PUBLICO.NINGUEM) return false;
  if (publico.quem === PUBLICO.ESCOLHIDOS) {
    return Array.isArray(publico.uids) && publico.uids.includes(uid);
  }
  return false;
}

/** O ponto aparece no mapa? */
export function pontoVisivel(ponto, uid, ehMestre = false) {
  if (!ponto) return false;
  if (ponto.arquivado && !ehMestre) return false;
  return alcanca(ponto.publicoDoPonto, uid, ehMestre);
}

/** O resultado (o texto, o item, a cena de dentro) aparece? Separado de
    propósito: dá para ver a porta e não ver o que tem atrás dela. */
export function resultadoVisivel(area, uid, ehMestre = false) {
  if (!area) return false;
  return alcanca(area.publicoDoResultado || area.publicoDoPonto, uid, ehMestre);
}

/** A área pode ser clicada agora? Liberação é coisa do mestre; permissão
    é coisa da regra do banco. Esta função é só a primeira das duas. */
export function areaLiberada(area, liberadas = []) {
  if (!area) return false;
  if (area.liberacao === LIBERACAO.PELO_MESTRE) return liberadas.includes(area.id);
  return true;
}

/** O que desenhar para este uid nesta cena. */
export function areasVisiveis(cena, uid, ehMestre = false, liberadas = []) {
  if (!cena?.areas) return [];
  return cena.areas.filter(area => {
    if (!resultadoVisivel(area, uid, ehMestre)) return false;
    if (ehMestre) return true;
    return areaLiberada(area, liberadas);
  });
}

/* ═══════════════════════════════════════════════════════════════════
   O ITEM SAI UMA VEZ

   O registro é `{ [areaId]: uid }`. Chegou uid ali, acabou: aquele item
   já é de alguém. A ordem importa e não é a intuitiva — escreve-se o
   registro PRIMEIRO e tira-se o item da cena DEPOIS. Ao contrário, uma
   queda de rede entre as duas escritas some com o amuleto sem entregar
   nada a ninguém, e o mestre fica sem o que dizer.
   ═══════════════════════════════════════════════════════════════════ */

/** O id do registro de coleta. É `cena__area` porque a entrega única é
    feita pelo `create` do Firestore, que falha se o documento já existe —
    então o id PRECISA ser previsível por quem vai criar. Um id sorteado
    deixaria dois cliques criarem dois documentos. */
export function idDaColeta(cenaId, areaId) {
  return `${cenaId}__${areaId}`;
}

/** Os documentos de coleta viram o mapa que as telas usam. */
export function registroDeColetas(documentos = [], cenaId = null) {
  const registro = {};
  for (const doc of documentos) {
    if (!doc?.areaId || !doc?.uid) continue;
    if (cenaId && doc.cenaId !== cenaId) continue;
    registro[doc.areaId] = doc.uid;
  }
  return registro;
}

export function jaColetado(registro, areaId) {
  return Boolean(registro && registro[areaId]);
}

export function quemColetou(registro, areaId) {
  return (registro && registro[areaId]) || null;
}

/** Pode pegar? Devolve o motivo quando não — a tela mostra o motivo em
    palavras em vez de um botão morto. */
export function podeColetar({ area, registro, uid, ehMestre, liberadas = [] }) {
  if (!area || area.acao !== ACOES.PEGAR) return { pode: false, motivo: 'nao-e-item' };
  if (jaColetado(registro, area.id)) {
    const dono = quemColetou(registro, area.id);
    return { pode: false, motivo: dono === uid ? 'ja-e-seu' : 'ja-foi', dono };
  }
  if (!areaLiberada(area, liberadas)) return { pode: false, motivo: 'nao-liberado' };
  if (!resultadoVisivel(area, uid, ehMestre)) return { pode: false, motivo: 'sem-permissao' };
  /* O mestre não carrega item: ele conduz. Deixá-lo pegar faria a prova
     de entrega única passar no teste e falhar na mesa. */
  if (ehMestre) return { pode: false, motivo: 'mestre-nao-pega' };
  return { pode: true, motivo: null };
}

/** Quem pode receber o item desta área. Lista fechada, conferida também
    pela regra do banco — é esta lista que faz "autorizar", e não o
    botão escondido. */
export function donosPossiveis(area) {
  const p = area?.publicoDoResultado || area?.publicoDoPonto;
  if (!p || p.quem === PUBLICO.TODOS) return null;  /* null = qualquer membro */
  if (p.quem === PUBLICO.NINGUEM) return [];
  return Array.isArray(p.uids) ? [...p.uids] : [];
}

/* ═══════════════════════════════════════════════════════════════════
   OS MOLDES
   ═══════════════════════════════════════════════════════════════════ */

export function areaNova(parcial = {}) {
  return {
    id: parcial.id || `a_${Math.random().toString(36).slice(2, 9)}`,
    nome: parcial.nome || 'Ponto sem nome',
    /* Caixa em por cento da imagem. x,y é o canto superior esquerdo. */
    x: parcial.x ?? 50, y: parcial.y ?? 50,
    largura: parcial.largura ?? 8, altura: parcial.altura ?? 8,
    acao: parcial.acao || ACOES.OLHAR,
    liberacao: parcial.liberacao || LIBERACAO.LIVRE,
    publicoDoPonto: parcial.publicoDoPonto || { quem: PUBLICO.TODOS, uids: [] },
    publicoDoResultado: parcial.publicoDoResultado || { quem: PUBLICO.TODOS, uids: [] },
    texto: parcial.texto || '',
    /* Para PEGAR: o item que entra na ficha. */
    item: parcial.item || null,
    /* Para ABRIR_CENA / TROCAR_MAPA: o destino. */
    destino: parcial.destino || null,
    /* Esta área continua respondendo na caçada?
       Por omissão, área de OLHAR sai e o resto fica — ver `areasAtivas`.
       Este campo é a exceção que o mestre marca: o bilhete que a mesa
       PRECISA ler mesmo com a maçaneta girando. */
    naCacada: parcial.naCacada === true,
    /* Para FALAR: quem aparece.
       Este campo faltava aqui e o modelo do porão apontava para ninguém:
       `areaNova` é uma lista FECHADA de campos e descarta calada o que não
       conhece. É o terceiro caso do mesmo erro nesta leva — `cenaNova`
       comeu `copiadaDe` e `paraMesa` do mesmo jeito. Lista fechada protege
       o documento de lixo e, em troca, engole campo novo sem avisar. */
    npc: parcial.npc || null,
    /* Efeito leve de relevo. Nada de 3D de verdade: duas camadas e uma
       translação pequena, que o navegador compõe sem repintar. */
    relevo: parcial.relevo ?? 0,
    arquivado: Boolean(parcial.arquivado),
  };
}

export function areaAjustada(area, mudanca) {
  const nova = { ...area, ...mudanca };
  /* A caixa não sai da imagem, e não encolhe até virar um alvo que
     ninguém acerta no celular. */
  nova.largura = Math.min(100, Math.max(2, nova.largura));
  nova.altura = Math.min(100, Math.max(2, nova.altura));
  nova.x = Math.min(100 - nova.largura, Math.max(0, nova.x));
  nova.y = Math.min(100 - nova.altura, Math.max(0, nova.y));
  return nova;
}

export function cenaNova(parcial = {}) {
  return {
    id: parcial.id || `cena_${Date.now().toString(36)}`,
    nome: parcial.nome || 'Cena sem nome',
    /* A arte mora em outro documento, pedida só quando a cena abre. Na
       lista fica só a miniatura — foi o que tirou a cena de 400ms para
       150ms: o peso não estava na cena, estava em carregar todas. */
    capa: parcial.capa || null,
    /* O mapa de onde ela foi aberta, para voltar no lugar certo. */
    mapaDeOrigem: parcial.mapaDeOrigem || null,
    /*
      O PONTO NO MAPA — por onde se entra.

      As coordenadas são por cento DO MAPA, as mesmas que os tokens já
      usam. Não é a mesma conta das áreas de dentro da cena, que são por
      cento DA IMAGEM DA CENA — são dois sistemas de coordenadas, e
      confundi-los põe o marcador num canto do mapa.

      `publicoDoPonto` aqui decide quem vê o marcador; a liberação decide
      quando ele funciona.
    */
    ponto: parcial.ponto ? {
      mapaId: parcial.ponto.mapaId || null,
      x: parcial.ponto.x ?? 50,
      y: parcial.ponto.y ?? 50,
      publicoDoPonto: parcial.ponto.publicoDoPonto || { quem: PUBLICO.TODOS, uids: [] },
      liberacao: parcial.ponto.liberacao || LIBERACAO.LIVRE,
    } : null,
    areas: Array.isArray(parcial.areas) ? parcial.areas : [],
    /* Luz da cena. Fase 2 mexe nisto; a fase 1 só carrega. */
    luz: parcial.luz || { tipo: 'dia', intensidade: 1 },
    som: parcial.som || null,
    criadaEm: parcial.criadaEm || Date.now(),
  };
}

export function cenaComArea(cena, area) {
  if (cena.areas.length >= MAXIMO_DE_AREAS) return cena;
  return { ...cena, areas: [...cena.areas, area] };
}

export function cenaSemArea(cena, areaId) {
  return { ...cena, areas: cena.areas.filter(a => a.id !== areaId) };
}

export function cenaComAreaTrocada(cena, areaId, mudanca) {
  return {
    ...cena,
    areas: cena.areas.map(a => (a.id === areaId ? areaAjustada(a, mudanca) : a)),
  };
}

/* ═══════════════════════════════════════════════════════════════════
   ONDE O SEGREDO MORA — e por que não é tudo no mesmo documento

   Uma regra de leitura do Firestore que olha `resource.data` não filtra
   uma consulta: reprova a consulta inteira. É por isso que este projeto
   já tem `observarLiberados`, que pede em duas consultas o que a regra
   aprova sem abrir documento. A cena reaproveita isso em vez de inventar
   permissão nova — mas o preço é que o DOCUMENTO é a unidade de
   permissão. Não existe regra que entregue meio documento.

   Daí a divisão, que é a resposta a "não entregue o conteúdo oculto ao
   cliente antes da hora":

     `cenas`         — a cena e as áreas ABERTAS. Geometria e rótulo de
                       porta, gaveta, janela. Quem vê a cena vê isto.
     `cena_segredos` — um documento POR ÁREA restrita. O que tem atrás da
                       porta, o item, o texto escondido, e também a
                       própria existência da área quando o ponto é de um
                       jogador só. Quem não tem direito não recebe o
                       documento: não é tela escondendo, é servidor não
                       mandando.
     `cena_coleta`   — quem pegou o quê. Um documento por cena.

   Os dois primeiros usam `liberadoParaTodos` e `liberadoPara`, os mesmos
   campos dos documentos e das aparições, então a escuta e a regra já
   existentes valem sem uma linha nova de permissão.
   ═══════════════════════════════════════════════════════════════════ */

export const COLECOES = {
  CENAS: 'cenas',
  SEGREDOS: 'cena_segredos',
  COLETA: 'cena_coleta',
  ARTE: 'cena_arte',
};

/** O público do modelo → os campos que a regra do banco sabe conferir. */
export function paraOBanco(publico) {
  if (!publico || publico.quem === PUBLICO.TODOS) {
    return { liberadoParaTodos: true, liberadoPara: [] };
  }
  if (publico.quem === PUBLICO.NINGUEM) {
    return { liberadoParaTodos: false, liberadoPara: [] };
  }
  return {
    liberadoParaTodos: false,
    liberadoPara: Array.isArray(publico.uids) ? publico.uids.map(String) : [],
  };
}

/** E a volta. */
export function doBanco(doc) {
  if (!doc) return { quem: PUBLICO.TODOS, uids: [] };
  if (doc.liberadoParaTodos === true) return { quem: PUBLICO.TODOS, uids: [] };
  const uids = Array.isArray(doc.liberadoPara) ? doc.liberadoPara : [];
  if (!uids.length) return { quem: PUBLICO.NINGUEM, uids: [] };
  return { quem: PUBLICO.ESCOLHIDOS, uids };
}

/**
 * O MAIS FECHADO DOS DOIS.
 *
 * O ponto e o resultado têm públicos separados na tela, mas vão no mesmo
 * documento — e documento tem uma permissão só. Então a permissão do
 * documento é a INTERSEÇÃO, nunca a união.
 *
 * O caso que obrigou esta função: uma fresta que só o Haru enxerga, com
 * o que ela revela aberto à mesa. Tomando o público do resultado, o
 * documento sairia liberado para todos — e o servidor entregaria a
 * geometria da fresta a quem não deveria nem saber que ela existe. A
 * tela esconderia; o banco entregaria. É o mesmo vazamento das aparições,
 * que já custou uma correção neste projeto.
 */
export function publicoMaisFechado(a, b) {
  const pa = a || { quem: PUBLICO.TODOS, uids: [] };
  const pb = b || { quem: PUBLICO.TODOS, uids: [] };
  if (pa.quem === PUBLICO.NINGUEM || pb.quem === PUBLICO.NINGUEM) {
    return { quem: PUBLICO.NINGUEM, uids: [] };
  }
  if (pa.quem === PUBLICO.TODOS) return { ...pb, uids: [...(pb.uids || [])] };
  if (pb.quem === PUBLICO.TODOS) return { ...pa, uids: [...(pa.uids || [])] };
  const juntos = (pa.uids || []).filter(uid => (pb.uids || []).includes(uid));
  if (!juntos.length) return { quem: PUBLICO.NINGUEM, uids: [] };
  return { quem: PUBLICO.ESCOLHIDOS, uids: juntos };
}

/** Uma área guarda segredo? Guarda se o ponto ou o resultado não for de
    todos, ou se ela entrega item ou esconde texto. */
export function temSegredo(area) {
  if (!area) return false;
  if (area.acao === ACOES.PEGAR) return true;
  const aberto = p => !p || p.quem === PUBLICO.TODOS;
  return !aberto(area.publicoDoPonto) || !aberto(area.publicoDoResultado);
}

/**
 * Parte a cena em o que vai no documento da cena e o que vai em
 * documento próprio. A parte aberta de uma área restrita NÃO fica para
 * trás: a área inteira sai da cena. Deixar a geometria e mandar só o
 * texto embora entregaria a dica de onde clicar, que para um ponto
 * escondido é quase entregar o ponto.
 */
export function partirCena(cena) {
  const abertas = [];
  const segredos = [];
  for (const area of cena.areas || []) {
    if (!temSegredo(area)) { abertas.push(area); continue; }
    const publico = publicoMaisFechado(area.publicoDoPonto, area.publicoDoResultado);
    segredos.push({
      id: `${cena.id}__${area.id}`,
      cenaId: cena.id,
      areaId: area.id,
      area,
      ...paraOBanco(publico),
    });
  }
  return {
    documentoDaCena: { ...cena, areas: abertas },
    documentosDeSegredo: segredos,
  };
}

/** Junta de volta o que o servidor mandou. O jogador recebe menos
    segredos que o mestre, e a cena dele simplesmente tem menos áreas —
    nenhuma tela precisa saber que faltou alguma. */
export function juntarCena(documentoDaCena, documentosDeSegredo = []) {
  if (!documentoDaCena) return null;
  const meus = documentosDeSegredo
    .filter(d => d.cenaId === documentoDaCena.id && d.area)
    .map(d => d.area);
  const vistas = new Set((documentoDaCena.areas || []).map(a => a.id));
  return {
    ...documentoDaCena,
    areas: [
      ...(documentoDaCena.areas || []),
      ...meus.filter(a => !vistas.has(a.id)),
    ],
  };
}

/* ═══════════════════════════════════════════════════════════════════
   A VOLTA AO MAPA

   O jogador saiu do mapa, abriu a cena, pegou o amuleto e fechou. Ele
   tem que voltar exatamente onde estava: mesma rolagem, mesmo zoom. A
   cena é uma camada POR CIMA do mapa, não uma rota: o mapa nunca é
   desmontado, então não há o que restaurar. Isto aqui só guarda o que
   precisa voltar caso um dia vire rota.
   ═══════════════════════════════════════════════════════════════════ */
export function lugarGuardado({ zoom, rolagemX, rolagemY }) {
  return { zoom: zoom ?? 1, rolagemX: rolagemX ?? 0, rolagemY: rolagemY ?? 0 };
}

export function mesmoLugar(a, b, folga = 1) {
  if (!a || !b) return false;
  return Math.abs(a.zoom - b.zoom) < 0.01
    && Math.abs(a.rolagemX - b.rolagemX) <= folga
    && Math.abs(a.rolagemY - b.rolagemY) <= folga;
}
