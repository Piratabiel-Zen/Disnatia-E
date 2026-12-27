import { cenaNova, areaNova, COLECOES } from './cena.mjs';

/**
 * A BIBLIOTECA — copiar sem estragar o original
 *
 * O critério é literal: "copiar um mapa pronto e mudar iluminação e NPC
 * numa mesa não muda nem outra mesa nem o modelo".
 *
 * Três armadilhas, e as três já derrubaram código em algum lugar:
 *
 * 1. CÓPIA RASA. `{...cena}` copia a cena e COMPARTILHA o array de áreas.
 *    Mudar a luz de uma área da cópia muda a do original, porque é o
 *    mesmo objeto. Em JavaScript isto não dá erro: dá um bug que só
 *    aparece quando alguém abre a outra mesa.
 *
 * 2. ID REPETIDO. A cópia com o mesmo id grava por cima do original —
 *    não é uma cópia, é uma mudança disfarçada. Cada peça copiada ganha
 *    id novo: a cena, cada área, cada documento de segredo.
 *
 * 3. PÚBLICO HERDADO. Uma área liberada para o Haru, copiada para outra
 *    mesa, chegaria liberada para um uid que não é membro de lá. Não
 *    vaza nada — a regra do banco exige ser membro —, mas deixa a cena
 *    nova com uma permissão que ninguém pediu e que o mestre da outra
 *    mesa não vê de onde veio. A cópia nasce fechada: nada liberado,
 *    para o mestre decidir de novo.
 */

/** Cópia funda de verdade. Sem structuredClone, que não existe em todo
    navegador que esta mesa usa, e sem JSON.parse(JSON.stringify()), que
    come `undefined` e data.

    Exportada porque a cópia de ficha de inimigo
    (`src/features/inimigos/reaproveitarInimigo.mjs`) precisa da mesma
    garantia. Duas implementações de cópia funda no mesmo repositório é
    como uma delas fica rasa sem ninguém perceber. */
export function copiaFunda(valor) {
  if (Array.isArray(valor)) return valor.map(copiaFunda);
  if (valor && typeof valor === 'object') {
    const saida = {};
    for (const [chave, dentro] of Object.entries(valor)) saida[chave] = copiaFunda(dentro);
    return saida;
  }
  return valor;
}

const idNovo = (prefixo) => `${prefixo}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

/**
 * Copia uma cena. `paraMesa` é informativo: o escopo de verdade quem
 * aplica é `caminhoEscopado`, que prefixa a coleção pela campanha ativa.
 * Uma cópia gravada na mesa B simplesmente não existe na coleção da A.
 */
export function copiarCena(original, { nome, paraMesa = null, fecharPublicos = true } = {}) {
  const copia = copiaFunda(original);

  copia.id = idNovo('cena');
  copia.nome = nome || `${original.nome} (cópia)`;
  copia.copiadaDe = original.id;
  copia.paraMesa = paraMesa;
  copia.criadaEm = Date.now();

  /* O ponto no mapa não vem junto: o mapa da outra mesa é outro mapa, e
     um ponto em 42%/58% de um mapa diferente cai num lugar sem sentido.
     Melhor o mestre pôr onde quer do que achar um marcador perdido. */
  copia.ponto = null;
  copia.mapaDeOrigem = null;

  copia.areas = (copia.areas || []).map((area) => {
    const nova = { ...area, id: idNovo('a'), copiadaDe: area.id };
    if (fecharPublicos) {
      nova.publicoDoPonto = { quem: 'todos', uids: [] };
      /* O resultado nasce em "ninguém": o que era segredo continua
         segredo até o mestre novo dizer de quem é. Abrir por omissão
         seria entregar o achado da outra mesa à mesa inteira. */
      nova.publicoDoResultado = { quem: 'ninguem', uids: [] };
    }
    return nova;
  });

  /* `cenaNova` é uma lista fechada de campos: ela DESCARTA o que não
     conhece. Passar a cópia por ela direto perdia `copiadaDe` e
     `paraMesa` — a cópia ficava correta e sem memória de onde veio. Por
     isso os campos extras voltam por cima. */
  return { ...cenaNova(copia), copiadaDe: copia.copiadaDe, paraMesa: copia.paraMesa };
}

/**
 * A prova em uma função: a cópia e o original não compartilham nenhum
 * OBJETO. Valor igual não é problema nenhum — a cópia tem que ter os
 * mesmos textos e os mesmos números; o que não pode é ser o mesmo objeto.
 *
 * A primeira versão desta função começava por `if (a === b) return true`
 * antes de conferir se eram objetos, então ela acusava `largura: 8 === 8`
 * como compartilhamento e reprovava uma cópia perfeita. A ordem das duas
 * linhas é a função inteira.
 */
export function compartilhamObjeto(a, b) {
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (a === b) return true;
  for (const chave of Object.keys(a)) {
    if (!(chave in b)) continue;
    if (a[chave] && typeof a[chave] === 'object' && a[chave] === b[chave]) return true;
    if (compartilhamObjeto(a[chave], b[chave])) return true;
  }
  return false;
}

/* ═══════════════════════════════════════════════════════════════════
   A LUZ

   Dia, noite e vela, com intensidade. É uma camada desenhada, não um
   filtro: `filter: blur()` numa camada do tamanho da tela é reconvoluído
   a cada quadro, e em tela cheia essa camada é a tela toda. Gradiente
   pinta uma vez.
   ═══════════════════════════════════════════════════════════════════ */

export const LUZES = ['dia', 'noite', 'vela'];

export function luzAjustada(luz, mudanca) {
  const nova = { ...(luz || { tipo: 'dia', intensidade: 1 }), ...mudanca };
  if (!LUZES.includes(nova.tipo)) nova.tipo = 'dia';
  nova.intensidade = Math.min(1, Math.max(0, Number(nova.intensidade) || 0));
  return nova;
}

/* ═══════════════════════════════════════════════════════════════════
   SOLTAR O QUE NÃO PRECISA MAIS

   O critério: "carregar outra cena não mantém áudio/recursos
   desnecessariamente". Então trocar de cena diz, em uma lista, o que
   soltar — e quem chama obedece. Deixar isso implícito em cada tela é
   como um áudio continua tocando numa cena que ninguém está vendo.
   ═══════════════════════════════════════════════════════════════════ */

export function oQueSoltar({ cenaQueSai, cenaQueEntra }) {
  const soltar = { arte: [], som: [], assinaturas: [] };
  if (!cenaQueSai) return soltar;
  if (cenaQueSai.id === cenaQueEntra?.id) return soltar;

  /* A arte da cena que saiu: fora da memória, a não ser que a que entra
     use a mesma imagem — caso de duas cenas no mesmo cenário. */
  const mesmaArte = cenaQueEntra && cenaQueSai.arteId
    && cenaQueSai.arteId === cenaQueEntra.arteId;
  if (!mesmaArte) soltar.arte.push(cenaQueSai.id);

  /* O som para SEMPRE que a cena muda, mesmo quando é o mesmo som: o que
     recomeça junto com a cena nova soa certo, e o que continua de uma
     cena que já acabou soa como defeito. */
  if (cenaQueSai.som) soltar.som.push(cenaQueSai.som.id || cenaQueSai.id);

  soltar.assinaturas.push(`${COLECOES.ARTE}/${cenaQueSai.id}`);
  return soltar;
}

/* ═══════════════════════════════════════════════════════════════════
   AS AÇÕES REAPROVEITÁVEIS

   A fase 2 pede "ações reaproveitáveis (abrir cena, revelar pista/item,
   apresentar NPC, trocar mapa ou trocar luz)". Elas ficam aqui, numa
   lista, e não espalhadas em `if` dentro das telas: assim acrescentar
   uma ação é acrescentar uma linha, e cada tela já sabe desenhá-la.
   ═══════════════════════════════════════════════════════════════════ */

export const ACOES_DISPONIVEIS = [
  { id: 'olhar', nome: 'Olhar de perto', precisa: ['texto'] },
  { id: 'pegar', nome: 'Pegar o item', precisa: ['item', 'publicoDoResultado'] },
  { id: 'abrir', nome: 'Abrir outra cena', precisa: ['destino'] },
  { id: 'mapa', nome: 'Trocar o mapa da mesa', precisa: ['destino'] },
  { id: 'falar', nome: 'Apresentar um NPC', precisa: ['npc'] },
  { id: 'luz', nome: 'Trocar a luz da cena', precisa: ['luz'] },
];

/** O que falta para esta área funcionar. O editor mostra em palavras em
    vez de deixar o mestre publicar uma cena que não faz nada. */
export function oQueFalta(area) {
  const acao = ACOES_DISPONIVEIS.find(a => a.id === area?.acao);
  if (!acao) return [];
  return acao.precisa.filter((campo) => {
    const valor = area[campo];
    if (campo === 'publicoDoResultado') return !valor || valor.quem === 'ninguem';
    if (campo === 'texto') return !String(valor || '').trim();
    return !valor;
  });
}

/* ═══════════════════════════════════════════════════════════════════
   OS MODELOS

   "comece com poucos modelos autorais ou claramente identificados como
   provisórios, incluindo um interior e um exterior, sem depender de dois
   pacotes enormes por sistema."

   Dois, então. Desenhados por nós, feios de propósito e marcados como
   provisórios — um modelo bonito demais é um modelo que ninguém troca
   pela arte da própria mesa.
   ═══════════════════════════════════════════════════════════════════ */

const LARGURA = 1600;
const ALTURA = 1000;

const PATIO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="${LARGURA}" height="${ALTURA}" viewBox="0 0 ${LARGURA} ${ALTURA}">
  <defs>
    <linearGradient id="ceu" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#16213a"/><stop offset="1" stop-color="#3b3b4a"/>
    </linearGradient>
    <linearGradient id="chao" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2a2820"/><stop offset="1" stop-color="#14130f"/>
    </linearGradient>
  </defs>
  <rect width="${LARGURA}" height="620" fill="url(#ceu)"/>
  <rect y="620" width="${LARGURA}" height="380" fill="url(#chao)"/>
  <g fill="#0d0c14">
    <rect x="60" y="180" width="300" height="440"/>
    <rect x="1240" y="140" width="320" height="480"/>
  </g>
  <g fill="#1b1a26">
    <rect x="420" y="300" width="180" height="320"/>
    <rect x="1000" y="260" width="200" height="360"/>
  </g>
  <!-- poço no meio do pátio -->
  <ellipse cx="800" cy="760" rx="150" ry="52" fill="#0a0906"/>
  <ellipse cx="800" cy="748" rx="150" ry="52" fill="none" stroke="#423a28" stroke-width="12"/>
  <!-- portão ao fundo -->
  <rect x="700" y="420" width="200" height="200" fill="#0a0a0f" stroke="#2b2b36" stroke-width="6"/>
  <!-- lamparina pendurada -->
  <circle cx="300" cy="300" r="14" fill="#ffcf7a"/>
  <line x1="300" y1="180" x2="300" y2="288" stroke="#2b2b36" stroke-width="4"/>
  <g stroke="#000" stroke-opacity=".25">
    ${Array.from({ length: 8 }, (_, i) => `<line x1="0" y1="${640 + i * 45}" x2="${LARGURA}" y2="${640 + i * 45}"/>`).join('')}
  </g>
</svg>`;

export const ARTE_DO_PATIO = {
  url: `data:image/svg+xml;utf8,${encodeURIComponent(PATIO_SVG)}`,
  largura: LARGURA,
  altura: ALTURA,
  autoria: 'Desenho nosso, modelo provisório. Troque pela arte da sua mesa.',
};

export function cenaDoPatio({ mapaDeOrigem = null } = {}) {
  return cenaNova({
    id: `patio_${Date.now().toString(36)}`,
    nome: 'O pátio do poço',
    mapaDeOrigem,
    luz: { tipo: 'noite', intensidade: 0.7 },
    areas: [
      areaNova({
        id: 'poco', nome: 'O poço', x: 40.6, y: 70.8, largura: 18.8, altura: 10.4,
        acao: 'olhar', relevo: 0.3,
        texto: 'Fundo demais para o fim ser visto. A corda está cortada, não gasta.',
      }),
      areaNova({
        id: 'portao', nome: 'O portão ao fundo', x: 43.75, y: 42, largura: 12.5, altura: 20,
        acao: 'olhar', relevo: 0.1,
        texto: 'Trancado por fora. Quem fechou, fechou saindo.',
      }),
      areaNova({
        id: 'lamparina', nome: 'A lamparina', x: 17.3, y: 27, largura: 3.5, altura: 5.6,
        acao: 'luz', relevo: 0.6,
        texto: 'Ainda quente.',
      }),
    ],
  });
}
