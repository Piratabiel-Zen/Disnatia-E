import { useState } from 'react';
import { useGovernanca, girarAChave, useMembrosDaMesa } from './useGovernanca';
import {
  DEGRAUS, EXPLICACAO, PAPEIS, podeGirarAChave, oQueMudaAoGirar,
  governancaDoDegrau, caminhoDoMembro,
} from './governanca.mjs';
import { confirmarExclusao } from '../../core/confirmacao.jsx';
import './chave-das-contas.css';

/**
 * A CHAVE DAS CONTAS, NA TELA
 *
 * Três decisões que valem explicar, porque cada uma vem de um jeito de
 * errar que eu queria evitar:
 *
 * 1. O DEGRAU DE HOJE APARECE PRIMEIRO, com o aviso do que ele significa,
 *    antes de qualquer botão. Quem abre esta tela precisa saber em que pé
 *    está antes de ver o que pode mudar — a ordem contrária convida a
 *    girar a chave para descobrir.
 *
 * 2. O CADASTRO DE MESTRE VEM ANTES DA CHAVE, visualmente, e a chave fica
 *    desabilitada até ele existir. Não é só a ordem bonita: é a trava
 *    contra se trancar do lado de fora, e ela também está nas regras do
 *    servidor. A tela mostra o porquê em vez de só desabilitar, porque
 *    botão apagado sem explicação faz a pessoa procurar defeito.
 *
 * 3. GIRAR PEDE CONFIRMAÇÃO COM A LISTA DO QUE MUDA, incluindo que nada é
 *    apagado. A pergunta que vem depois de "fecha a mesa?" é sempre "e
 *    some alguma coisa?", e respondê-la antes de ser perguntada é metade
 *    do trabalho.
 */
export default function ChaveDasContas({ membroReal, fichas = [] }) {
  const { governanca, degrau, carregando } = useGovernanca('dinastia-e');
  const { membros, cadastrar, remover } = useMembrosDaMesa('dinastia-e');
  const [girando, setGirando] = useState(false);
  const [recado, setRecado] = useState(null);

  const permissao = podeGirarAChave(governanca, membroReal);
  const souMestreCadastrado = String(membroReal?.papel || '') === PAPEIS.MESTRE;

  async function girar(degrauNovo) {
    const alvo = governancaDoDegrau(degrauNovo);
    const mudancas = oQueMudaAoGirar(governanca, alvo);
    const certeza = await confirmarExclusao(EXPLICACAO[degrauNovo].titulo, {
      pergunta: `Mudar a Dinastia E para "${EXPLICACAO[degrauNovo].titulo}"?`,
      detalhes: mudancas,
      sim: 'Sim, mudar',
      nao: 'Não, deixar como está',
    });
    if (!certeza) return;

    setGirando(true);
    const r = await girarAChave('dinastia-e', degrauNovo, {
      governancaAtual: governanca, registro: membroReal,
    });
    setGirando(false);
    setRecado(r.ok
      ? { tipo: 'ok', texto: `Pronto. A mesa está em "${EXPLICACAO[degrauNovo].titulo}".` }
      : { tipo: 'erro', texto: r.motivo });
  }

  if (carregando) return <p className="chv-carregando">Lendo como a mesa está…</p>;

  const atual = EXPLICACAO[degrau];

  return (
    <section className="chv">
      <header className="chv-agora" data-degrau={degrau}>
        <span className="chv-rotulo">A Dinastia E está</span>
        <strong>{atual.titulo}</strong>
        <p>{atual.resumo}</p>
        <p className="chv-aviso">{atual.aviso}</p>
      </header>

      {/* O cadastro vem antes, e a tela diz por quê. */}
      {!souMestreCadastrado && (
        <div className="chv-trava">
          <strong>Antes de mudar qualquer coisa, cadastre-se como Mestre.</strong>
          <p>{permissao.motivo}</p>
          <button
            type="button"
            className="chv-virar-mestre"
            onClick={async () => {
              const r = await cadastrar({
                uid: membroReal?.uid, nome: membroReal?.nome, papel: PAPEIS.MESTRE,
              });
              if (!r.ok) setRecado({ tipo: 'erro', texto: r.motivo });
            }}
          >
            Cadastrar-me como Mestre
          </button>
        </div>
      )}

      <div className="chv-degraus">
        {Object.values(DEGRAUS).map(d => {
          const e = EXPLICACAO[d];
          const atualAqui = d === degrau;
          return (
            <article key={d} className="chv-degrau" data-atual={atualAqui || undefined}>
              <h4>{e.titulo}</h4>
              <p>{e.resumo}</p>
              <p className="chv-nota">{e.aviso}</p>
              <button
                type="button"
                onClick={() => girar(d)}
                disabled={atualAqui || girando || !permissao.pode}
              >
                {atualAqui ? 'É como está' : `Mudar para ${e.titulo}`}
              </button>
            </article>
          );
        })}
      </div>

      {recado && <p className={`chv-recado chv-${recado.tipo}`} role="status">{recado.texto}</p>}

      <section className="chv-membros">
        <h4>Quem está cadastrado</h4>
        {!membros.length && (
          <p className="chv-nota">
            Ninguém ainda. Com a chave desligada isso não faz diferença — o site trata
            todo visitante como Mestre, que é o motivo de ela existir.
          </p>
        )}
        <ul>
          {membros.map(m => (
            <li key={m.uid}>
              <span className="chv-nome">{m.nome || m.uid}</span>
              <span className="chv-papel" data-papel={m.papel}>{m.papel}</span>
              {m.fichaId && (
                <span className="chv-ficha">
                  {fichas.find(f => f.id === m.fichaId)?.nome || 'ficha'}
                </span>
              )}
              <button
                type="button"
                onClick={async () => {
                  const r = await remover(m);
                  if (!r.ok) setRecado({ tipo: 'erro', texto: r.motivo });
                }}
              >
                Remover
              </button>
            </li>
          ))}
        </ul>
        <p className="chv-onde">
          O cadastro mora em <code>{caminhoDoMembro('…')}</code>, o mesmo lugar das outras mesas.
        </p>
      </section>
    </section>
  );
}
