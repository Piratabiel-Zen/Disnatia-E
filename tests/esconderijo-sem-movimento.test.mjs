/**
 * O ESCONDERIJO NÃO PODE PARECER UMA TELA PRETA
 *
 * O defeito chegou assim: "quando o personagem se esconde, a tela fica toda
 * preta e ele simplesmente some. E ele tem que reiniciar o site para
 * conseguir jogar de novo."
 *
 * Eram TRÊS problemas empilhados, e eu consertei dois antes de entender o
 * terceiro:
 *
 *   1. Não havia saída durante a espera. O botão só era desenhado em
 *      "passou" e "pego"; em "esperando", que é onde a pessoa fica a maior
 *      parte do tempo, não havia nenhum. Recarregar era a única saída.
 *   2. "Fique quieto." piscava entre 34% e 72% de opacidade, italico cinza
 *      sobre #050507. Não lia como cena: lia como tela apagada.
 *   3. A ENCENAÇÃO ACABAVA. A sombra atravessava a fresta uma vez em 2,1s,
 *      com `both`, e parava para sempre. Passados três segundos a tela
 *      ficava imóvel pelo tempo que o Mestre levasse — minutos, em mesa.
 *
 * O terceiro é o que fazia a descrição ser literalmente verdadeira mesmo
 * depois dos dois primeiros consertos, e é o que estes testes guardam.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { linhaDaEspera } from '../src/features/oneshot/esperaNoEscuro.mjs';

const css = readFileSync(new URL('../src/features/oneshot/esconderijo.css', import.meta.url), 'utf8');
const jsx = readFileSync(new URL('../src/features/oneshot/Esconderijo.jsx', import.meta.url), 'utf8');
const semComentarios = css.replace(/\/\*[\s\S]*?\*\//g, '');

/* O bloco de uma regra, para conferir o que está DENTRO dela. */
function regra(seletor) {
  const i = semComentarios.indexOf(seletor);
  if (i === -1) return '';
  const abre = semComentarios.indexOf('{', i);
  return semComentarios.slice(abre, semComentarios.indexOf('}', abre));
}

/* ═══════════ A ESPERA NÃO PODE MORRER ═══════════ */

test('a espera tem movimento que não acaba', () => {
  /* `both` numa animação que roda uma vez = a tela congela no último
     quadro. Era isso. Agora as passagens são infinitas. */
  for (const alvo of ['.esc-sombra-a', '.esc-sombra-b']) {
    const bloco = regra(`.esc[data-fase="esperando"] ${alvo}`);
    assert.ok(bloco, `${alvo} precisa de animação na espera`);
    assert.match(bloco, /infinite/,
      `${alvo}: a espera é indefinida, então o movimento dela tem de ser infinito`);
    assert.ok(!/\bboth\b/.test(bloco),
      `${alvo}: "both" congela no último quadro, que é o defeito original`);
  }
});

test('as duas sombras não batem no mesmo ritmo', () => {
  /* Um vulto a cada 9 segundos cravados é um metrônomo, e metrônomo
     tranquiliza — o oposto do que esta tela quer. Dois ciclos de durações
     diferentes só voltam a coincidir muito depois. */
  const tempos = ['.esc-sombra-a', '.esc-sombra-b'].map(alvo => {
    const m = regra(`.esc[data-fase="esperando"] ${alvo}`).match(/animation:[^;]*?([\d.]+)s/);
    return m ? Number(m[1]) : null;
  });
  assert.ok(tempos.every(t => t && t >= 6),
    `passagem rápida demais vira pisca-pisca: ${tempos}`);
  assert.notEqual(tempos[0], tempos[1],
    'durações iguais voltam a coincidir todo ciclo, e aí o olho prevê');
});

test('a fresta tem luz, que é o ponto de apoio do olho', () => {
  /* Tela sem onde pousar o olho lê como tela apagada. O miolo da fresta
     era rgba(28,24,20,.72), quase igual ao fundo #050507. */
  const bloco = regra('.esc-fresta');
  const claros = [...bloco.matchAll(/rgba\((\d+),(\d+),(\d+),([\d.]+)\)/g)]
    .map(m => ({ lum: (+m[1] + +m[2] + +m[3]) / 3, a: +m[4] }))
    .filter(c => c.lum > 120 && c.a > 0.3);
  assert.ok(claros.length >= 1,
    'a fresta precisa de pelo menos um tom claro de verdade, senão some no fundo');
});

/* ═══════════ A SAÍDA ═══════════ */

test('existe saída em toda fase, e durante a espera também', () => {
  const trecho = jsx.slice(jsx.indexOf("fase === 'esperando'"));
  assert.match(trecho.slice(0, 1200), /esc-sair-quieto/,
    'sem botão na espera, a pessoa recarrega o site para sair do armário');
  assert.match(jsx, /evento\.key !== 'Escape'/, 'o Escape também precisa sair');
  const bloco = regra('.esc-sair-quieto');
  assert.match(bloco, /min-height:44px/, 'alvo de toque de 44px');
});

/* ═══════════ A LINHA QUE PROVA QUE O JOGO ESTÁ VIVO ═══════════ */

test('a frase da espera muda conforme ela se arrasta', () => {
  const inicio = linhaDaEspera(0);
  assert.equal(inicio, 'Fique quieto.');
  assert.equal(linhaDaEspera(5), inicio, 'nos primeiros segundos não muda nada');

  const vistas = new Set();
  for (const s of [0, 20, 40, 90, 600]) vistas.add(linhaDaEspera(s));
  assert.ok(vistas.size >= 3,
    'a espera precisa visivelmente progredir: é a prova de que a tela não travou');

  /* Valor estranho não pode apagar a frase: sem texto, tela preta. */
  for (const ruim of [undefined, null, NaN, -5, 'oito']) {
    assert.equal(linhaDaEspera(ruim), inicio, `${ruim} devia cair na primeira linha`);
  }
});

test('nenhuma frase da espera entrega o resultado', () => {
  /* "O mestre resolve testes e consequências segundo o sistema da mesa."
     A tela descreve o corpo de quem está parado no escuro, que é a única
     coisa que o jogador sabe — nunca se foi visto ou não. */
  const proibidas = /encontrad|pego|achou|te viu|passou|salvo|escapou|morte|dano/i;
  for (const s of [0, 14, 32, 58, 300]) {
    assert.ok(!proibidas.test(linhaDaEspera(s)),
      `"${linhaDaEspera(s)}" adianta o que só o Mestre decide`);
  }
});

test('a troca de frase é vista, não acontece entre dois piscares', () => {
  /* Sem `key`, o React troca o texto dentro do mesmo nó: a animação de
     entrada não reinicia e a prova de vida passa despercebida — que é o
     problema inteiro. */
  assert.match(jsx, /className="esc-quieto" key=\{linhaDaEspera/,
    'a linha precisa de key para remontar e reanimar');
  assert.match(semComentarios, /@keyframes escEntraLinha/);
});

/* ═══════════ SEM MOVIMENTO, E AINDA LEGÍVEL ═══════════ */

test('quem pede menos movimento consegue parar as sombras', () => {
  /*
    A ARMADILHA DE ESPECIFICIDADE, QUE JÁ ME MORDEU NESTE TRABALHO.

    `html[data-motion="reduced"] .esc-sombra` vale (0,2,1).
    `.esc[data-fase="esperando"] .esc-sombra-a` vale (0,3,0) e GANHA.

    Então a regra de parar precisa repetir o caminho inteiro. Sem isso ela
    perde calada, e quem pediu para o site parar de se mexer vê dois vultos
    atravessando a fresta assim mesmo.
  */
  assert.match(semComentarios,
    /html\[data-motion="reduced"\] \.esc\[data-fase="esperando"\] \.esc-sombra-a/,
    'a regra de parar precisa de especificidade igual ou maior que a de ligar');
  assert.match(semComentarios,
    /html\[data-motion="reduced"\] \.esc\[data-fase="esperando"\] \.esc-sombra-b/);
});

test('sem movimento a frase continua legível', () => {
  /* `animation:none` sozinho deixa o elemento no estado inicial do `both`,
     que é opacity 0 — a tela preta de volta, para quem pediu menos
     movimento. */
  const i = semComentarios.lastIndexOf('html[data-motion="reduced"] .esc-quieto{');
  assert.ok(i > 0, 'falta devolver a opacidade da frase sem movimento');
  const bloco = semComentarios.slice(semComentarios.indexOf('{', i), semComentarios.indexOf('}', i));
  const m = bloco.match(/opacity:([\d.]+)/);
  assert.ok(m && Number(m[1]) >= 0.7,
    `sem movimento a frase precisa de opacidade alta, veio ${m?.[1]}`);
});

/* ═══════════ O CUSTO ═══════════ */

test('nada que anima na espera carrega filtro', () => {
  /* Medido neste projeto: a EXISTÊNCIA de um filtro num elemento animado
     custa mais que o raio dele (blur(2px) 166ms, blur(13px) 183ms, sem
     filtro 66ms). Esta tela roda em celular, de madrugada. */
  for (const alvo of ['.esc-sombra', '.esc-fresta', '.esc-quieto']) {
    const bloco = regra(alvo);
    assert.ok(!/filter:/.test(bloco), `${alvo} não pode ter filtro: ele anima`);
  }
});
