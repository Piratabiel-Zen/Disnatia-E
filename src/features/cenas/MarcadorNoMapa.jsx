import { useCallback } from 'react';
import { pontoVisivel } from './cena.mjs';
import './marcador-no-mapa.css';

/**
 * O PONTO NO MAPA
 *
 * O que leva do mapa para a cena. Mora nas MESMAS coordenadas por cento
 * que os tokens já usam (`left: 42%`), de propósito: o mapa inteiro já
 * resolveu zoom, arrasto e tela cheia para os tokens, e um marcador que
 * reaproveita esse sistema herda a solução em vez de precisar da sua.
 * Inventar aqui um posicionamento em pixel seria reabrir, só para o
 * marcador, um problema que o mapa já não tem.
 *
 * Ele é discreto: um losango pequeno com um anel. Não é um botão grande
 * escrito "CENA" — o mapa é um mapa, e o que o mestre desenhou nele
 * continua sendo o assunto.
 */
export default function MarcadorNoMapa({
  cenas = [], membro, mestre, aoAbrir,
}) {
  const uid = String(membro?.uid || '');

  const abrir = useCallback((cena) => { aoAbrir?.(cena); }, [aoAbrir]);

  const visiveis = cenas.filter(cena => cena.ponto && pontoVisivel(
    { ...cena.ponto, publicoDoPonto: cena.ponto.publicoDoPonto },
    uid, mestre,
  ));

  if (!visiveis.length) return null;

  return (
    <>
      {visiveis.map((cena) => {
        const { x = 50, y = 50, publicoDoPonto } = cena.ponto;
        const restrito = publicoDoPonto && publicoDoPonto.quem !== 'todos';
        return (
          <button
            key={cena.id}
            type="button"
            className="marcador-de-cena"
            data-restrito={restrito ? 'sim' : 'nao'}
            style={{ left: `${x}%`, top: `${y}%` }}
            onClick={() => abrir(cena)}
            aria-label={`Entrar na cena: ${cena.nome}`}
            title={mestre && restrito ? `${cena.nome} (só quem você escolheu vê)` : cena.nome}
          >
            <span className="marcador-anel" aria-hidden="true" />
            <span className="marcador-nome">{cena.nome}</span>
          </button>
        );
      })}
    </>
  );
}
