/**
 * Mede a fluidez em janelas curtas, sem manter um loop permanente.
 * A primeira resposta acontece em cerca de 1,6 s; janelas de duração fixa
 * também detectam computadores lentos sem esperar dezenas de frames.
 */
import { useEffect, useRef, useState } from 'react';
import { medianaDe, palcoInicial, proximoPalco } from './palcoAutomatico.mjs';

const DURACAO_JANELA_MS = 650;
const QUADROS_DE_AQUECIMENTO = 3;
const PAUSA_ENTRE_JANELAS_MS = 2200;
const PRIMEIRA_MEDIDA_MS = 900;

function palcoDoDispositivo() {
  try { return palcoInicial(typeof navigator === 'undefined' ? {} : navigator); }
  catch { return 0; }
}

export function usePalco(quality) {
  const [palco, setPalco] = useState(palcoDoDispositivo);
  const estado = useRef({ palco: palcoDoDispositivo(), folgas: 0 });

  useEffect(() => {
    document.documentElement.dataset.palco = String(palco);
  }, [palco]);

  useEffect(() => {
    if (quality !== 'cinematic') {
      estado.current = { palco: 0, folgas: 0 };
      setPalco(0);
      return undefined;
    }

    const inicial = palcoDoDispositivo();
    estado.current = { palco: inicial, folgas: 0 };
    setPalco(inicial);
    document.documentElement.dataset.palco = String(inicial);

    let vivo = true;
    let pedido = 0;
    let agendado = 0;

    const janela = () => {
      if (!vivo) return;
      if (document.hidden) return agendar();

      const intervalos = [];
      let anterior = performance.now();
      const inicio = anterior;
      let amostras = 0;
      const passo = agora => {
        if (!vivo) return;
        const dt = agora - anterior;
        anterior = agora;
        if (++amostras > QUADROS_DE_AQUECIMENTO && Number.isFinite(dt) && dt > 0) {
          intervalos.push(dt);
        }
        if (agora - inicio < DURACAO_JANELA_MS) {
          pedido = requestAnimationFrame(passo);
          return;
        }

        if (!document.hidden) {
          const seguinte = proximoPalco(estado.current, medianaDe(intervalos));
          if (seguinte.palco !== estado.current.palco) setPalco(seguinte.palco);
          estado.current = seguinte;
        }
        agendar();
      };
      pedido = requestAnimationFrame(passo);
    };

    const agendar = () => {
      if (vivo) agendado = window.setTimeout(janela, PAUSA_ENTRE_JANELAS_MS);
    };

    agendado = window.setTimeout(janela, PRIMEIRA_MEDIDA_MS);
    return () => {
      vivo = false;
      cancelAnimationFrame(pedido);
      window.clearTimeout(agendado);
    };
  }, [quality]);

  return palco;
}

export default usePalco;
