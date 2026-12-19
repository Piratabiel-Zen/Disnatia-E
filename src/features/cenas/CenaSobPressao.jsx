import { useEffect, useRef } from 'react';
import {
  FASES, ORDEM_DAS_FASES, EFEITO_DA_FASE,
  rotasLegiveis, sinalDaFase,
} from './perseguicao.mjs';
import './cena-sob-pressao.css';

/**
 * A CENA SOB PRESSÃO
 *
 * A camada de urgência por cima da cena interativa. Duas peças: o que a
 * mesa vê (o sinal da fase e as rotas) e o que o mestre conduz (Pressão).
 *
 * A REGRA QUE MANDA AQUI, e que o pedido escreve com todas as letras:
 *
 *   "Nenhum efeito pode esconder a escolha, interromper o clique ou
 *    forçar o jogador a adivinhar onde clicar."
 *
 * Então o véu da caçada é `pointer-events: none` e fica ABAIXO das rotas
 * na pilha. A urgência se faz com cor, som e texto — nunca cobrindo o que
 * precisa ser apertado. Um efeito que atrapalha o clique não é tensão: é
 * um bug que parece tensão, e numa mesa ao vivo a diferença some.
 *
 * E o sinal da fase vem SEMPRE escrito, além do som. Quem joga no
 * silencioso, sem fone ou com o som desligado recebe a mesma informação.
 * Uma mudança de fase que só se ouve é uma mudança que metade da mesa
 * não recebe.
 */
export default function CenaSobPressao({
  estado, mestre,
  aoTrocarFase, aoAvancar, aoReverter, aoPausar, aoRetomar, aoEncerrar, aoEscolherRota,
}) {
  const refDoSinal = useRef(null);
  const faseAnterior = useRef('');

  /* O sinal da fase é anunciado para leitor de tela quando muda. Sem
     isto, quem navega por áudio descobre a caçada ao tentar clicar. */
  useEffect(() => {
    if (!estado?.correndo) return;
    if (faseAnterior.current === estado.fase) return;
    faseAnterior.current = estado.fase;
    const alvo = refDoSinal.current;
    if (alvo) { alvo.textContent = sinalDaFase(estado); }
  }, [estado?.fase, estado?.correndo, estado?.pausada]);

  if (!estado?.correndo) {
    /* Encerrada, a camada some por completo: nenhum resíduo, nenhuma
       barra apagada, nenhum efeito parado. */
    return mestre ? (
      <div className="cps-mestre cps-desligada">
        <button type="button" className="cps-comecar" onClick={() => aoTrocarFase?.(FASES.EXPLORACAO)}>
          Pôr a cena sob pressão
        </button>
      </div>
    ) : null;
  }

  const rotas = rotasLegiveis(estado);
  const efeito = EFEITO_DA_FASE[estado.fase] || {};

  return (
    <>
      {/*
        O VÉU. Uma camada de cor, desenhada uma vez, que escurece as bordas
        e aperta o enquadramento. Não é blur — `filter: blur()` numa camada
        do tamanho da tela é reconvoluído a cada quadro, e em tela cheia
        essa camada é a tela toda. E não pisca: luz estroboscópica está
        proibida no pedido, e com razão.
      */}
      <div
        className="cps-veu"
        data-fase={estado.fase}
        data-pausada={estado.pausada ? 'sim' : 'nao'}
        aria-hidden="true"
      />

      {/* O SINAL, sempre escrito. */}
      <p className="cps-sinal" data-fase={estado.fase}>
        <span className="cps-fase">{efeito.nome}</span>
        <span className="cps-texto" ref={refDoSinal} role="status" aria-live="polite">
          {sinalDaFase(estado)}
        </span>
      </p>

      {/* AS ROTAS. Acima do véu na pilha, com alvo grande, e com o custo
          escrito embaixo de cada uma — a escolha tem de ser informada,
          não adivinhada. */}
      {rotas.length > 0 && (
        <div className="cps-rotas" role="group" aria-label="O que você faz">
          {rotas.map(rota => (
            <button
              key={rota.id}
              type="button"
              className="cps-rota"
              data-escolhida={estado.rotaEscolhida === rota.id ? 'sim' : 'nao'}
              onClick={() => aoEscolherRota?.(rota.id)}
            >
              <strong>{rota.nome}</strong>
              <small>{rota.custo}</small>
            </button>
          ))}
        </div>
      )}

      {/* PRESSÃO — o controle do mestre. Mostra a fase e a ação principal;
          pausa, retoma e encerra sem trocar de tela. */}
      {mestre && (
        <div className="cps-mestre">
          <span className="cps-mestre-fase">{efeito.nome}</span>

          {estado.fase !== FASES.RASTRO && (
            <button type="button" className="cps-principal" onClick={() => aoAvancar?.()}>
              {estado.fase === FASES.EXPLORACAO ? 'Levantar suspeita'
                : estado.fase === FASES.SUSPEITA ? 'Começar a caçada'
                  : 'Deixar o rastro'}
            </button>
          )}

          {estado.pausada
            ? <button type="button" onClick={() => aoRetomar?.()}>Retomar</button>
            : <button type="button" onClick={() => aoPausar?.()}>Pausar</button>}

          <button type="button" className="cps-encerrar" onClick={() => aoEncerrar?.()}>
            Encerrar
          </button>

          {/* MAIS AÇÕES. O reverter mora aqui, num menu secundário, porque
              é raro e porque um botão de desfazer ao lado do de avançar é
              um desfazer apertado por engano. */}
          <details className="cps-mais">
            <summary>Mais ações</summary>
            <div className="cps-mais-corpo">
              {estado.faseAnterior && (
                <button type="button" onClick={() => aoReverter?.()}>
                  Voltar para {EFEITO_DA_FASE[estado.faseAnterior]?.nome}
                </button>
              )}
              <div className="cps-pular" role="group" aria-label="Pular para uma fase">
                {ORDEM_DAS_FASES.filter(f => f !== estado.fase).map(f => (
                  <button key={f} type="button" onClick={() => aoTrocarFase?.(f)}>
                    {EFEITO_DA_FASE[f].nome}
                  </button>
                ))}
              </div>
              <small className="cps-nota">
                Voltar a fase não desfaz inventário, dados nem o que a mesa escolheu.
              </small>
            </div>
          </details>
        </div>
      )}
    </>
  );
}
