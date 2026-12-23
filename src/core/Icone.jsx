/**
 * OS ÍCONES, DESENHADOS
 *
 * ═══════════════════════════════════════════════════════════════════
 * POR QUE ISTO EXISTE
 * ═══════════════════════════════════════════════════════════════════
 *
 * O site usava caracteres como ícone: ✉ ▣ ▤ ▦ ◉ ◈ ☾ ✧ ◐ ◆ ✦ ✎ ⚙ ⬛ ☄ ← →
 * espalhados por quatro catálogos e várias telas.
 *
 * Isso não funciona, e eu não deduzi: eu vi. Na bolsa de itens o ◑ saía
 * como um triangulozinho. As fontes do projeto — Cinzel, IM Fell English,
 * Crimson Text — não têm esses caracteres, então o navegador cai numa
 * fonte de recurso qualquer, e a fonte de recurso é diferente em cada
 * máquina. O mesmo ícone vira coisas diferentes nos seis celulares da
 * mesa, e em alguns vira o retângulo vazio.
 *
 * Emoji é pior ainda num jogo de terror: ⚔️ ❤️ 🎲 📜 chegam coloridos,
 * arredondados e alegres, no meio de uma mesa que tenta ser sombria.
 *
 * ═══════════════════════════════════════════════════════════════════
 * COMO ELES FORAM DESENHADOS
 * ═══════════════════════════════════════════════════════════════════
 *
 * Traço gravado, não ícone de aplicativo. Um risco só, 1,5px, canto e
 * ponta vivos, nada de preenchimento chapado — a referência é marca de
 * buril e carimbo de arquivo, que é o mundo das três mesas.
 *
 * Regras que todos seguem, para o conjunto parecer um conjunto:
 *
 *   · caixa de 24, desenho dentro de 20, uma margem de 2 em volta;
 *   · `currentColor` sempre, nunca cor fixa: o ícone herda a tinta de
 *     quem o contém, e assim ele acompanha o tema da mesa de graça;
 *   · nenhum detalhe menor que 2px, porque eles aparecem a 16px;
 *   · `aria-hidden` por padrão — o nome ao lado é que é lido. Ícone
 *     sozinho recebe `titulo`, e aí vira imagem com nome.
 */
import React from 'react';

/* Cada desenho é só o miolo: o <svg> em volta é montado uma vez abaixo. */
const DESENHOS = {
  /* ── Documentos ───────────────────────────────────────────── */
  carta: <><path d="M3 6h18v12H3z" /><path d="M3 7l9 6 9-6" /></>,
  foto: <><path d="M3 5h18v14H3z" /><circle cx="8.5" cy="10" r="1.8" /><path d="M3 17l5-4 3.5 3L16 11l5 4" /></>,
  jornal: <><path d="M3 5h13v14H3z" /><path d="M16 9h5v8a2 2 0 0 1-2 2h-3" /><path d="M6 9h7M6 12h7M6 15h4" /></>,
  relatorio: <><path d="M5 3h10l4 4v14H5z" /><path d="M15 3v4h4" /><path d="M8 12h8M8 15h8M8 18h4" /></>,
  gravacao: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="2.2" /><path d="M12 4v3M12 17v3M4 12h3M17 12h3" /></>,
  objeto: <><path d="M12 3l7 5-2.6 10H7.6L5 8z" /><path d="M5 8h14M12 3l-4.4 5L12 21l4.4-13z" /></>,

  /* ── Aparições ────────────────────────────────────────────── */
  /* Chifres e cabeça. A primeira versão era uma lua crescente com um
     ponto, e a 16px virava um borrão — e ainda brigava com `vulto`, que já
     é a silhueta. Chifre é forma que sobrevive ao tamanho pequeno. */
  criatura: <><path d="M5 4c1.5 2.5 2 4.5 1.8 6.5M19 4c-1.5 2.5-2 4.5-1.8 6.5" /><path d="M6.8 10.5a5.2 5.2 0 0 0 10.4 0c0 5-2.3 9.5-5.2 9.5S6.8 15.5 6.8 10.5z" /><path d="M10 13.5h.01M14 13.5h.01" strokeWidth="2.2" /></>,
  cenario: <><path d="M3 5h18v14H3z" /><path d="M3 14l4.5-4 3.5 3.2L16 8l5 5" /><circle cx="7.5" cy="8.5" r="1.3" /></>,
  item: <><path d="M12 3l9 9-9 9-9-9z" /><path d="M8.5 12l3.5-3.5 3.5 3.5-3.5 3.5z" /></>,
  pagina: <><path d="M6 3h9l3 3v15H6z" /><path d="M15 3v3h3" /><path d="M9 10h6M9 13h6M9 16h3" /></>,
  simbolo: <><circle cx="12" cy="12" r="8.5" /><path d="M12 5.2l2 4.8 4.8.4-3.6 3.2 1.1 4.7L12 15.8 7.7 18.3l1.1-4.7L5.2 10.4l4.8-.4z" /></>,
  vulto: <><path d="M12 3a9 9 0 0 1 0 18z" /><path d="M12 3a9 9 0 0 0 0 18" strokeDasharray="2.5 2.5" /></>,

  /* ── Mural de investigação ────────────────────────────────── */
  /* Lupa limpa. Os riscos em volta da primeira versão viravam sujeira a
     16px, e lupa já diz "pista" sozinha. */
  pista: <><circle cx="10.5" cy="10.5" r="6" /><path d="M14.9 14.9L20.5 20.5" strokeWidth="2" /></>,
  suspeito: <><circle cx="12" cy="8" r="3.6" /><path d="M5 20.5c.8-4 3.6-6 7-6s6.2 2 7 6" /></>,
  local: <><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z" /><circle cx="12" cy="10" r="2.4" /></>,
  evento: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5.5l3.5 2.2" /></>,
  /* Dois alfinetes e o barbante entre eles. O triângulo com três
     círculos virava uma seta torta a 16px: detalhe demais para o
     tamanho. Dois pontos e um fio dizem "isto conversa com aquilo", que
     é a teoria inteira. */
  teoria: <><circle cx="6" cy="17.5" r="2.4" /><circle cx="18" cy="6.5" r="2.4" /><path d="M7.8 15.8L16.2 8.2" /></>,
  fotografia: <><path d="M3 7h4l1.5-2h7L17 7h4v12H3z" /><circle cx="12" cy="13" r="3.6" /></>,

  /* ── Regras e ficha ───────────────────────────────────────── */
  /* Uma lâmina, de ponta para cima. Duas cruzadas viravam um X com
     ruído em volta, e depois um chevron duplo — as duas tentativas
     falharam pelo mesmo motivo: detalhe que não cabe em 16 pixels. Uma
     espada diz combate sozinha. */
  combate: <><path d="M12 2.5v13" /><path d="M8.5 15.5h7" /><path d="M12 15.5v6M9.5 21.5h5" /></>,
  vida: <><path d="M12 20.5S3.5 15 3.5 9.2A4.7 4.7 0 0 1 12 6.4a4.7 4.7 0 0 1 8.5 2.8c0 5.8-8.5 11.3-8.5 11.3z" /></>,
  dado: <><path d="M12 2.5l8.5 4.9v9.2L12 21.5 3.5 16.6V7.4z" /><path d="M12 12l8.5-4.6M12 12v9.5M12 12L3.5 7.4" /></>,
  pergaminho: <><path d="M6 4h12v16H6z" /><path d="M6 4a2 2 0 0 0 0 4h2M18 20a2 2 0 0 0 0-4h-2" /><path d="M9 9h6M9 12h6M9 15h4" /></>,

  /* ── Marcas de interface ──────────────────────────────────── */
  fechar: <path d="M5.5 5.5l13 13M18.5 5.5l-13 13" />,
  /* A LIXEIRA MORA AQUI DE PROPÓSITO, COLADA NO `fechar`.
     O site tinha um `✕` que fechava painel ao lado de um `✕` que apagava
     conteúdo do banco para sempre — mesmo glifo, mesmo tamanho, ações
     opostas. Os dois desenhos ficam vizinhos no catálogo para que quem
     editar veja de uma vez que são duas coisas e não pode reaproveitar um
     pelo outro. Tampa, alça e corpo, sem os riscos internos: eles viram
     sujeira nos 14px da variante apertada, e tampa com alça já diz
     "lixeira" sozinha. */
  lixeira: <><path d="M3.5 6.5h17" /><path d="M9.5 6.5V3.5h5v3" /><path d="M6 6.5l1 14h10l1-14" /></>,
  mais: <path d="M12 5v14M5 12h14" />,
  menos: <path d="M5 12h14" />,
  verificado: <path d="M4.5 12.5l5 5 10-11" />,
  aviso: <><path d="M12 3.5L22 20.5H2z" /><path d="M12 9.5v5M12 17.5h.01" strokeWidth="2" /></>,
  relogio: <><circle cx="12" cy="12" r="8.5" /><path d="M12 6.5V12l4 2.5" /></>,
  alvo: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" /><path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4" /></>,
  /* A estrelinha decorativa que aparecia como ✦ por toda parte. Como
     desenho ela fica igual em toda máquina, e herda a tinta do tema. */
  marca: <path d="M12 2.5l2.4 7.1 7.1 2.4-7.1 2.4-2.4 7.1-2.4-7.1L2.5 12l7.1-2.4z" />,
  losango: <path d="M12 3l9 9-9 9-9-9z" />,
  nota: <><circle cx="7" cy="17.5" r="3" /><path d="M10 17.5V5l9-2v11" /><circle cx="16" cy="14" r="3" /></>,
  calor: <><path d="M8 20c-1.5-2 0-3.5 1-5s1-3-.5-4.5" /><path d="M13 20c-1.5-2 0-3.5 1-5s1-3-.5-4.5" /><path d="M3 20h18" /></>,
  peao: <><circle cx="12" cy="6.5" r="3" /><path d="M8.5 11h7l-1 4h-5z" /><path d="M6.5 20.5h11l-1.5-5.5h-8z" /></>,

  /* ── Navegação ────────────────────────────────────────────── */
  antes: <path d="M15 5l-7 7 7 7" />,
  depois: <path d="M9 5l7 7-7 7" />,
};

export const NOMES_DE_ICONE = Object.keys(DESENHOS);

/**
 * Um ícone.
 *
 * `titulo` só quando o ícone está SOZINHO, sem palavra ao lado — aí ele
 * vira imagem com nome e o leitor de tela o anuncia. Com texto ao lado ele
 * fica escondido, porque repetir "carta Carta" é ruído.
 */
export default function Icone({ nome, tamanho = 16, titulo = '', className = '' }) {
  const desenho = DESENHOS[nome];
  if (!desenho) return null;
  return (
    <svg
      className={`icone ${className}`.trim()}
      width={tamanho} height={tamanho} viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="1.5"
      strokeLinecap="square" strokeLinejoin="miter"
      role={titulo ? 'img' : undefined}
      aria-label={titulo || undefined}
      aria-hidden={titulo ? undefined : 'true'}
      focusable="false"
    >
      {titulo && <title>{titulo}</title>}
      {desenho}
    </svg>
  );
}
