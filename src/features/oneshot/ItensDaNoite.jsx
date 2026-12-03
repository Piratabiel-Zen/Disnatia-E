/**
 * A BOLSA — consulta rápida dentro do mapa.
 *
 * Abre pelo botão no canto, acima dos bilhetes. Mostra a foto pequena e o
 * nome de cada item que o Mestre entregou na aba Aparições. Nada mais: no
 * meio de uma cena a pessoa precisa LEMBRAR que tem a lanterna, não
 * estudá-la. O resto está nas Aparições, que é onde se lê com calma.
 *
 * A foto é 3x4 — retrato, como um instantâneo —, e tem tamanho fixo no
 * CSS. Sem o tamanho, cada imagem que chega empurra a grade e o dedo erra
 * o que estava mirando.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { setDoc } from 'firebase/firestore';
import { docIn } from '../../core/campaign';
import { observarLiberados } from '../acesso/observarLiberados';
import { bolsaDeItens, nomeDoItem, ehDaMesa } from './itens.mjs';
import { ALCANCES, alcanceDa, alternarPessoa, comAlcance, plateiaDa } from './aparicoes.mjs';
import './itens-da-noite.css';

export default function ItensDaNoite({ membro, aoFechar, fichas = [], mestre = false }) {
  const [aparicoes, setAparicoes] = useState([]);
  const [abrindo, setAbrindo] = useState('');

  /* O MESTRE ENTREGA DAQUI, NO MEIO DA CENA
     Quem vê cada item sempre foi decidido na aba Aparições, e isso está
     certo para preparar. Mas entregar acontece DURANTE o jogo — a pessoa
     abre a gaveta, acha a chave, e o Mestre precisa dar a chave ali,
     naquele segundo, sem sair do mapa. Sair da cena para mexer noutra
     aba é o que faz a mesa esfriar.
     O caminho de gravação é o mesmo da aba Aparições (`comAlcance` e
     `alternarPessoa`), de propósito: quem decide quem vê o quê é um lugar
     só no código. Dois lugares seria o começo do vazamento. */
  const guardar = async proximo => {
    if (!proximo?.id) return;
    const { id, ...dados } = proximo;
    await setDoc(docIn('aparicoes', String(id)), dados, { merge: true })
      .catch(e => console.error('Erro ao mudar quem vê o item:', e));
  };

  useEffect(() => {
    if (!membro) return undefined;
    return observarLiberados('aparicoes', membro, setAparicoes,
      erro => console.error('Erro ao abrir a bolsa:', erro));
  }, [membro?.uid, membro?.papel]);

  /* O Mestre vê a bolsa INTEIRA, inclusive o que ninguém recebeu — é o
     acervo dele. O jogador vê só o que tem na mão, que é o que a consulta
     do banco já devolve. */
  const bolsa = useMemo(() => bolsaDeItens(aparicoes), [aparicoes]);

  return (
    <div className="itn-fundo" role="dialog" aria-label="Seus itens" onClick={aoFechar}>
      <section className="itn" onClick={e => e.stopPropagation()}>
        <header className="itn-topo">
          <h3>O que você tem</h3>
          <button type="button" className="itn-fechar" onClick={aoFechar} aria-label="Fechar">✕</button>
        </header>

        {!bolsa.length ? (
          <p className="itn-vazio" role="status">
            {mestre ? 'Nenhum item criado ainda. Crie na aba Aparições.' : 'Suas mãos estão vazias.'}
          </p>
        ) : (
          <ul className="itn-grade">
            {bolsa.map(item => (
              <li key={item.id} className={`itn-carta${ehDaMesa(item) ? ' itn-mesa' : ''}`}>
                {item.imagem
                  ? <img className="itn-foto" src={item.imagem} alt="" loading="lazy" decoding="async" />
                  : <span className="itn-foto itn-foto-vazia" aria-hidden="true">◈</span>}
                <b className="itn-nome">{nomeDoItem(item)}</b>
                {ehDaMesa(item) && <span className="itn-selo">da mesa</span>}

                {mestre && (
                  <div className="itn-entrega">
                    <div className="itn-alcance" role="group" aria-label={`Quem vê ${nomeDoItem(item)}`}>
                      {ALCANCES.map(al => (
                        <button
                          key={al.id}
                          type="button"
                          data-ligado={alcanceDa(item) === al.id ? 'sim' : 'nao'}
                          title={al.resumo}
                          onClick={() => {
                            if (al.id === 'alguns') { setAbrindo(abrindo === item.id ? '' : item.id); return; }
                            setAbrindo('');
                            guardar(comAlcance(item, al.id));
                          }}
                        >{al.nome}</button>
                      ))}
                    </div>

                    {abrindo === item.id && (
                      <ul className="itn-quem">
                        {fichas.length === 0 && <li className="itn-sem-ficha">Ninguém com ficha na mesa ainda.</li>}
                        {fichas.map(f => (
                          <li key={f.uid || f.id}>
                            <label>
                              <input
                                type="checkbox"
                                checked={plateiaDa(item).includes(String(f.uid || f.id))}
                                onChange={() => guardar(alternarPessoa(item, String(f.uid || f.id)))}
                              />
                              {f.nome || f.email || 'Sem nome'}
                            </label>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
