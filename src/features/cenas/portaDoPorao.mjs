import {
  ACOES, LIBERACAO, PUBLICO, areaNova, cenaNova,
} from './cena.mjs';
import { FORMATOS, npcNovo } from './npc.mjs';
import { cenaDoPatio, ARTE_DO_PATIO } from './biblioteca.mjs';
import { cenaDaPortaDoQuarto, ARTE_DO_QUARTO } from './portaDoQuarto.mjs';

/**
 * A PORTA DO PORÃO — a cena de exemplo do pedido
 *
 * Fictícia e demonstrativa, de ponta a ponta. A arte é desenhada aqui em
 * SVG, por nós: nenhum ativo de terceiros entra, nem imagem, nem fonte,
 * nem som. É feia de propósito — é um MODELO, e um modelo bonito demais
 * é um modelo que ninguém troca pela arte da própria mesa.
 *
 * O que ela serve para provar, que é a razão de existir:
 *   · o mestre monta a cena sem escrever código;
 *   · o ponto fica onde ele pôs, com zoom, em tela cheia, em qualquer tela;
 *   · o amuleto é entregue uma vez, ao dono certo, autorizado pelo
 *     servidor — e só some da cena depois de registrado.
 */

/* ═══════════════════════════════════════════════════════════════════
   A ARTE, DESENHADA

   SVG e não PNG: são 2 KiB em vez de 400, escala sem borrar em qualquer
   tela e não pede um pedido de rede à parte. Para um modelo é o formato
   certo; para a arte de verdade da mesa, o mestre sobe a imagem dele.
   ═══════════════════════════════════════════════════════════════════ */

export const LARGURA = 1600;
export const ALTURA = 1000;

const PORTA_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="${LARGURA}" height="${ALTURA}" viewBox="0 0 ${LARGURA} ${ALTURA}">
  <defs>
    <linearGradient id="parede" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#15120e"/><stop offset="1" stop-color="#090705"/>
    </linearGradient>
    <linearGradient id="madeira" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#3a2a1b"/><stop offset=".5" stop-color="#4a3724"/>
      <stop offset="1" stop-color="#2e2116"/>
    </linearGradient>
    <radialGradient id="fresta" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#ffcf7a" stop-opacity=".55"/>
      <stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <rect width="${LARGURA}" height="${ALTURA}" fill="url(#parede)"/>

  <!-- fiadas de pedra, desenhadas e não repetidas por filtro -->
  <g stroke="#000" stroke-opacity=".35" fill="none">
    ${Array.from({ length: 10 }, (_, i) => `<line x1="0" y1="${i * 100}" x2="${LARGURA}" y2="${i * 100}"/>`).join('')}
    ${Array.from({ length: 16 }, (_, i) => `<line x1="${i * 100}" y1="0" x2="${i * 100}" y2="${ALTURA}"/>`).join('')}
  </g>

  <!-- o vão -->
  <rect x="560" y="180" width="480" height="760" fill="#060504"/>
  <!-- a porta -->
  <rect x="580" y="200" width="440" height="740" fill="url(#madeira)" stroke="#1b1309" stroke-width="6"/>
  <g stroke="#241a10" stroke-width="4" fill="none">
    <line x1="690" y1="200" x2="690" y2="940"/>
    <line x1="800" y1="200" x2="800" y2="940"/>
    <line x1="910" y1="200" x2="910" y2="940"/>
  </g>
  <!-- travessas -->
  <rect x="580" y="330" width="440" height="26" fill="#2a1e13"/>
  <rect x="580" y="760" width="440" height="26" fill="#2a1e13"/>
  <!-- maçaneta -->
  <circle cx="960" cy="580" r="18" fill="#8a6a3a" stroke="#120d07" stroke-width="4"/>
  <!-- luz pela fresta de baixo -->
  <ellipse cx="800" cy="946" rx="230" ry="26" fill="url(#fresta)"/>

  <!-- um nicho na parede, onde o amuleto fica -->
  <rect x="1180" y="470" width="200" height="190" fill="#0a0806" stroke="#1d150d" stroke-width="5"/>
</svg>`;

const AMULETO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
  <defs>
    <radialGradient id="halo" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#ffe9a8" stop-opacity=".9"/>
      <stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <circle cx="100" cy="100" r="92" fill="url(#halo)"/>
  <circle cx="100" cy="100" r="40" fill="none" stroke="#d8b25e" stroke-width="7"/>
  <path d="M100 66 L126 100 L100 134 L74 100 Z" fill="#c9a961" stroke="#6b4f1f" stroke-width="4"/>
  <circle cx="100" cy="100" r="9" fill="#2d1f0a"/>
  <path d="M100 26 L100 58" stroke="#d8b25e" stroke-width="6" stroke-linecap="round"/>
</svg>`;

const comoDado = svg => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

export const ARTE_DA_PORTA = {
  url: comoDado(PORTA_SVG),
  largura: LARGURA,
  altura: ALTURA,
  autoria: 'Desenho nosso, modelo demonstrativo. Troque pela arte da sua mesa.',
};

export const ARTE_DO_AMULETO = { url: comoDado(AMULETO_SVG), largura: 200, altura: 200 };

/* ═══════════════════════════════════════════════════════════════════
   A CENA

   As coordenadas são por cento DA IMAGEM e saem direto do desenho acima:
   a maçaneta está em 960/1600 = 60% da largura e 580/1000 = 58% da
   altura. É por isso que o ponto cai na maçaneta em qualquer tela — e é
   por isso que trocar a arte por outra de proporção diferente exige
   reposicionar, o que o editor deixa fazer arrastando.
   ═══════════════════════════════════════════════════════════════════ */

export function cenaDaPortaDoPorao({ mapaDeOrigem = null, donoDoAmuleto = null } = {}) {
  /* O amuleto pode nascer de alguém ou da mesa. Quando o mestre escolhe
     um dono, só ele vê o nicho — a dica some junto com o prêmio, que é o
     que o pedido chama de visibilidade individual. */
  const publicoDoAmuleto = donoDoAmuleto
    ? { quem: PUBLICO.ESCOLHIDOS, uids: [donoDoAmuleto] }
    : { quem: PUBLICO.TODOS, uids: [] };

  return cenaNova({
    id: `porta_do_porao_${Date.now().toString(36)}`,
    nome: 'A porta do porão',
    mapaDeOrigem,
    capa: ARTE_DO_AMULETO.url,   /* leve: a lista não baixa a cena inteira */
    luz: { tipo: 'vela', intensidade: 0.8 },
    areas: [
      areaNova({
        id: 'macaneta',
        nome: 'A maçaneta',
        x: 57.5, y: 54, largura: 5, altura: 8,
        acao: ACOES.OLHAR,
        texto: 'Fria, e solta demais no encaixe. Gira sem resistência — '
          + 'a porta não está trancada. O que segura ela é outra coisa.',
        relevo: 0.4,
      }),
      areaNova({
        id: 'fresta',
        nome: 'A fresta embaixo da porta',
        x: 35.5, y: 91, largura: 29, altura: 6,
        acao: ACOES.OLHAR,
        texto: 'Uma linha de luz cor de vela. Passa uma sombra, para, e volta.',
        relevo: 0.2,
      }),
      areaNova({
        id: 'amuleto',
        nome: 'Um amuleto no nicho',
        x: 73.75, y: 47, largura: 12.5, altura: 19,
        acao: ACOES.PEGAR,
        item: {
          nome: 'Amuleto de bronze',
          descricao: 'Um losango de bronze num aro aberto. Está morno.',
          imagem: ARTE_DO_AMULETO.url,
        },
        publicoDoPonto: publicoDoAmuleto,
        publicoDoResultado: publicoDoAmuleto,
        /* Relevo mais forte que o resto: é o objeto que flutua. */
        relevo: 1,
      }),
      areaNova({
        id: 'vizinho',
        nome: 'Alguém no corredor',
        x: 4, y: 20, largura: 15, altura: 42,
        acao: ACOES.FALAR,
        npc: 'npc_vizinho',
        /* Preso ao mestre: quem aparece e quando é condução dele. */
        liberacao: LIBERACAO.PELO_MESTRE,
        relevo: 0.15,
      }),
      areaNova({
        id: 'porta',
        nome: 'Abrir a porta',
        x: 36.25, y: 20, largura: 27.5, altura: 74,
        acao: ACOES.TROCAR_MAPA,
        /* Presa ao mestre: a passagem abre quando ele decide, e a troca
           de mapa acontece só então e só para quem ele quiser. */
        liberacao: LIBERACAO.PELO_MESTRE,
        destino: null,
        texto: 'A porta cede um palmo e para, presa em alguma coisa do outro lado.',
        relevo: 0.1,
      }),
    ],
  });
}

/**
 * O VIZINHO DA PORTA AO LADO — o NPC do modelo.
 *
 * Sem fala digitada, de propósito: é o caso que o pedido manda fazer
 * funcionar ("narração falada sem exigir linhas digitadas"), e um modelo
 * que já vem com fala pronta ensina o contrário. O mestre fala pela boca;
 * a tela mostra quem chegou.
 */
export function vizinhoDoPorao() {
  return npcNovo({
    id: 'npc_vizinho',
    nome: 'O vizinho de baixo',
    formato: FORMATOS.CHEGADA,
    falas: [],
  });
}

/**
 * OS MODELOS PRONTOS.
 *
 * Três, e poucos de propósito: "comece com poucos modelos autorais ou
 * claramente identificados como provisórios, incluindo um interior e um
 * exterior, sem depender de dois pacotes enormes por sistema."
 *
 * Um interior com item e NPC, um exterior, e o quarto da perseguição.
 * Todos desenhados em SVG pelo próprio projeto e marcados como
 * provisórios — modelo bonito demais é modelo que ninguém troca pela arte
 * da própria mesa.
 */
export const MODELOS = [
  {
    id: 'porta-do-porao',
    nome: 'A porta do porão',
    resumo: 'Interior. Porta, fresta de luz, um nicho com amuleto, um vizinho no corredor e uma passagem presa ao mestre.',
    montar: cenaDaPortaDoPorao,
    arte: ARTE_DA_PORTA,
  },
  {
    id: 'patio-do-poco',
    nome: 'O pátio do poço',
    resumo: 'Exterior, de noite. Poço, portão trancado por fora e uma lamparina ainda quente.',
    montar: cenaDoPatio,
    arte: ARTE_DO_PATIO,
  },
  {
    id: 'porta-do-quarto',
    nome: 'A porta do quarto',
    resumo: 'Interior, para a perseguição. Gaveta, janela, armário e porta — cada um levando a uma das rotas da caçada.',
    montar: cenaDaPortaDoQuarto,
    arte: ARTE_DO_QUARTO,
  },
];
