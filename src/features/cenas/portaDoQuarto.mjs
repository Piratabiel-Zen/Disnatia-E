import { ACOES, LIBERACAO, areaNova, cenaNova } from './cena.mjs';

/**
 * A PORTA DO QUARTO — a cena-piloto da perseguição
 *
 * O pedido nomeia esta cena e lista os quatro pontos: gaveta, janela,
 * porta e armário. Ela existe para o mestre poder rodar as quatro fases
 * de uma vez, numa cena que já vem montada, sem ter que inventar nada.
 *
 * Por que os quatro pontos são estes, e não outros quatro: cada um leva a
 * uma das rotas da caçada. A janela é fugir, o armário é esconder-se, a
 * porta é ganhar tempo, e a gaveta é a coisa que se olha na exploração e
 * para de importar quando a maçaneta gira. Sem essa correspondência, a
 * caçada ofereceria três rotas abstratas e um cenário que não as
 * sustenta — e aí a mesa escolhe no menu, não no quarto.
 *
 * A gaveta é a única marcada para SUMIR na caçada, e isso é a demonstração
 * da regra: reduzir não é esconder. Os três pontos que levam a algum lugar
 * continuam apertáveis; o que era só leitura sai.
 *
 * Arte desenhada aqui, em SVG, por nós. Nenhum ativo de terceiros.
 */

export const LARGURA = 1600;
export const ALTURA = 1000;

const QUARTO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="${LARGURA}" height="${ALTURA}" viewBox="0 0 ${LARGURA} ${ALTURA}">
  <defs>
    <linearGradient id="parede-q" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#191511"/><stop offset="1" stop-color="#0c0a08"/>
    </linearGradient>
    <linearGradient id="luar" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#9fb4cc" stop-opacity=".30"/>
      <stop offset="1" stop-color="#9fb4cc" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="madeira-q" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#36281b"/><stop offset=".5" stop-color="#443322"/>
      <stop offset="1" stop-color="#2a1f14"/>
    </linearGradient>
  </defs>

  <rect width="${LARGURA}" height="${ALTURA}" fill="url(#parede-q)"/>
  <rect y="820" width="${LARGURA}" height="180" fill="#0a0806"/>

  <!-- A JANELA, à esquerda: a rota de fugir. O luar entra por ela e é a
       única luz do quarto. -->
  <rect x="120" y="180" width="300" height="420" fill="#0a0d14" stroke="#2a2620" stroke-width="8"/>
  <rect x="134" y="194" width="272" height="392" fill="#131a26"/>
  <g stroke="#2a2620" stroke-width="7">
    <line x1="270" y1="194" x2="270" y2="586"/>
    <line x1="134" y1="390" x2="406" y2="390"/>
  </g>
  <polygon points="134,586 406,586 520,820 60,820" fill="url(#luar)"/>

  <!-- O ARMÁRIO, ao fundo: a rota de esconder-se. -->
  <rect x="560" y="240" width="300" height="580" fill="url(#madeira-q)" stroke="#1b1309" stroke-width="7"/>
  <line x1="710" y1="250" x2="710" y2="812" stroke="#241a10" stroke-width="6"/>
  <circle cx="692" cy="540" r="11" fill="#8a6a3a"/>
  <circle cx="728" cy="540" r="11" fill="#8a6a3a"/>

  <!-- A PORTA, à direita: a rota de ganhar tempo. É nela que a maçaneta
       se move na caçada. -->
  <rect x="1120" y="200" width="360" height="620" fill="url(#madeira-q)" stroke="#1b1309" stroke-width="7"/>
  <g stroke="#241a10" stroke-width="4" fill="none">
    <rect x="1160" y="260" width="130" height="200"/>
    <rect x="1310" y="260" width="130" height="200"/>
    <rect x="1160" y="520" width="130" height="230"/>
    <rect x="1310" y="520" width="130" height="230"/>
  </g>
  <circle cx="1160" cy="520" r="16" fill="#8a6a3a" stroke="#120d07" stroke-width="4"/>
  <!-- a fresta embaixo da porta -->
  <rect x="1120" y="812" width="360" height="8" fill="#2b2418"/>

  <!-- A GAVETA, na cômoda baixa ao centro-direita: o que se olha na
       exploração e para de importar na caçada. -->
  <rect x="900" y="620" width="200" height="200" fill="#241a12" stroke="#15100a" stroke-width="6"/>
  <rect x="916" y="648" width="168" height="62" fill="#312415" stroke="#15100a" stroke-width="4"/>
  <rect x="916" y="726" width="168" height="62" fill="#312415" stroke="#15100a" stroke-width="4"/>
  <rect x="972" y="672" width="56" height="9" rx="4" fill="#8a6a3a"/>
  <rect x="972" y="750" width="56" height="9" rx="4" fill="#8a6a3a"/>
</svg>`;

export const ARTE_DO_QUARTO = {
  url: `data:image/svg+xml;utf8,${encodeURIComponent(QUARTO_SVG)}`,
  largura: LARGURA,
  altura: ALTURA,
  autoria: 'Desenho nosso, modelo provisório. Troque pela arte da sua mesa.',
};

/**
 * A cena montada.
 *
 * As coordenadas saem direto do desenho acima, em por cento da imagem: a
 * maçaneta da porta está em 1160/1600 e 520/1000, ou seja 72,5% e 52%.
 */
export function cenaDaPortaDoQuarto({ mapaDeOrigem = null } = {}) {
  return cenaNova({
    id: `porta_do_quarto_${Date.now().toString(36)}`,
    nome: 'A porta do quarto',
    mapaDeOrigem,
    capa: ARTE_DO_QUARTO.url,
    luz: { tipo: 'noite', intensidade: 0.8 },
    areas: [
      areaNova({
        id: 'gaveta',
        nome: 'A gaveta da cômoda',
        x: 56.25, y: 62, largura: 12.5, altura: 20,
        acao: ACOES.OLHAR,
        texto: 'Linha, dedal, um botão de casaco que não é de ninguém daqui. '
          + 'E, no fundo, uma chave pequena demais para a porta.',
        relevo: 0.3,
        /* Some na caçada: ninguém revira gaveta com a maçaneta girando.
           É este ponto que demonstra "reduzir não é esconder" — os outros
           três ficam. */
      }),
      areaNova({
        id: 'janela',
        nome: 'A janela',
        x: 7.5, y: 18, largura: 18.75, altura: 42,
        acao: ACOES.OLHAR,
        texto: 'Dois andares até o jardim. O trinco cede, mas range.',
        relevo: 0.5,
        /* Fica na caçada: é a rota de fugir. */
        naCacada: true,
      }),
      areaNova({
        id: 'armario',
        nome: 'O armário',
        x: 35, y: 24, largura: 18.75, altura: 58,
        acao: ACOES.OLHAR,
        texto: 'Fundo, cheio de casaco velho. Cabe uma pessoa. Não cabe uma saída.',
        relevo: 0.2,
        naCacada: true,
      }),
      areaNova({
        id: 'porta',
        nome: 'A porta do quarto',
        x: 70, y: 20, largura: 22.5, altura: 62,
        acao: ACOES.OLHAR,
        texto: 'A maçaneta está fria. Do outro lado, o corredor.',
        relevo: 0.1,
        naCacada: true,
      }),
      areaNova({
        id: 'passagem',
        nome: 'Sair pelo corredor',
        x: 70, y: 20, largura: 22.5, altura: 62,
        acao: ACOES.TROCAR_MAPA,
        /* Presa ao mestre, e no mesmo lugar da porta: o ponto de sair só
           acende quando ele decide que dá para sair. Antes disso, clicar
           na porta é olhar a porta. */
        liberacao: LIBERACAO.PELO_MESTRE,
        destino: null,
        relevo: 0.1,
      }),
    ],
  });
}
