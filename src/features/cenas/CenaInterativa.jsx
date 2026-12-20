import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ACOES, areaDaImagem, pontoNoQuadro, areasVisiveis, areaLiberada,
  podeColetar, jaColetado, quemColetou, resultadoVisivel,
} from './cena.mjs';
import { useArteDaCena } from './useCenas';
import ApresentarNPC from './ApresentarNPC.jsx';
import CenaSobPressao from './CenaSobPressao.jsx';
import {
  comecar, trocarFase, avancarFase, reverterFase,
  pausar, retomar, encerrar, escolherRota, areasAtivas,
} from './perseguicao.mjs';
import { usePressaoDaMesa } from './usePressaoDaMesa';
import { abrir as abrirNpc, avancar, voltar, fechar as fecharNpc, cenaDoNpcNova } from './npc.mjs';
import './cena-interativa.css';

/**
 * A APROXIMAÇÃO
 *
 * Uma camada por cima do mapa, não uma rota. A diferença não é de estilo:
 * é o que faz "ao voltar, preserve posição, zoom e estado" ser verdade sem
 * nenhum código de restauração. O mapa nunca é desmontado, então não há o
 * que restaurar — ele está exatamente onde o jogador o deixou, porque ele
 * nunca saiu de lá. Salvar e repor zoom e rolagem funcionaria quase
 * sempre, e "quase sempre" numa mesa ao vivo é o mestre esperando o
 * jogador reencontrar onde estava.
 *
 * O preço é que a cena fica dentro da árvore do mapa, e por isso ela não
 * pode custar enquanto está fechada: a arte só é pedida depois que abre.
 */

/* A moldura medida em pixel. A imagem deitada numa caixa em pé sobra
   barra preta, e um ponto colocado sobre a caixa em vez de sobre a imagem
   anda sozinho quando a janela muda de forma. */
function useMoldura(refDoQuadro, arte) {
  const [moldura, setMoldura] = useState({ x: 0, y: 0, largura: 0, altura: 0, escala: 1 });

  useLayoutEffect(() => {
    const quadro = refDoQuadro.current;
    if (!quadro || !arte?.largura || !arte?.altura) return undefined;
    const medir = () => {
      const caixa = quadro.getBoundingClientRect();
      setMoldura(areaDaImagem({
        quadroL: caixa.width, quadroA: caixa.height,
        imagemL: arte.largura, imagemA: arte.altura,
      }));
    };
    medir();
    /* ResizeObserver e não `resize` da janela: entrar em tela cheia muda
       o tamanho do elemento sem passar por um resize que dê para ouvir a
       tempo, e o ponto ficaria deslocado até o próximo redesenho. */
    const observador = new ResizeObserver(medir);
    observador.observe(quadro);
    return () => observador.disconnect();
  }, [refDoQuadro, arte?.largura, arte?.altura]);

  return moldura;
}

/**
 * O RELEVO — o "2,5D leve" do pedido.
 *
 * Duas camadas que se deslocam quantidades diferentes conforme o ponteiro
 * anda. Nada de 3D de verdade, nada de perspectiva: só `translate3d`, que
 * o navegador compõe na GPU sem repintar nada. É o efeito mais barato que
 * dá sensação de profundidade, e é o único que cabe no desktop fraco que
 * esta mesa usa.
 *
 * Três limites deliberados:
 *   · o deslocamento é de poucos pixels, senão o amuleto "nada" na tela;
 *   · ele só responde a ponteiro FINO (mouse). No celular o dedo tapa o
 *     objeto e o giroscópio não vale o custo;
 *   · com movimento reduzido ele não existe — nem atenuado. Quem pediu
 *     menos movimento pediu menos movimento.
 */
function useRelevo(ligado) {
  const [desvio, setDesvio] = useState({ x: 0, y: 0 });
  const quadroPedido = useRef(0);

  const aoMover = useCallback((evento) => {
    if (!ligado) return;
    if (quadroPedido.current) return;        /* no máximo um por quadro */
    const alvo = evento.currentTarget.getBoundingClientRect();
    const px = (evento.clientX - alvo.left) / alvo.width - 0.5;
    const py = (evento.clientY - alvo.top) / alvo.height - 0.5;
    quadroPedido.current = requestAnimationFrame(() => {
      quadroPedido.current = 0;
      setDesvio({ x: +(px * 2).toFixed(3), y: +(py * 2).toFixed(3) });
    });
  }, [ligado]);

  const aoSair = useCallback(() => {
    if (quadroPedido.current) { cancelAnimationFrame(quadroPedido.current); quadroPedido.current = 0; }
    setDesvio({ x: 0, y: 0 });
  }, []);

  useEffect(() => () => {
    if (quadroPedido.current) cancelAnimationFrame(quadroPedido.current);
  }, []);

  return { desvio, aoMover, aoSair };
}

function movimentoReduzido() {
  if (typeof document === 'undefined') return false;
  return document.documentElement.dataset.motion === 'reduced';
}

export default function CenaInterativa({
  cena, membro, mestre, registro, liberadas = [],
  aoColetar, aoDevolver, aoFechar, aoTrocarMapa,
  npcs = [], presencas = [], pessoas = [],
}) {
  /*
    A PRÉVIA DO JOGADOR.

    O mestre olha a cena com os olhos de alguém. É a fase 2 do pedido, e é
    o que responde à pergunta que ele faz toda vez antes de publicar: "o
    Haru consegue ver a fresta?".

    Como funciona: a prévia NÃO é uma segunda tela nem uma simulação. Ela
    passa pelas MESMAS funções que decidem o que o jogador vê —
    `areasVisiveis` com `mestre: false` e o uid de quem ele escolheu. Uma
    prévia que reimplementasse a conta mostraria o que o programador
    achou, não o que o servidor entrega; e a conta que importa é a do
    servidor.

    O limite honesto: ela mostra o que a TELA faria com os documentos que
    ESTE cliente tem. O mestre recebe todos os segredos, então a prévia
    acerta o que ele vê de menos, não o que o jogador receberia de menos
    por permissão do banco. Para a cena, as duas contas são a mesma — a
    peneira da tela usa o mesmo público que gera os documentos.
  */
  const [prevendo, setPrevendo] = useState('');
  const ehMestreAgora = mestre && !prevendo;
  const uid = prevendo || String(membro?.uid || '');
  const refDoQuadro = useRef(null);
  const refDaSaida = useRef(null);
  const { arte, carregando } = useArteDaCena(cena?.id);
  const moldura = useMoldura(refDoQuadro, arte);

  const [aberta, setAberta] = useState(null);     /* a área sendo olhada de perto */
  const [recado, setRecado] = useState(null);     /* o que deu errado, em palavras */
  const [entregando, setEntregando] = useState(null);
  /* O NPC em cena. Mora aqui por enquanto, e não num documento: a fase 3
     entrega a apresentação; sincronizar a condução entre as telas da mesa
     é a fase seguinte, e guardar num documento pela metade seria um
     estado que a mesa vê e o mestre não controla. */
  const [noNpc, setNoNpc] = useState(cenaDoNpcNova);
  /* A PERSEGUIÇÃO. Opcional: a cena funciona inteira sem ela, e é assim
     que ela nasce. Ligar é um ato do mestre, e o estado mora num
     documento — a fase, a pausa e a rota são o que a MESA vive, não o que
     a tela do mestre sabe. */
  const { pressao, publicar, publicarRota } = usePressaoDaMesa({
    cenaId: cena?.id, mestre,
  });

  const reduzido = movimentoReduzido();
  const fino = typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches;
  const relevo = useRelevo(!reduzido && fino);

  const areas = useMemo(() => {
    /* Duas peneiras, nesta ordem: primeiro QUEM pode ver (permissão),
       depois O QUE responde nesta fase (urgência). A ordem importa —
       inverter deixaria a fase decidir sobre áreas que a pessoa nem
       deveria receber. */
    const minhas = areasVisiveis(cena, uid, ehMestreAgora, liberadas);
    return areasAtivas({ areas: minhas }, pressao);
  }, [cena, uid, ehMestreAgora, liberadas, pressao]);

  /* O foco nasce na saída. Quem abriu a cena com o teclado precisa saber
     como sair dela antes de saber o que tem dentro — e quem abriu com o
     mouse não é incomodado por isso. */
  useEffect(() => { refDaSaida.current?.focus(); }, [cena?.id]);

  /*
    O ESCAPE DESCE UM NÍVEL POR VEZ.

    Três níveis empilham nesta tela: o painel de olhar de perto, o NPC em
    cena e a cena. Um Escape fecha o de cima e para.

    Isto precisou ser resolvido AQUI e não no componente do NPC. As duas
    telas ouvem o `keydown` na mesma `window`, em fase de captura, e
    `stopPropagation` não impede outro ouvinte do MESMO elemento — os dois
    disparam. `stopImmediatePropagation` impediria, mas só os registrados
    depois, e o da cena é registrado primeiro: quando o do NPC rodasse, a
    cena já teria fechado. Quem sabe de todos os níveis é quem os empilha,
    então é a cena que decide.
  */
  useEffect(() => {
    const aoTeclar = (evento) => {
      if (evento.key !== 'Escape') return;
      evento.stopPropagation();
      if (aberta) { setAberta(null); return; }
      /* Com NPC em cena, o Escape é dele — e o componente do NPC o trata.
         A cena só não fecha. */
      if (noNpc.momento === 'aberto') return;
      aoFechar?.();
    };
    window.addEventListener('keydown', aoTeclar, true);
    return () => window.removeEventListener('keydown', aoTeclar, true);
  }, [aberta, noNpc.momento, aoFechar]);

  const usarArea = useCallback(async (area) => {
    setRecado(null);

    if (area.acao === ACOES.OLHAR) { setAberta(area); return; }

    if (area.acao === ACOES.TROCAR_MAPA) {
      /* Trocar o mapa é do mestre, e só pelo gatilho dele. Um jogador
         clicando numa área de troca não muda a tela de ninguém. */
      if (!mestre) { setRecado('O mestre decide quando esta passagem abre.'); return; }
      aoTrocarMapa?.(area.destino, area);
      return;
    }

    if (area.acao === ACOES.FALAR) {
      const quem = npcs.find(n => String(n.id) === String(area.npc || area.destino));
      if (!quem) { setRecado('Este ponto ainda não tem ninguém ligado a ele.'); return; }
      setNoNpc(estado => abrirNpc(estado, quem));
      return;
    }

    if (area.acao === ACOES.PEGAR) {
      setEntregando(area.id);
      const resposta = await aoColetar?.(cena, area);
      setEntregando(null);
      if (resposta?.ok) return;
      setRecado(
        resposta?.motivo === 'rede'
          ? 'A rede falhou e o item continua aí. Toque de novo.'
          : resposta?.motivo === 'ja-foi'
            ? 'Alguém chegou primeiro.'
            : resposta?.motivo === 'ja-e-seu'
              ? 'Isto já está com você.'
              : resposta?.motivo === 'mestre-nao-pega'
                ? 'Quem pega é a mesa.'
                : 'Não deu para pegar.',
      );
      return;
    }

    setAberta(area);
  }, [cena, mestre, aoColetar, aoTrocarMapa]);

  if (!cena) return null;

  return (
    <div className="cena-camada" role="dialog" aria-modal="true" aria-label={cena.nome}>
      <div className="cena-topo">
        <h2 className="cena-nome">{cena.nome}</h2>
        <button
          type="button" ref={refDaSaida} className="cena-saida"
          onClick={() => aoFechar?.()}
        >
          Voltar ao mapa
        </button>
      </div>

      <div
        className="cena-quadro" ref={refDoQuadro}
        data-luz={cena.luz?.tipo || 'dia'}
        onPointerMove={relevo.aoMover}
        onPointerLeave={relevo.aoSair}
      >
        {carregando && <div className="cena-esqueleto" aria-hidden="true" />}

        {arte?.url && (
          <img
            className="cena-arte" src={arte.url} alt=""
            /* eager de propósito: esta imagem É a cena. Adiá-la mostra um
               buraco onde o jogador já está olhando. */
            loading="eager" decoding="async" draggable="false"
          />
        )}

        {!carregando && !arte?.url && (
          <p className="cena-sem-arte">
            A imagem desta cena não carregou. Os pontos continuam aqui.
          </p>
        )}

        {/* Os pontos. Posicionados a partir da MOLDURA, não da caixa. */}
        {moldura.largura > 0 && areas.map((area) => {
          const canto = pontoNoQuadro({ x: area.x, y: area.y }, moldura);
          const pego = jaColetado(registro, area.id);
          const dono = quemColetou(registro, area.id);
          const direito = podeColetar({ area, registro, uid, ehMestre: ehMestreAgora, liberadas });
          const presa = !areaLiberada(area, liberadas);
          const profundidade = area.relevo || 0;

          return (
            <button
              type="button"
              key={area.id}
              className="cena-ponto"
              data-acao={area.acao}
              data-pego={pego ? 'sim' : 'nao'}
              data-presa={presa ? 'sim' : 'nao'}
              data-entregando={entregando === area.id ? 'sim' : 'nao'}
              style={{
                left: `${canto.esquerda}px`,
                top: `${canto.topo}px`,
                width: `${(area.largura / 100) * moldura.largura}px`,
                height: `${(area.altura / 100) * moldura.altura}px`,
                /* O relevo entra só como translação. Uma única propriedade
                   composta, nenhuma repintura. */
                '--desvio-x': `${relevo.desvio.x * profundidade * 6}px`,
                '--desvio-y': `${relevo.desvio.y * profundidade * 6}px`,
              }}
              onClick={() => usarArea(area)}
              disabled={entregando === area.id || (area.acao === ACOES.PEGAR && pego)}
              aria-label={
                pego
                  ? `${area.nome} — já foi pego`
                  : presa
                    ? `${area.nome} — o mestre ainda não liberou`
                    : area.nome
              }
              title={ehMestreAgora && presa ? `${area.nome} (presa: só você vê)` : undefined}
            >
              {area.acao === ACOES.PEGAR && !pego && (
                <span className="cena-brilho" aria-hidden="true" />
              )}
              <span className="cena-rotulo">
                {area.nome}
                {pego && <small> · com {dono === uid ? 'você' : 'alguém'}</small>}
                {!pego && !direito.pode && direito.motivo === 'sem-permissao' && ehMestreAgora
                  && <small> · restrito</small>}
              </span>
            </button>
          );
        })}
      </div>

      {recado && (
        <p className="cena-recado" role="status">
          {recado}
        </p>
      )}

      {/* O olhar de perto. Um painel, não uma segunda camada: duas camadas
          empilhadas tiram do jogador a noção de onde ele está. */}
      {aberta && resultadoVisivel(aberta, uid, ehMestreAgora) && (
        <div className="cena-perto">
          <h3>{aberta.nome}</h3>
          {aberta.texto && <p>{aberta.texto}</p>}
          <button type="button" onClick={() => setAberta(null)}>Fechar</button>
        </div>
      )}

      {/* A camada de pressão. Desenhada depois dos pontos para ficar por
          cima deles na pilha — mas o véu dela não recebe clique, então os
          pontos continuam apertáveis. */}
      <CenaSobPressao
        estado={pressao}
        mestre={mestre}
        /* O ambiente que a cena declara vale na exploração: um pátio na
           chuva não vira porão porque a camada ligou. */
        ambienteDaCena={cena?.som?.ambiente || ''}
        aoTrocarFase={fase => publicar(e => trocarFase(e.correndo ? e : comecar(e), fase))}
        aoAvancar={() => publicar(avancarFase)}
        aoReverter={() => publicar(reverterFase)}
        aoPausar={() => publicar(pausar)}
        aoRetomar={() => publicar(retomar)}
        aoEncerrar={() => publicar(encerrar)}
        /* A rota é do jogador: vai por `publicarRota`, que não exige ser
           mestre. A mesa inteira precisa ver qual rota foi escolhida para
           o mestre narrar em cima dela. */
        aoEscolherRota={rota => publicarRota(e => escolherRota(e, rota))}
      />

      {/* O NPC, numa faixa embaixo: o cenário continua visível atrás,
          porque o encontro acontece dentro da exploração. */}
      <ApresentarNPC
        npc={npcs.find(n => String(n.id) === String(noNpc.npcId)) || null}
        estado={noNpc}
        mestre={mestre}
        presencas={presencas}
        aoAvancar={() => setNoNpc(e => avancar(e, npcs.find(n => String(n.id) === String(e.npcId))))}
        aoVoltar={() => setNoNpc(voltar)}
        aoFechar={() => setNoNpc(fecharNpc)}
      />

      {/* A fileira do mestre. Só o que ele usa no meio da cena; o resto
          mora no editor. */}
      {/* A FILEIRA DO MESTRE. Continua aparecendo durante a prévia, e tem
          de continuar: é por ela que ele sai da prévia. Uma prévia sem
          saída seria o mesmo defeito do armário que prendia. */}
      {mestre && (
        <div className="cena-mestre">
          <label className="cena-prevendo">
            Ver como
            <select value={prevendo} onChange={e => setPrevendo(e.target.value)}>
              <option value="">mestre (vejo tudo)</option>
              {pessoas.map(pessoa => (
                <option key={pessoa.uid || pessoa.id} value={String(pessoa.uid || pessoa.id)}>
                  {pessoa.nome || pessoa.uid || pessoa.id}
                </option>
              ))}
            </select>
          </label>
          {prevendo && (
            <span className="cena-aviso-previa" role="status">
              Prévia: você está vendo o que essa pessoa vê.
            </span>
          )}
          {areas.filter(a => a.acao === ACOES.PEGAR && jaColetado(registro, a.id)).map(a => (
            <button
              key={a.id} type="button" className="cena-devolver"
              onClick={() => aoDevolver?.(cena.id, a.id)}
            >
              Devolver {a.nome}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
