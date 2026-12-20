import { useCallback, useEffect, useRef, useState } from 'react';
import {
  SIM, NAO, perguntaDeExclusao, decisaoDaTecla, oQueMaisVaiSumir,
} from './confirmacao.mjs';
import './confirmacao.css';

/**
 * A CONFIRMAÇÃO, COMO UMA PROMESSA
 *
 * `confirmarExclusao('A porta do porão')` devolve uma Promise que resolve
 * em true ou false. Quem chama escreve:
 *
 *     if (!await confirmarExclusao(cena.nome)) return;
 *     await apagar(cena.id);
 *
 * Isto é de propósito, e a alternativa foi tentada: deixar cada tela
 * guardar um estado `confirmando` e um `alvoParaApagar` significa repetir
 * a mesma máquina de estados em vinte lugares, e num deles ela vai sair
 * diferente. Uma função que espera a resposta cabe em uma linha e não dá
 * para implementar errado.
 *
 * `<Confirmacao/>` precisa estar montado uma vez na raiz. Sem ele, a
 * promessa nunca resolve — então ele NÃO fica em silêncio: avisa no
 * console, porque uma exclusão que não acontece e não diz nada é pior que
 * uma que falha.
 */

let pedir = null;

export function confirmarExclusao(nome, opcoes = {}) {
  if (!pedir) {
    console.error(
      '<Confirmacao/> não está montado: a exclusão de "%s" foi cancelada por segurança.', nome,
    );
    return Promise.resolve(false);
  }
  return pedir({ nome, ...opcoes });
}

export default function Confirmacao() {
  const [pergunta, setPergunta] = useState(null);
  const refDoNao = useRef(null);
  const refDeQuemChamou = useRef(null);

  useEffect(() => {
    pedir = (opcoes) => new Promise((resolver) => {
      /* De quem era o foco antes, para devolver depois. Quem cancelou
         volta para o botão que apertou, não para o começo da página. */
      refDeQuemChamou.current = document.activeElement;
      setPergunta({ ...opcoes, resolver });
    });
    return () => { pedir = null; };
  }, []);

  const responder = useCallback((resposta) => {
    setPergunta((atual) => {
      atual?.resolver?.(resposta);
      return null;
    });
    /* O foco volta no quadro seguinte, quando o diálogo já saiu. */
    requestAnimationFrame(() => {
      const voltar = refDeQuemChamou.current;
      if (voltar && document.contains(voltar)) voltar.focus?.();
    });
  }, []);

  /* O foco nasce no "Não". É o que faz do Enter a tecla segura. */
  useEffect(() => { if (pergunta) refDoNao.current?.focus(); }, [pergunta]);

  useEffect(() => {
    if (!pergunta) return undefined;
    const aoTeclar = (evento) => {
      if (decisaoDaTecla(evento.key) === 'cancelar') {
        evento.preventDefault();
        evento.stopPropagation();
        responder(false);
        return;
      }
      /* A armadilha do foco: Tab não pode sair do diálogo e levar o dedo
         para um botão de apagar que está atrás dele. */
      if (evento.key !== 'Tab') return;
      const botoes = [refDoNao.current, refDoNao.current?.nextElementSibling].filter(Boolean);
      if (botoes.length < 2) return;
      const [primeiro, ultimo] = evento.shiftKey ? [botoes[0], botoes[1]] : [botoes[1], botoes[0]];
      if (document.activeElement === primeiro) { evento.preventDefault(); ultimo.focus(); }
    };
    window.addEventListener('keydown', aoTeclar, true);
    return () => window.removeEventListener('keydown', aoTeclar, true);
  }, [pergunta, responder]);

  if (!pergunta) return null;

  /* `detalhes` é a lista escrita à mão; `tambem` continua sendo a lista do
     que some junto, com a frase de sempre. Uma ação que não apaga nada usa
     a primeira. */
  const extras = pergunta.detalhes?.length
    ? pergunta.detalhes
    : oQueMaisVaiSumir(pergunta.tambem);

  return (
    <div className="confirmacao-fundo" onPointerDown={e => e.target === e.currentTarget && responder(false)}>
      <div className="confirmacao" role="alertdialog" aria-modal="true" aria-labelledby="confirmacao-pergunta">
        <p className="confirmacao-pergunta" id="confirmacao-pergunta">
          {/* Pergunta escrita à mão quando a ação NÃO é exclusão. Nem toda
              confirmação apaga coisa: girar a chave das contas não apaga
              nada, e a mesma tela diz isso com todas as letras — "Sim,
              excluir" ali embaixo seria a tela contradizendo o próprio
              aviso. Sem `pergunta`, o texto é o de sempre. */}
          {pergunta.pergunta || perguntaDeExclusao(pergunta.nome, pergunta.generico)}
        </p>
        {extras && <p className="confirmacao-extras">{extras}</p>}
        <div className="confirmacao-botoes">
          {/* "Não" vem primeiro na ordem do DOM e do foco. A ordem visual
              põe o perigoso à direita, onde o dedo não chega por acidente. */}
          <button type="button" ref={refDoNao} className="confirmacao-nao" onClick={() => responder(false)}>
            {pergunta.nao || NAO}
          </button>
          <button type="button" className="confirmacao-sim" onClick={() => responder(true)}>
            {pergunta.sim || SIM}
          </button>
        </div>
      </div>
    </div>
  );
}
