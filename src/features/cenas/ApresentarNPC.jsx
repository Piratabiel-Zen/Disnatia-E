import { useCallback, useEffect } from 'react';
import {
  FORMATOS, oQueMostrar, temProxima, quemEstaNaConversa,
} from './npc.mjs';
import './apresentar-npc.css';

/**
 * O NPC NA TELA
 *
 * Uma faixa na parte de baixo da cena, não uma camada por cima dela. A
 * diferença importa: o pedido diz que o jogador "conhece NPCs" DENTRO da
 * exploração, então o cenário tem de continuar visível atrás. Uma camada
 * que tapa a cena transforma o encontro numa interrupção.
 *
 * A regra que organiza tudo: SEM FALA DIGITADA, SEM CAIXA DE FALA. O
 * mestre narra com a boca; a tela mostra quem chegou. Uma caixa vazia
 * embaixo de um retrato anuncia que falta alguma coisa, e o que falta não
 * falta — o mestre está falando.
 */
export default function ApresentarNPC({
  npc, estado, mestre, presencas = [],
  aoAvancar, aoVoltar, aoFechar,
}) {
  const mostra = oQueMostrar(estado, npc);

  /* Escape fecha, e só para o mestre: fechar o NPC é condução, e um
     jogador que apertasse Escape sumiria com o NPC da mesa inteira. */
  const fechar = useCallback(() => { if (mestre) aoFechar?.(); }, [mestre, aoFechar]);

  useEffect(() => {
    if (!mostra || !mestre) return undefined;
    const aoTeclar = (evento) => {
      if (evento.key === 'Escape') { evento.stopPropagation(); fechar(); return; }
      /* Setas para conduzir: a mão do mestre já está no teclado narrando. */
      if (evento.key === 'ArrowRight') { evento.stopPropagation(); aoAvancar?.(); }
      if (evento.key === 'ArrowLeft') { evento.stopPropagation(); aoVoltar?.(); }
    };
    window.addEventListener('keydown', aoTeclar, true);
    return () => window.removeEventListener('keydown', aoTeclar, true);
  }, [mostra, mestre, fechar, aoAvancar, aoVoltar]);

  if (!mostra) return null;

  const naConversa = mestre ? quemEstaNaConversa(presencas) : [];

  return (
    <div className="npc" data-formato={mostra.formato} role="group" aria-label={`NPC: ${mostra.nome}`}>
      <div className="npc-figura">
        {mostra.retrato
          ? (
            <img
              className="npc-retrato" src={mostra.retrato} alt=""
              /* eager: este retrato É o encontro. Adiá-lo mostra um buraco
                 exatamente onde a mesa está olhando. */
              loading="eager" decoding="async" draggable="false"
            />
          )
          : <span className="npc-vazio" aria-hidden="true">◍</span>}
        <strong className="npc-nome">{mostra.nome}</strong>
      </div>

      {/* A caixa só quando há fala E o formato a pede. */}
      {mostra.comCaixa && (
        <p className="npc-fala">{mostra.fala}</p>
      )}

      {/* Fala sem caixa: uma linha solta sob o nome, sem moldura. É o meio
          termo de quem escreveu uma frase e não quer uma cena de diálogo. */}
      {mostra.fala && !mostra.comCaixa && (
        <p className="npc-linha">{mostra.fala}</p>
      )}

      {mestre && (
        <div className="npc-conducao">
          {/* ABRIR, AVANÇAR, FECHAR — os três verbos do pedido. Abrir mora
              na lista de NPCs; aqui ficam os dois que se usam com a cena
              no ar. O avançar some quando não há mais fala, em vez de
              ficar aceso sem fazer nada. */}
          {Number(estado?.fala || 0) > 0 && (
            <button type="button" onClick={() => aoVoltar?.()}>← Voltar</button>
          )}
          {temProxima(estado, npc) && (
            <button type="button" className="npc-avancar" onClick={() => aoAvancar?.()}>
              Avançar →
            </button>
          )}
          <button type="button" className="npc-fechar" onClick={fechar}>Encerrar</button>

          {/* QUEM ESTÁ OLHANDO AGORA — não quem poderia olhar. É o que
              ajuda o mestre a decidir se já pode avançar. */}
          <small className="npc-quem">
            {naConversa.length
              ? `Na cena: ${naConversa.map(p => p.nome).join(', ')}`
              : 'Ninguém com a cena aberta agora'}
          </small>
        </div>
      )}
    </div>
  );
}

export { FORMATOS };
