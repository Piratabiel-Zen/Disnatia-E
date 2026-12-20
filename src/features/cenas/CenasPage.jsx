import { useCallback, useMemo, useState } from 'react';
import { useCenas } from './useCenas';
import { MODELOS, vizinhoDoPorao } from './portaDoPorao';
import { PUBLICO, LIBERACAO } from './cena.mjs';
import CenaInterativa from './CenaInterativa.jsx';
import { confirmarExclusao } from '../../core/confirmacao.jsx';
import './cenas-page.css';

/**
 * A ABA CENÁRIOS
 *
 * Duas telas num arquivo só, porque são duas faces da mesma coisa: a
 * lista do que existe e a cena aberta por cima do que existe.
 *
 * A AUTORIA AQUI É A MÍNIMA DA FASE 1, e isso é deliberado. O pedido
 * separa "o mestre cria um ponto interativo e escolhe quem vê" (fase 1)
 * de "edição de pontos, luz, camadas, biblioteca" (fase 2). Entregar a
 * fase 2 por dentro da 1 seria entregar meia fase 2 sem a prévia do
 * jogador nem a cópia de mapa, que é a parte que importa dela.
 *
 * Então: montar de um modelo, escolher o mapa e o lugar do ponto, dizer
 * quem vê, publicar. Sem escrever código, que é o que a fase 1 cobra.
 */

function Publico({ valor, pessoas, aoMudar, rotulo }) {
  const quem = valor?.quem || PUBLICO.TODOS;
  return (
    <fieldset className="cenas-publico">
      <legend>{rotulo}</legend>
      <label>
        <input
          type="radio" name={`${rotulo}-quem`} checked={quem === PUBLICO.TODOS}
          onChange={() => aoMudar({ quem: PUBLICO.TODOS, uids: [] })}
        />
        A mesa toda
      </label>
      <label>
        <input
          type="radio" name={`${rotulo}-quem`} checked={quem === PUBLICO.ESCOLHIDOS}
          onChange={() => aoMudar({ quem: PUBLICO.ESCOLHIDOS, uids: valor?.uids || [] })}
        />
        Só quem eu escolher
      </label>
      <label>
        <input
          type="radio" name={`${rotulo}-quem`} checked={quem === PUBLICO.NINGUEM}
          onChange={() => aoMudar({ quem: PUBLICO.NINGUEM, uids: [] })}
        />
        Ninguém ainda
      </label>

      {quem === PUBLICO.ESCOLHIDOS && (
        <div className="cenas-pessoas">
          {pessoas.length === 0 && <p className="cenas-aviso">Ninguém na mesa ainda.</p>}
          {pessoas.map(pessoa => (
            <label key={pessoa.uid}>
              <input
                type="checkbox"
                checked={(valor?.uids || []).includes(pessoa.uid)}
                onChange={(evento) => {
                  const atuais = new Set(valor?.uids || []);
                  if (evento.target.checked) atuais.add(pessoa.uid);
                  else atuais.delete(pessoa.uid);
                  aoMudar({ quem: PUBLICO.ESCOLHIDOS, uids: [...atuais] });
                }}
              />
              {pessoa.nome || pessoa.uid}
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}

/* A prancheta: o mapa com a imagem dele, onde o mestre clica para pôr o
   ponto. Mesmas coordenadas por cento dos tokens. */
function OndeFicaOPonto({ mapa, ponto, aoMover }) {
  const marcar = useCallback((evento) => {
    const caixa = evento.currentTarget.getBoundingClientRect();
    aoMover({
      x: +(((evento.clientX - caixa.left) / caixa.width) * 100).toFixed(2),
      y: +(((evento.clientY - caixa.top) / caixa.height) * 100).toFixed(2),
    });
  }, [aoMover]);

  return (
    <div className="cenas-prancheta">
      <p className="cenas-dica">Clique no mapa onde o ponto deve ficar.</p>
      <button type="button" className="cenas-mapa" onClick={marcar}>
        {mapa?.img && <img src={mapa.img} alt="" loading="lazy" draggable="false" />}
        {ponto && (
          <span
            className="cenas-alvo" aria-hidden="true"
            style={{ left: `${ponto.x}%`, top: `${ponto.y}%` }}
          />
        )}
      </button>
    </div>
  );
}

export default function CenasPage({ membro, mesaId, mapas = [], pessoas = [] }) {
  const {
    cenas, registro, carregando, erro,
    pilotoLigado, trocarPiloto,
    gravar, apagar, coletar, devolver, mestre,
  } = useCenas({ membro, mesaId });

  const [aberta, setAberta] = useState(null);
  const [rascunho, setRascunho] = useState(null);
  const [salvando, setSalvando] = useState(false);

  const cenaAberta = useMemo(
    () => cenas.find(c => c.id === aberta) || null,
    [cenas, aberta],
  );

  /* ── O PILOTO DESLIGADO ───────────────────────────────────────────── */
  if (!pilotoLigado) {
    return (
      <section className="cenas-page">
        <h2>Cenários</h2>
        <p className="cenas-aviso">
          As cenas interativas ainda não estão ligadas nesta mesa. Enquanto
          estiverem desligadas, nada muda aqui: nenhuma cena é carregada e
          nenhuma mesa existente é afetada.
        </p>
        {mestre && (
          <button type="button" className="cenas-acao" onClick={() => trocarPiloto(true)}>
            Ligar as cenas nesta mesa
          </button>
        )}
      </section>
    );
  }

  /* ── A CENA ABERTA ────────────────────────────────────────────────── */
  if (cenaAberta) {
    return (
      <CenaInterativa
        cena={cenaAberta}
        membro={membro}
        mestre={mestre}
        registro={registro}
        liberadas={cenaAberta.liberadas || []}
        aoColetar={coletar}
        aoDevolver={devolver}
        /* Os NPCs do modelo. Quando a biblioteca da fase 2 ganhar NPCs
           próprios do mestre, eles entram por aqui sem a cena mudar. */
        npcs={[vizinhoDoPorao()]}
        /* Quem o mestre pode escolher na prévia. */
        pessoas={pessoas}
        aoFechar={() => setAberta(null)}
      />
    );
  }

  /* ── A LISTA ──────────────────────────────────────────────────────── */
  return (
    <section className="cenas-page">
      <header className="cenas-cabecalho">
        <h2>Cenários</h2>
        {mestre && !rascunho && (
          <div className="cenas-modelos">
            {MODELOS.map(modelo => (
              <button
                key={modelo.id} type="button" className="cenas-acao"
                onClick={() => setRascunho({
                  cena: modelo.montar({}),
                  arte: modelo.arte,
                  mapaId: mapas[0]?.id || null,
                  ponto: { x: 50, y: 50, publicoDoPonto: { quem: PUBLICO.TODOS, uids: [] } },
                })}
                title={modelo.resumo}
              >
                Montar: {modelo.nome}
              </button>
            ))}
          </div>
        )}
      </header>

      {carregando && <div className="cenas-esqueleto" aria-label="Carregando as cenas" />}

      {erro && (
        <p className="cenas-erro" role="status">
          {erro.code === 'permission-denied'
            ? 'O servidor recusou a leitura das cenas. Se você acabou de entrar na mesa, recarregue a página.'
            : 'Não deu para abrir as cenas agora.'}
        </p>
      )}

      {!carregando && !cenas.length && !rascunho && (
        <p className="cenas-aviso">
          Nenhuma cena ainda.
          {mestre ? ' Monte a do porão para ver como funciona.' : ' O mestre ainda não montou nenhuma.'}
        </p>
      )}

      <ul className="cenas-lista">
        {cenas.map(cena => (
          <li key={cena.id}>
            <button type="button" className="cenas-cartao" onClick={() => setAberta(cena.id)}>
              {cena.capa && <img src={cena.capa} alt="" loading="lazy" />}
              <span>{cena.nome}</span>
              <small>{(cena.areas || []).length} ponto(s)</small>
            </button>
            {mestre && (
              <button
                type="button" className="cenas-apagar"
                onClick={async () => {
                  /* A pergunta nomeia a cena E o que vai junto: quem lê
                     "excluir A porta do porão" não imagina que o amuleto
                     que o primo já pegou sai junto. */
                  const tambem = ['a arte dela'];
                  if ((cena.areas || []).some(a => a.acao === 'pegar')) {
                    tambem.push('o registro de quem pegou o quê');
                  }
                  if (!await confirmarExclusao(cena.nome, { tambem, generico: 'esta cena' })) return;
                  await apagar(cena.id);
                }}
              >
                Apagar
              </button>
            )}
          </li>
        ))}
      </ul>

      {/* ── O RASCUNHO ────────────────────────────────────────────────── */}
      {rascunho && mestre && (
        <form
          className="cenas-rascunho"
          onSubmit={async (evento) => {
            evento.preventDefault();
            setSalvando(true);
            try {
              await gravar({
                ...rascunho.cena,
                mapaDeOrigem: rascunho.mapaId,
                ponto: { ...rascunho.ponto, mapaId: rascunho.mapaId, liberacao: LIBERACAO.LIVRE },
              }, rascunho.arte);
              setRascunho(null);
            } finally {
              setSalvando(false);
            }
          }}
        >
          <h3>{rascunho.cena.nome}</h3>
          <p className="cenas-dica">{rascunho.arte?.autoria}</p>

          <label>
            Nome da cena
            <input
              value={rascunho.cena.nome}
              onChange={e => setRascunho(r => ({ ...r, cena: { ...r.cena, nome: e.target.value } }))}
            />
          </label>

          <label>
            Em qual mapa fica o ponto
            <select
              value={rascunho.mapaId || ''}
              onChange={e => setRascunho(r => ({ ...r, mapaId: e.target.value || null }))}
            >
              <option value="">Nenhum (só na lista)</option>
              {mapas.map(mapa => <option key={mapa.id} value={mapa.id}>{mapa.nome || mapa.id}</option>)}
            </select>
          </label>

          {rascunho.mapaId && (
            <OndeFicaOPonto
              mapa={mapas.find(m => m.id === rascunho.mapaId)}
              ponto={rascunho.ponto}
              aoMover={p => setRascunho(r => ({ ...r, ponto: { ...r.ponto, ...p } }))}
            />
          )}

          <Publico
            rotulo="Quem vê o ponto no mapa"
            valor={rascunho.ponto.publicoDoPonto}
            pessoas={pessoas}
            aoMudar={p => setRascunho(r => ({ ...r, ponto: { ...r.ponto, publicoDoPonto: p } }))}
          />

          <div className="cenas-botoes">
            <button type="submit" className="cenas-acao" disabled={salvando}>
              {salvando ? 'Publicando…' : 'Publicar a cena'}
            </button>
            <button type="button" onClick={() => setRascunho(null)} disabled={salvando}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      {mestre && (
        <footer className="cenas-rodape">
          <button type="button" className="cenas-desligar" onClick={() => trocarPiloto(false)}>
            Desligar o piloto nesta mesa
          </button>
          <small>
            Desligar não apaga cena nenhuma: elas só param de aparecer, e religar devolve tudo.
          </small>
        </footer>
      )}
    </section>
  );
}
