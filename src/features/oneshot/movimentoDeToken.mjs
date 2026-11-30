/**
 * Move um token por um passo correspondente ao seu tamanho visual.
 * As coordenadas do mapa são percentuais; o passo em pixels é convertido
 * separadamente para largura e altura, respeitando qualquer proporção do mapa.
 */
export function posicaoAposSeta(token, key, { mapWidth, mapHeight, tokenSize }) {
  const width = Math.max(1, Number(mapWidth) || 1);
  const height = Math.max(1, Number(mapHeight) || 1);
  const size = Math.max(1, Number(tokenSize) || 1);
  const stepX = (size / width) * 100;
  const stepY = (size / height) * 100;
  const halfX = (size / 2 / width) * 100;
  const halfY = (size / 2 / height) * 100;
  let dx = 0;
  let dy = 0;
  if (key === 'ArrowLeft') dx = -stepX;
  if (key === 'ArrowRight') dx = stepX;
  if (key === 'ArrowUp') dy = -stepY;
  if (key === 'ArrowDown') dy = stepY;
  return {
    x: Math.min(100 - halfX, Math.max(halfX, Number(token?.x || 0) + dx)),
    y: Math.min(100 - halfY, Math.max(halfY, Number(token?.y || 0) + dy)),
  };
}
