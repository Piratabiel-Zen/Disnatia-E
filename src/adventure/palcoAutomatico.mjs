/**
 * Escolhe o quanto de cenografia a máquina consegue desenhar sem prejudicar
 * a mesa. O modo automático parte de um nível conservador em hardware pequeno
 * e corrige pela taxa real de quadros; a lógica do jogo nunca é reduzida.
 */
export const LIMITE_RUIM_MS = 29;
export const LIMITE_BOM_MS = 19;
export const MEDIDAS_PARA_SUBIR = 2;
export const PALCO_MAXIMO = 2;

/** Heurística inicial: RAM/CPU exposta pelo browser, quando disponível. */
export function palcoInicial({ deviceMemory, hardwareConcurrency } = {}) {
  const ram = Number(deviceMemory);
  const cores = Number(hardwareConcurrency);
  const temRam = Number.isFinite(ram) && ram > 0;
  const temCores = Number.isFinite(cores) && cores > 0;

  if ((temRam && ram <= 2) || (temRam && temCores && ram <= 4 && cores <= 4)) return 2;
  if ((temRam && ram <= 4) || (temCores && cores <= 4)
    || (temRam && temCores && ram <= 8 && cores <= 8)) return 1;
  return 0;
}

/** Mediana sem ordenar o array de quem chamou. */
export function medianaDe(amostras) {
  const lista = (amostras || []).filter(n => Number.isFinite(n) && n > 0).slice().sort((a, b) => a - b);
  if (!lista.length) return 0;
  const meio = lista.length >> 1;
  return lista.length % 2 ? lista[meio] : (lista[meio - 1] + lista[meio]) / 2;
}

/** Desce rápido quando a máquina sofre; só recupera após medições boas seguidas. */
export function proximoPalco({ palco = 0, folgas = 0 } = {}, mediana) {
  if (!Number.isFinite(mediana) || mediana <= 0) return { palco, folgas };

  if (mediana > LIMITE_RUIM_MS) {
    return { palco: Math.min(PALCO_MAXIMO, palco + 1), folgas: 0 };
  }

  if (palco > 0 && mediana < LIMITE_BOM_MS) {
    const folgasAgora = folgas + 1;
    if (folgasAgora >= MEDIDAS_PARA_SUBIR) return { palco: palco - 1, folgas: 0 };
    return { palco, folgas: folgasAgora };
  }

  return { palco, folgas: 0 };
}
