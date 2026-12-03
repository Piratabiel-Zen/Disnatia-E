/**
 * ANDAR PELO TECLADO
 *
 * Um passo por tecla apertada bastava para corrigir a posição, mas não
 * para JOGAR: ninguém foge de uma coisa aos solavancos, e na diagonal
 * não dava para ir de jeito nenhum — duas teclas ao mesmo tempo viravam
 * dois passos em L.
 *
 * Então o teclado deixou de contar teclas e passou a contar DIREÇÃO: o
 * mapa guarda quais teclas estão seguradas e pergunta, a cada quadro,
 * para onde isso aponta. Soltar uma das duas na diagonal continua a
 * caminhada na outra, sem parar e recomeçar.
 *
 * Setas e WASD juntos de propósito: num teclado pequeno, sem bloco
 * numérico, a mão esquerda no WASD é mais confortável que a direita nas
 * setas — e quem já está com a mão no mouse usa as setas. Nenhuma das
 * duas é "a certa".
 */

/** De tecla para eixo. Minúsculas porque `event.key` segue o Caps Lock. */
const EIXOS = Object.freeze({
  arrowleft: [-1, 0], a: [-1, 0],
  arrowright: [1, 0], d: [1, 0],
  arrowup: [0, -1], w: [0, -1],
  arrowdown: [0, 1], s: [0, 1],
});

export const ehTeclaDeAndar = tecla => Object.hasOwn(EIXOS, String(tecla || '').toLowerCase());

/**
 * Para onde aponta o conjunto de teclas seguradas.
 *
 * Teclas opostas se anulam em vez de brigar: quem segura esquerda e
 * direita ao mesmo tempo quer parar, não tremer.
 */
export function direcaoDasTeclas(teclas) {
  let dx = 0, dy = 0;
  for (const tecla of teclas || []) {
    const eixo = EIXOS[String(tecla).toLowerCase()];
    if (!eixo) continue;
    dx += eixo[0];
    dy += eixo[1];
  }
  return { dx: Math.sign(dx), dy: Math.sign(dy) };
}

/** O passo, já em porcentagem do mapa e preso dentro das bordas. */
export function passoNoMapa(token, { dx, dy }, { mapWidth, mapHeight, tokenSize, fracao = 1 } = {}) {
  const width = Math.max(1, Number(mapWidth) || 1);
  const height = Math.max(1, Number(mapHeight) || 1);
  const size = Math.max(1, Number(tokenSize) || 1);

  /* Na diagonal o passo inteiro em cada eixo andaria 1,41 vezes mais
     rápido que em linha reta — o boneco correria mais de lado do que de
     frente, e a mesa sente isso mesmo sem saber dizer o quê. */
  const obliquo = dx && dy ? Math.SQRT1_2 : 1;
  const passoX = (size / width) * 100 * fracao * obliquo;
  const passoY = (size / height) * 100 * fracao * obliquo;
  const meioX = (size / 2 / width) * 100;
  const meioY = (size / 2 / height) * 100;

  return {
    x: Math.min(100 - meioX, Math.max(meioX, Number(token?.x || 0) + dx * passoX)),
    y: Math.min(100 - meioY, Math.max(meioY, Number(token?.y || 0) + dy * passoY)),
  };
}

/**
 * Um passo por tecla — como era antes, e ainda usado por quem só quer
 * acertar a posição com um toque.
 */
export function posicaoAposSeta(token, key, medidas) {
  return passoNoMapa(token, direcaoDasTeclas([key]), medidas);
}
