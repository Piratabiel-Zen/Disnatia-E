import { useCallback, useEffect, useMemo, useState } from 'react';
import { onSnapshot } from '../../adventure/sharedSnapshot';
import { deleteDoc, setDoc } from 'firebase/firestore';
import { col, docIn, isPrimaryCampaign } from '../../core/campaign';
import { colecaoDeFichas, sistemaTemAba, termo } from '../../core/sistemas/index.mjs';
import { documentosVisiveis, ehMestre, resumoDaLiberacao } from '../../core/acesso.mjs';
import { useMembro } from '../acesso/useMembro';
import { observarLiberados } from '../acesso/observarLiberados';
import { enderecoDaFicha, nomesPorEndereco, quemAbreOArquivo } from './quemAbreOArquivo.mjs';
import { useMarcaDeNovidade } from './useMarcaDeNovidade';
import {
  TIPOS_DE_DOCUMENTO, alternarPessoa, anotar, buscarDocumentos, compartilharComAMesa,
  documentoNovo, guardar, liberarParaTodos, notaDe, ordenarParaJogador,
  ordenarParaMestre, tipoDoDocumento,
} from './documentos.mjs';
import CorpoDoDocumento from './CorpoDoDocumento.jsx';
import { cartaoDeDocumento, jaNoMural } from './paraOMural.mjs';
import './documentos.css';
import './documentos-tipos.css';
import { useBuscaAdiada } from '../../core/useBuscaAdiada';
import Icone from '../../core/Icone.jsx';

/**
 * O ARQUIVO
 *
 * Do lado do Mestre é uma gaveta: o que ele preparou e ainda não entregou fica
 * em cima, porque é para isso que ele abre esta aba. Do lado do jogador é uma
 * caixa de entrada: o que chegou por último vem primeiro.
 *
 * No CAIN o que está guardado nem chega ao navegador do jogador — quem recusa
 * é o servidor. A lista filtrada aqui existe para a tela não oferecer o que
 * seria negado, não como a defesa.
 *
 * NA DINASTIA E A DEFESA DO SERVIDOR NÃO EXISTE AINDA, e isso está explicado
 * por inteiro em `quemAbreOArquivo.mjs`: a coleção sem prefixo cai no bloco
 * aberto das regras. O Mestre vê um aviso dizendo isso, porque prometer
 * segredo que o banco não guarda é pior que não prometer.
 *
 * O PONTO DE NOVIDADE mora em `marcaDeNovidade.mjs` — marca o que chegou
 * desde a última vez que esta pessoa olhou, sem custar escrita no banco.
 */
export default function DocumentosPage({ masterMode = false, access = null }) {
  const { membro: registro, carregando, campanha } = useMembro();
  const primaria = isPrimaryCampaign();
  // O papel vem do registro de membro no CAIN e da senha de Mestre na Dinastia
  // E, onde o registro diz 'mestre' para todo visitante. Ver quemAbreOArquivo.
  const membro = useMemo(
    () => quemAbreOArquivo({ membro: registro, primaria, masterMode, access }),
    [registro, primaria, masterMode, access],
  );
  const [documentos, setDocumentos] = useState([]);
  // Lista vazia porque a escuta ainda não respondeu é diferente de lista vazia
  // de verdade, e a marca de novidade depende dessa diferença.
  const [recebeu, setRecebeu] = useState(false);
  const [fichas, setFichas] = useState([]);
  const [busca, setBusca] = useState('');
  // O filtro espera o dedo parar; a letra no campo, não.
  const buscaAdiado = useBuscaAdiada(busca);
  const [aberto, setAberto] = useState(null);
  const [falha, setFalha] = useState('');

  // Uma escuta direta em toda a coleção era negada por inteiro para o
  // jogador — bastava existir um documento guardado na mesa. Ver
  // observarLiberados: ele pede só o que a regra aprova.
  useEffect(() => {
    if (!membro) return undefined;
    setFalha('');
    setRecebeu(false);
    return observarLiberados('documentos', membro, lidos => {
      setDocumentos(lidos);
      setRecebeu(true);
    }, erro => {
      console.error('Erro ao abrir o arquivo:', erro);
      setFalha(`O servidor recusou a leitura do arquivo. Recarregue a página; se continuar, avise o ${termo(campanha, 'mestre', 'Mestre')} da mesa.`);
    });
  }, [membro?.uid, membro?.papel, campanha?.id]);

  // Quem recebe um documento sai das FICHAS, não de uma lista de contas.
  //
  // A mesa não pensa em uid nem em e-mail: ela pensa em personagem. "Isto
  // chega ao Álvaro" é a frase que o Mestre tem na cabeça, e o Álvaro é uma
  // ficha. A conta por trás é só o endereço de entrega.
  //
  // A COLEÇÃO SAI DO SISTEMA, não de uma string fixa. `col('fichas')` é a
  // ficha de exorcista do CAIN; a Dinastia E guarda as dela em `sheets`.
  // Escrito à mão, o Mestre da Dinastia E abriria a lista "quem recebe" vazia
  // e não teria como saber por quê.
  const colecaoFichas = colecaoDeFichas(campanha);
  useEffect(() => onSnapshot(col(colecaoFichas), snap => {
    setFichas(snap.docs.map(d => ({ ...d.data(), id: d.id })));
  }, () => {}), [colecaoFichas]);

  // Os cartões do mural entram aqui só para saber o que já está pendurado —
  // pendurar duas vezes o mesmo documento enche a parede de repetição.
  //
  // A ESCUTA SÓ EXISTE ONDE EXISTE MURAL. Numa mesa sem a aba, era uma
  // assinatura viva numa coleção que nunca teria um documento: custo de
  // conexão permanente para responder a uma pergunta que ninguém faz.
  //
  // A conta é conservadora de propósito. A mesa principal com certeza não tem
  // a aba — é a única coisa que se sabe sem depender de dado gravado. Uma mesa
  // sem `sistema` declarado (criada antes de o campo existir) MANTÉM o botão:
  // responder "não tem Mural" por falta de registro tiraria do Admin do
  // Arquivo de Veneza um botão que hoje funciona, e perder função é pior que
  // uma assinatura a mais.
  const temMural = primaria
    ? false
    : (sistemaTemAba(campanha, 'investigacao') || !campanha?.sistema);
  const [cartoes, setCartoes] = useState([]);
  useEffect(() => {
    if (!temMural) return undefined;
    return onSnapshot(col('mural_cartoes'), snap => {
      setCartoes(snap.docs.map(d => ({ ...d.data(), id: d.id })));
    }, () => {});
  }, [temMural]);

  const pendurarNoMural = useCallback(async doc => {
    const cartao = cartaoDeDocumento(doc, {
      // Espalha um pouco: cartão novo sempre no mesmo ponto esconde o anterior.
      x: 60 + Math.round(Math.random() * 180),
      y: 60 + Math.round(Math.random() * 140),
    });
    const { id, ...dados } = cartao;
    await setDoc(docIn('mural_cartoes', id), dados);
  }, []);

  const salvar = useCallback(async doc => {
    const { id, ...dados } = doc;
    await setDoc(docIn('documentos', String(id)), dados, { merge: true });
  }, []);

  const mestre = ehMestre(membro);
  // A lista inteira que chega a esta pessoa, ANTES da busca. A marca de
  // novidade come esta, e não a filtrada: com a busca por dentro, digitar
  // "carta" faria a poda da visita jogar fora todo id que não fosse carta —
  // e na abertura seguinte metade do arquivo voltaria marcada.
  const visiveis = useMemo(() => documentosVisiveis(documentos, membro), [documentos, membro]);
  const lista = useMemo(() => {
    // `buscaAdiado`, não `busca`: a espera do dedo era calculada e jogada
    // fora, então cada letra refiltrava e reordenava o arquivo inteiro.
    const filtrados = buscarDocumentos(visiveis, buscaAdiado);
    return mestre ? ordenarParaMestre(filtrados) : ordenarParaJogador(filtrados);
  }, [visiveis, buscaAdiado, mestre]);

  // O PONTO: o que foi liberado depois da última vez que esta pessoa olhou.
  // Guardado no navegador, por mesa e por pessoa. Não custa leitura nem
  // escrita no Firestore, e some ao abrir o documento.
  const { novos, verDocumento } = useMarcaDeNovidade({
    documentos: visiveis, quem: membro, mestre, recebeu,
  });

  if (carregando) return <div className="pagina-aviso">Abrindo o arquivo…</div>;
  if (!membro) {
    return (
      <div className="pagina-aviso">
        <strong>O arquivo é da mesa.</strong>
        <span>Entre na campanha para ver o que já foi liberado para você.</span>
      </div>
    );
  }

  // Fichas com endereço de entrega. No CAIN é a conta amarrada à ficha; na
  // Dinastia E é o id da ficha, que é por onde o jogador entra na mesa.
  const semNome = `${termo(campanha, 'personagem', 'personagem')} sem nome`;
  const comDono = fichas.filter(f => enderecoDaFicha(f, primaria));
  const semDono = fichas.length - comDono.length;
  const nomePorUid = nomesPorEndereco(fichas, primaria, semNome);
  const atual = lista.find(d => d.id === aberto) || null;

  return (
    <div className="arquivo">
      <header className="arquivo-barra">
        <h2>Arquivo</h2>
        <input
          className="arquivo-busca" value={busca} placeholder="Buscar no arquivo…"
          onChange={e => setBusca(e.target.value)}
        />
        {mestre && (
          <div className="arquivo-novos">
            {TIPOS_DE_DOCUMENTO.map(t => (
              <button
                key={t.id} type="button" title={`Novo ${t.nome.toLowerCase()}`}
                onClick={() => {
                  const novo = documentoNovo({ tipo: t.id, autor: membro.uid, titulo: `${t.nome} sem título` });
                  salvar(novo); setAberto(novo.id);
                }}
              ><Icone nome={t.icone} tamanho={20} titulo={t.nome}/></button>
            ))}
          </div>
        )}
      </header>

      <div className="arquivo-corpo">
        <ul className="arquivo-lista">
          {/* Gaveta vazia e gaveta recusada são coisas diferentes, e durante
              um bom tempo as duas apareceram iguais: "nada foi liberado para
              você". Dizer qual é qual é o que evita o Mestre jurar que
              liberou enquanto o jogador jura que não chegou. */}
          {falha && <li className="arquivo-vazio arquivo-falha">{falha}</li>}
          {!falha && lista.length === 0 && (
            <li className="arquivo-vazio">
              {mestre ? 'Nada no arquivo ainda. Crie o primeiro documento acima.'
                      : 'Nada foi liberado para você até agora.'}
            </li>
          )}
          {lista.map(d => {
            const tipo = tipoDoDocumento(d);
            const guardado = !d.liberadoParaTodos && !(d.liberadoPara?.length);
            const novo = novos.has(d.id);
            return (
              <li key={d.id}>
                <button
                  type="button"
                  className={`arquivo-item${aberto === d.id ? ' aberto' : ''}${guardado ? ' guardado' : ''}`}
                  style={{ '--cor': guardado ? '#5A5048' : '#A98045' }}
                  data-novo={novo ? 'sim' : undefined}
                  onClick={() => {
                    // Abrir é o que apaga o ponto. Fechar de volta não o
                    // traz: já foi lido.
                    if (aberto !== d.id) verDocumento(d.id);
                    setAberto(aberto === d.id ? null : d.id);
                  }}
                >
                  <i><Icone nome={tipo.icone} tamanho={18}/></i>
                  <span>
                    <b>{d.titulo || 'Sem título'}</b>
                    {mestre && <em>{resumoDaLiberacao(d, nomePorUid)}</em>}
                  </span>
                  {/* O ponto. Texto junto para quem usa leitor de tela: um
                      ponto decorativo não se lê em voz alta. */}
                  {novo && <u className="arquivo-ponto" aria-label="Chegou depois da sua última visita" title="Chegou depois da sua última visita"/>}
                </button>
              </li>
            );
          })}
        </ul>

        {atual && (
          <article className="arquivo-folha">
            {mestre ? (
              <input
                className="arquivo-titulo" value={atual.titulo}
                onChange={e => salvar({ ...atual, titulo: e.target.value })}
              />
            ) : <h3 className="arquivo-titulo">{atual.titulo}</h3>}

            {/* Cada tipo tem forma própria: jornal em colunas, carta com
                assinatura, fotografia com moldura e anexo de verdade. */}
            <CorpoDoDocumento doc={atual} tipo={atual.tipo} mestre={mestre} salvar={salvar} />

            {mestre && (
              <div className="arquivo-liberacao">
                <span className="arquivo-rotulo">Quem recebe</span>
                <div className="arquivo-pessoas">
                  <button
                    type="button" data-ligado={atual.liberadoParaTodos ? 'sim' : 'nao'}
                    onClick={() => salvar(atual.liberadoParaTodos ? guardar(atual) : liberarParaTodos(atual))}
                  >A mesa inteira</button>
                  {comDono.map(f => {
                    const endereco = enderecoDaFicha(f, primaria);
                    return (
                      <button
                        key={f.id} type="button"
                        data-ligado={atual.liberadoPara?.includes(endereco) ? 'sim' : 'nao'}
                        title={`Entregar só a ${f.nome || 'esta ficha'}`}
                        onClick={() => salvar(alternarPessoa(atual, endereco))}
                      >{f.nome || semNome}</button>
                    );
                  })}
                </div>
                {/* A MESMA FRASE NÃO VALE NAS DUAS MESAS, e dizer que vale
                    seria a pior linha do site: o Mestre confiaria o segredo a
                    uma tela que não o guarda. Ver quemAbreOArquivo.mjs. */}
                {primaria ? (
                  <p className="arquivo-nota-mestre arquivo-nota-aviso">
                    Guardado é o padrão, e nesta mesa quem esconde é só a tela: os documentos da
                    Dinastia E ficam em coleção sem prefixo, que as regras do servidor ainda deixam
                    aberta. Quem souber abrir o console do navegador lê o arquivo inteiro. Serve para
                    conduzir a revelação; não serve para segredo que doeria vazar.
                  </p>
                ) : (
                  <p className="arquivo-nota-mestre">
                    Guardado é o padrão. O que está guardado não chega ao navegador de ninguém —
                    quem recusa é o servidor, não a tela.
                  </p>
                )}
                {comDono.length === 0 && (
                  <p className="arquivo-nota-mestre">
                    {fichas.length === 0
                      ? 'Nenhuma ficha aberta ainda. Abra as fichas na aba Fichas e entregue cada uma a um jogador: é essa entrega que faz o nome aparecer aqui.'
                      : 'As fichas existem, mas nenhuma foi entregue a um jogador ainda. Escolha o dono de cada uma na aba Fichas.'}
                  </p>
                )}
                {comDono.length > 0 && semDono > 0 && (
                  <p className="arquivo-nota-mestre">
                    {semDono === 1
                      ? 'Uma ficha ainda está sem dono e por isso não aparece na lista.'
                      : `${semDono} fichas ainda estão sem dono e por isso não aparecem na lista.`}
                  </p>
                )}
              </div>
            )}

            <div className="arquivo-acoes">
              {!mestre && atual.liberadoPara?.includes(membro.uid) && !atual.liberadoParaTodos && (
                <button
                  type="button" className="arquivo-compartilhar"
                  onClick={() => salvar(compartilharComAMesa(atual, membro.uid))}
                >Mostrar isto à mesa</button>
              )}

              {/* Pendurar na parede não copia nem move o documento: cria um
                  cartão que o aponta, com a MESMA plateia. Senão alfinetar
                  viraria atalho para revelar o que estava guardado.

                  SÓ ONDE EXISTE PAREDE. O Mural é aba do CAIN; a Dinastia E
                  não tem essa tela. O botão ali criaria um cartão que ninguém
                  nunca veria — um clique que não faz nada e não avisa. */}
              {temMural && (jaNoMural(atual, cartoes) ? (
                <span className="arquivo-ja-no-mural">Já está no mural</span>
              ) : (
                <button
                  type="button" className="arquivo-pendurar"
                  onClick={() => pendurarNoMural(atual)}
                  title="Cria um cartão no mural apontando para este documento"
                >Pendurar no mural</button>
              ))}
            </div>

            <label className="arquivo-anotacao">
              <span className="arquivo-rotulo">Sua anotação</span>
              <textarea
                value={notaDe(atual, membro.uid)} placeholder="O que você notou…"
                onChange={e => salvar(anotar(atual, membro.uid, e.target.value))}
              />
            </label>

            {mestre && (
              <button
                type="button" className="arquivo-remover"
                onClick={async () => { await deleteDoc(docIn('documentos', atual.id)); setAberto(null); }}
              >Tirar do arquivo</button>
            )}
          </article>
        )}
      </div>
    </div>
  );
}
