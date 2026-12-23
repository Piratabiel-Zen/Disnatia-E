/**
 * A BOLSA — consulta rápida dentro do mapa.
 *
 * ═══════════════════════════════════════════════════════════════════
 * PROCURAR E ENTREGAR SÃO DOIS TRABALHOS, E ESTAVAM NO MESMO LUGAR
 * ═══════════════════════════════════════════════════════════════════
 *
 * O cartão do Mestre carregava tudo de uma vez: foto, nome, selo, quem vê
 * em letra de 9px, três botões de alcance e ainda a lista de fichas com
 * caixas de marcar. Num cartão de 86 pixels de largura.
 *
 * Medido na tela renderizada, não deduzido: os três botões ficavam com
 * 30x19, 36x19 e 44x19 pixels, contra um piso de 44x44. Os cartões
 * estouravam a coluna da grade e VAZAVAM para fora do painel — o último
 * item de cada linha saía cortado pela borda. E "ninguém vê" aparecia como
 * "ningu…".
 *
 * Numa tela onde o erro é mostrar o item para a pessoa errada, e onde esse
 * erro não tem desfazer porque ela já viu, botão de 19 pixels de altura no
 * meio de uma cena é o jeito de fazer esse erro acontecer.
 *
 * Então os dois trabalhos foram separados:
 *
 *   A GRADE responde "quem está com o quê", de relance, com uma marca por
 *   cartão (○ ninguém, ◑ alguns + o número, ● a mesa). Símbolos diferentes
 *   e não só cores diferentes, porque a mesa joga de madrugada com o brilho
 *   baixo e alguém pode não distinguir vermelho de verde.
 *
 *   A ENTREGA é uma gaveta que abre embaixo, um item por vez, com alvos de
 *   44 pixels e a lista de pessoas inteira. Um item por vez não é cerimônia:
 *   é o que impede o dedo de acertar o cartão vizinho.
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
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Icone from '../../core/Icone.jsx';
import { setDoc } from 'firebase/firestore';
import { docIn } from '../../core/campaign';
import { observarLiberados } from '../acesso/observarLiberados';
import { bolsaDeItens, nomeDoItem, ehDaMesa } from './itens.mjs';
import {
  ALCANCES, alcanceDa, alternarPessoa, aparicoesVisiveis, comAlcance, plateiaDa, quemVe,
} from './aparicoes.mjs';
import { estaAbrindo, perguntaDaRevelacao } from './revelacao.mjs';
import { marcaDoItem, resumoDaBolsa } from './marcaDaPlateia.mjs';
import './itens-da-noite.css';

export default function ItensDaNoite({
  membro, aoFechar, fichas = [], mestre = false, fichaDoJogador = '',
}) {
  const [aparicoes, setAparicoes] = useState([]);
  /* O item cuja gaveta de entrega está aberta. Um por vez, de propósito. */
  const [naGaveta, setNaGaveta] = useState('');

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

  /* A marca de cada item, calculada uma vez. `quantos` é o tamanho da
     plateia apontada, que é o número que vai ao lado do ◑. */
  const comMarca = useMemo(
    () => bolsa.map(item => {
      const alcance = alcanceDa(item);
      const quantos = plateiaDa(item).length;
      return { item, alcance, quantos, marca: marcaDoItem(alcance, quantos) };
    }),
    [bolsa],
  );

  const resumo = useMemo(
    () => resumoDaBolsa(comMarca.map(c => ({ alcance: c.alcance, quantos: c.quantos }))),
    [comMarca],
  );

  const aberto = comMarca.find(c => c.item.id === naGaveta) || null;

  /*
    O QUE ACABOU DE CHEGAR NA MÃO.

    O Mestre entrega no meio da cena: a pessoa abre a gaveta da cômoda, o
    Mestre libera a chave, e a bolsa muda enquanto está aberta na tela do
    jogador. Sem nada que marque isso, a chave simplesmente aparece — e
    numa grade de oito itens parecidos ninguém nota o nono. O jeito antigo
    de contornar era o Mestre falar em voz alta "olha a bolsa", o que é o
    sistema pedindo socorro para a narração.

    A animação dura um instante e não se repete: ela é retorno de uma ação
    que ALGUÉM acabou de tomar, não enfeite permanente. Item já visto
    nunca reanima, nem quando a bolsa é reaberta.

    O ref guarda o que já foi visto NESTA sessão de tela. Não vai para o
    banco de propósito: "novo" aqui quer dizer "mudou enquanto você
    olhava", e isso é estado de tela, não fato da mesa.
  */
  const jaVistos = useRef(null);
  const [chegando, setChegando] = useState(() => new Set());

  useEffect(() => {
    const idsAgora = bolsa.map(i => i.id);
    if (jaVistos.current === null) {
      /* A primeira leva não é novidade: é o que a pessoa já tinha. */
      jaVistos.current = new Set(idsAgora);
      return undefined;
    }
    const novos = idsAgora.filter(id => !jaVistos.current.has(id));
    if (!novos.length) return undefined;
    for (const id of novos) jaVistos.current.add(id);
    setChegando(antes => new Set([...antes, ...novos]));
    /* Tirar a marca depois que a animação termina evita que ela reapareça
       numa re-renderização qualquer, que é como "piscou de novo sozinho"
       acontece. */
    const t = setTimeout(
      () => setChegando(antes => {
        const resto = new Set(antes);
        for (const id of novos) resto.delete(id);
        return resto;
      }),
      1400,
    );
    return () => clearTimeout(t);
  }, [bolsa]);

  /*
    A GAVETA DA ENTREGA.

    Um item por vez, embaixo, com a bolsa continuando visível em cima: o
    Mestre precisa seguir vendo de que item a decisão está falando. É a
    mesma razão por que a confirmação da revelação mora dentro da bolsa, e
    não numa camada por cima dela.
  */
  const gaveta = aberto && (
    <div className="itn-gaveta" role="group" aria-label={`Quem vê ${nomeDoItem(aberto.item)}`}>
      <header className="itn-gaveta-topo">
        <b>{nomeDoItem(aberto.item)}</b>
        <button type="button" className="itn-gaveta-pronto" onClick={() => setNaGaveta('')}>
          Pronto
        </button>
      </header>

      <div className="itn-opcoes">
        {ALCANCES.map(al => (
          <button
            key={al.id}
            type="button"
            className="itn-opcao"
            data-ligado={aberto.alcance === al.id ? 'sim' : 'nao'}
            data-alcance={al.id}
            aria-pressed={aberto.alcance === al.id}
            onClick={() => guardar(comAlcance(aberto.item, al.id), aberto.item)}
          >
            {/* A marca à esquerda repete a da grade: a mesma coisa dita do
                mesmo jeito nos dois lugares, para o Mestre não ter de
                traduzir entre duas linguagens no meio da cena. */}
            <span className="itn-opcao-marca" aria-hidden="true" />
            <span className="itn-opcao-nome">{al.nome}</span>
            <small className="itn-opcao-resumo">{al.resumo}</small>
          </button>
        ))}
      </div>

      {aberto.alcance === 'alguns' && (
        <ul className="itn-quem">
          {/* A chave é o dono da ficha quando há conta, e o id da ficha
              quando não há. As duas convivem, e `podeVerAparicao` procura
              as duas — por isso a mesa com conta não quebra e a mesa sem
              conta passa a funcionar. */}
          {donos.length === 0 && <li className="itn-sem-ficha">Nenhuma ficha na mesa ainda.</li>}
          {donos.map(f => {
            const marcado = plateiaDa(aberto.item).includes(f.chave);
            return (
              <li key={f.id}>
                <label data-marcado={marcado ? 'sim' : 'nao'}>
                  <input
                    type="checkbox"
                    checked={marcado}
                    onChange={() => guardar(alternarPessoa(aberto.item, f.chave), aberto.item)}
                  />
                  <span>{f.nome || 'personagem'}</span>
                </label>
              </li>
            );
          })}
        </ul>
      )}

      {/* "Alguns" com a plateia vazia parece liberado e não é. Já enganou
          uma vez; agora a tela diz. */}
      {aberto.marca.enganoso && (
        <p className="itn-engano" role="status">
          Ninguém está apontado ainda, então ninguém vê este item.
        </p>
      )}
    </div>
  );

  return (
    <div className="itn-fundo" role="dialog" aria-label="Seus itens" onClick={aoFechar}>
      {painelDaRevelacao}
      <section className="itn" onClick={e => e.stopPropagation()} data-mestre={mestre ? 'sim' : 'nao'}>
        <header className="itn-topo">
          <div className="itn-titulo">
            <h3>{mestre ? 'Os itens da noite' : 'O que você tem'}</h3>
            {/* Responde "já entreguei tudo?" sem conferir item por item. */}
            {mestre && resumo && <small className="itn-resumo">{resumo}</small>}
          </div>
          {mestre && bolsa.length > 0 && (
            <button type="button" className="itn-recolher" onClick={recolherTudo}>
              Recolher todos
            </button>
          )}
          <button type="button" className="itn-fechar" onClick={aoFechar} aria-label="Fechar"><Icone nome="fechar" tamanho={15} /></button>
        </header>

        {!bolsa.length ? (
          <p className="itn-vazio" role="status">
            {mestre ? 'Nenhum item criado ainda. Crie na aba Aparições.' : 'Suas mãos estão vazias.'}
          </p>
        ) : (
          <ul className="itn-grade">
            {comMarca.map(({ item, marca }) => {
              const conteudo = (
                <>
                  {item.imagem
                    ? <img className="itn-foto" src={item.imagem} alt="" loading="lazy" decoding="async" />
                    : <span className="itn-foto itn-foto-vazia" aria-hidden="true">◈</span>}
                  <b className="itn-nome">{nomeDoItem(item)}</b>
                  {ehDaMesa(item) && <span className="itn-selo">da mesa</span>}
                  {mestre && (
                    <span
                      className="itn-marca"
                      data-estado={marca.id}
                      data-engano={marca.enganoso ? 'sim' : undefined}
                    >
                      <i aria-hidden="true" />
                      <span className="itn-marca-texto">{marca.texto}</span>
                      {/* Para leitor de tela, a frase inteira: ninguém
                          navega por círculo desenhado. */}
                      <span className="itn-so-leitor">{marca.paraOuvir}</span>
                    </span>
                  )}
                </>
              );
              /* O cartão do Mestre É o botão que abre a gaveta: a área
                 inteira responde ao toque, em vez de um alvo pequeno
                 dentro dela. O do jogador não é botão nenhum — ele não
                 entrega nada, e um cartão que afunda ao toque sem fazer
                 nada é uma promessa falsa. */
              return mestre ? (
                <li key={item.id} className={`itn-carta${ehDaMesa(item) ? ' itn-mesa' : ''}`}>
                  <button
                    type="button"
                    className="itn-carta-botao"
                    aria-expanded={naGaveta === item.id}
                    onClick={() => setNaGaveta(naGaveta === item.id ? '' : item.id)}
                  >
                    {conteudo}
                  </button>
                </li>
              ) : (
                <li
                  key={item.id}
                  className={`itn-carta${ehDaMesa(item) ? ' itn-mesa' : ''}`}
                  data-chegando={chegando.has(item.id) ? 'sim' : undefined}
                >
                  {conteudo}
                </li>
              );
            })}
          </ul>
        )}

        {gaveta}
      </section>
    </div>
  );
}
