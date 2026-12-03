/**
 * A VIDA EM QUADRADINHOS
 *
 * "❤ 0/15" é um número: para saber como alguém está, a pessoa lê, divide
 * e compara. Quadradinhos são uma quantidade — a mesa vê de relance
 * quanto sobrou, do outro lado da sala, sem ler nada.
 *
 * O número continua existindo onde se lê com calma (a ficha). No mapa,
 * durante a cena, o que importa é "ela está quase acabando", e isso uma
 * fileira de quadrados diz melhor que qualquer algarismo.
 *
 * TEM UM LIMITE, E ELE É DE PROPÓSITO
 *
 * Trinta quadradinhos num token de quarenta pixels viram uma linha
 * cinza: a mesma mancha para 30 e para 24, que é o oposto de ler de
 * relance. Passando do limite, a barra de sempre volta — ela não mente,
 * só é menos imediata.
 */

/** Acima disto, quadradinho vira mancha e a barra volta. */
export const MAXIMO_DE_QUADRADOS = 20;

const inteiro = (valor, padrao = 0) => {
  const n = Math.round(Number(valor));
  return Number.isFinite(n) ? n : padrao;
};

/**
 * Os quadradinhos de um token, do primeiro ao último.
 *
 * Devolve a lista inteira, inclusive os vazios: o espaço que falta é
 * informação tanto quanto o que sobra. Sem os vazios, quem está com 3 de
 * 15 e quem está com 3 de 4 desenham igual.
 *
 * `bonus` são os pontos temporários, que se gastam primeiro e por isso
 * aparecem no fim da fileira, em outra cor — a mesma ordem em que somem.
 */
export function quadradosDeVida({ vida, maximo, bonus = 0 } = {}) {
  const teto = Math.max(0, inteiro(maximo));
  if (!teto || teto > MAXIMO_DE_QUADRADOS) return [];

  const extra = Math.max(0, Math.min(teto, inteiro(bonus)));
  const base = Math.max(0, teto - extra);
  const atual = Math.max(0, Math.min(teto, inteiro(vida)));
  const cheiosDaBase = Math.min(base, atual);
  const cheiosDoBonus = Math.max(0, atual - base);

  return [
    ...Array.from({ length: base }, (_, i) => (i < cheiosDaBase ? 'cheio' : 'vazio')),
    ...Array.from({ length: extra }, (_, i) => (i < cheiosDoBonus ? 'bonus' : 'vazio')),
  ];
}

/** A barra continua valendo quando o quadradinho não cabe. */
export const cabeEmQuadrados = maximo => {
  const teto = inteiro(maximo);
  return teto > 0 && teto <= MAXIMO_DE_QUADRADOS;
};
