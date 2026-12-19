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
import {
  ALCANCES, alcanceDa, alternarPessoa, aparicoesVisiveis, comAlcance, plateiaDa, quemVe,
} from './aparicoes.mjs';
import { estaAbrindo, perguntaDaRevelacao } from './revelacao.mjs';
import './itens-da-noite.css';

export default function ItensDaNoite({
  membro, aoFechar, fichas = [], mestre = false, fichaDoJogador = '',
}) {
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
  const gravar = async proximo => {
    if (!proximo?.id) return;
    const { id, ...dados } = proximo;
    await setDoc(docIn('aparicoes', String(id)), dados, { merge: true })
      .catch(e => console.error('Erro ao mudar quem vê o item:', e));
  };

  /*
    REVELAR PEDE CONFIRMAÇÃO; RECOLHER, NÃO.

    Mostrar para a pessoa errada não dá para desfazer — ela já viu. Então
    tudo que ABRE passa por uma pergunta que diz, em nomes, quem vai
    receber. Fechar, tirar alguém da lista e guardar de volta são
    movimentos de recolher e vão direto: confirmar os dois igualmente
    treinaria o Mestre a clicar em "sim" sem ler, e aí a pergunta que
    importa também seria clicada sem ler.
  */
  const [aConfirmar, setAConfirmar] = useState(null);

  const guardar = async (proximo, anterior = null) => {
    /* O `anterior` vem sempre de quem chama. A primeira versão procurava
       na `bolsa`, que é declarada mais abaixo — funcionaria, porque a
       busca só acontece no clique, mas é exatamente a forma de leitura
       antecipada que o teste de TDZ deste projeto existe para pegar. */
    const base = anterior || null;
    if (base && estaAbrindo(base, proximo)) {
      const pergunta = perguntaDaRevelacao(proximo, { nomePorChave: nomePorDono, oQue: 'este item' });
      if (pergunta) { setAConfirmar({ proximo, pergunta }); return; }
    }
    await gravar(proximo);
  };

  useEffect(() => {
    if (!membro) return undefined;
    return observarLiberados('aparicoes', membro, setAparicoes,
      erro => console.error('Erro ao abrir a bolsa:', erro));
  }, [membro?.uid, membro?.papel]);

  /* O Mestre vê a bolsa INTEIRA, inclusive o que ninguém recebeu — é o
     acervo dele. O jogador vê só o que está na mão dele.
     
     A CONFERÊNCIA É AQUI, e não só na consulta do banco. A versão anterior
     confiava que `observarLiberados` já tinha filtrado, e na mesa
     principal ela NÃO filtra: lá todo visitante nasce com papel de mestre,
     porque aquela mesa existe desde antes do login, então a consulta
     devolve a coleção inteira para qualquer um. A tela desenhava o que
     recebia, e os itens apareciam para todo mundo.
     
     `mestre` aqui é o painel LIGADO, não o papel gravado. É essa distinção
     que separa o Mestre dos primos numa mesa sem contas. */
  const euVejo = useMemo(() => ({
    mestre,
    uid: String(membro?.uid || ''),
    fichaId: String(fichaDoJogador || ''),
  }), [mestre, membro?.uid, fichaDoJogador]);

  const bolsa = useMemo(
    () => aparicoesVisiveis(bolsaDeItens(aparicoes), euVejo),
    [aparicoes, euVejo],
  );

  /* QUEM O MESTRE PODE ESCOLHER.
     Eram só as fichas com `dono` preenchido, ou seja, com conta ligada.
     Numa mesa de primos ninguém tem conta: a lista nascia vazia e as
     únicas opções que sobravam eram "a mesa inteira" ou "ninguém" — a
     função de liberar para pessoas específicas existia e não tinha a quem
     liberar. Agora toda ficha serve, identificada pelo dono quando ele
     existe e pelo id da ficha quando não. */
  const donos = useMemo(
    () => (fichas || []).map(f => ({ ...f, chave: String(f.dono || f.id || '') }))
      .filter(f => f.chave),
    [fichas],
  );
  const nomePorDono = useMemo(
    () => Object.fromEntries(donos.map(f => [f.chave, f.nome || 'personagem'])),
    [donos],
  );

  /* RECOLHER TUDO
     Um item que ficou aberto por engano não dá para desfazer: a pessoa já
     viu. Quando a dúvida bate no meio da mesa, o caminho rápido é zerar e
     entregar de novo, item por item, em vez de conferir quarenta. */
  const recolherTudo = async () => {
    for (const item of bolsa) {
      if (alcanceDa(item) === 'ninguem') continue;
      await gravar(comAlcance(item, 'ninguem'));
    }
  };

  /* A CONFIRMAÇÃO DA REVELAÇÃO.
     Dentro da bolsa, não numa camada por cima dela: o Mestre precisa
     continuar vendo o item de que a pergunta está falando. */
  const painelDaRevelacao = aConfirmar && (
    <div className="itn-confirmar" role="alertdialog" aria-label="Confirmar revelação">
      <p className="itn-confirmar-pergunta">{aConfirmar.pergunta.pergunta}</p>
      <p className="itn-confirmar-aviso">{aConfirmar.pergunta.aviso}</p>
      <div className="itn-confirmar-botoes">
        <button type="button" onClick={() => setAConfirmar(null)}>Não, voltar</button>
        <button
          type="button" className="itn-confirmar-sim"
          onClick={async () => { const { proximo } = aConfirmar; setAConfirmar(null); await gravar(proximo); }}
        >
          Sim, mostrar
        </button>
      </div>
    </div>
  );

  return (
    <div className="itn-fundo" role="dialog" aria-label="Seus itens" onClick={aoFechar}>
      {painelDaRevelacao}
      <section className="itn" onClick={e => e.stopPropagation()}>
        <header className="itn-topo">
          <h3>{mestre ? 'Os itens da noite' : 'O que você tem'}</h3>
          {mestre && bolsa.length > 0 && (
            <button type="button" className="itn-recolher" onClick={recolherTudo}>
              Recolher todos
            </button>
          )}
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
                    {/* Dito em palavras, porque o botão aceso sozinho já
                        enganou uma vez: "alguns" com a plateia vazia
                        parece liberado e não é. */}
                    <small className="itn-quemve">{quemVe(item, nomePorDono)}</small>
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
                            guardar(comAlcance(item, al.id), item);
                          }}
                        >{al.nome}</button>
                      ))}
                    </div>

                    {abrindo === item.id && (
                      <ul className="itn-quem">
                        {/* A chave é o dono da ficha quando há conta, e o id
                            da ficha quando não há. As duas convivem, e
                            `podeVerAparicao` procura as duas — por isso a
                            mesa com conta não quebra e a mesa sem conta
                            passa a funcionar. */}
                        {donos.length === 0 && <li className="itn-sem-ficha">Nenhuma ficha na mesa ainda.</li>}
                        {donos.map(f => (
                          <li key={f.id}>
                            <label>
                              <input
                                type="checkbox"
                                checked={plateiaDa(item).includes(f.chave)}
                                onChange={() => guardar(alternarPessoa(item, f.chave), item)}
                              />
                              {f.nome || 'personagem'}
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
