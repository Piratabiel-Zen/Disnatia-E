import React, { useEffect, useRef, useState } from 'react';
import { query, orderBy, limit, onSnapshot } from 'firebase/firestore';
import { col } from '../core/campaign';
import {
  intensidadeDoGolpe, medidasDoGolpe, vetorDoGolpe, faixaDaMesa,
  chaveDoGolpe, rolagemDaAcao, ritmoDoGolpe, duracaoDoGolpe, alturaDoNumero,
  TEMPOS, RITMO_CURTO,
} from './golpe.mjs';
import './golpe-no-mapa.css';

/**
 * O GOLPE, NO MAPA
 *
 * ═══════════════════════════════════════════════════════════════════
 * O QUE ESTE COMPONENTE NÃO FAZ
 * ═══════════════════════════════════════════════════════════════════
 *
 * Não calcula dano. Não aplica PV. Não decide acerto. Não gasta custo nem
 * recarga. Não grava nada em lugar nenhum.
 *
 * Ele LÊ dois canais que já existiam antes dele — `combat_action_events`,
 * onde a habilidade foi anunciada, e `public_dice_events`, onde o dado
 * caiu — e desenha o que já aconteceu. Se ele falhar, sumir ou nunca
 * montar, o jogo segue idêntico.
 *
 * O pedido é explícito: "não invente uma nova camada de sincronização se o
 * fluxo atual já resolve isso". Não inventei. Os dois canais têm portões
 * de entrega (`createLiveEventGate`, `createLiveSnapshotGate`) e eles
 * continuam sendo quem decide o que é novidade.
 *
 * ═══════════════════════════════════════════════════════════════════
 * POR QUE ESPERAR O DADO (Tempo B)
 * ═══════════════════════════════════════════════════════════════════
 *
 * Entre tocar no gesto e tocar conforme o dado, o Gabriel escolheu o
 * segundo, e a razão é boa: a apresentação nunca contradiz a rolagem. A
 * mesa vê o dado cair e o golpe sair daquele número. Custa meia dúzia de
 * décimos, e paga.
 *
 * O preço disso é que um golpe precisa de DOIS eventos, que chegam
 * separados e podem chegar fora de ordem. `rolagemDaAcao` faz a junção —
 * mesma pessoa, logo depois, dentro de uma janela generosa, porque numa
 * mesa real a pessoa aperta a habilidade, fala, e só então rola.
 *
 * ═══════════════════════════════════════════════════════════════════
 * NÃO DUPLICAR
 * ═══════════════════════════════════════════════════════════════════
 *
 * "Recarregar, reconectar, trocar de aba ou receber o mesmo resultado duas
 * vezes não deve duplicar efeitos nem alterações de jogo."
 *
 * Alterações de jogo não correm risco: este componente não faz nenhuma.
 * Para os efeitos, há três camadas, e a de cima é a mais importante:
 *
 *   1. ao montar, tudo o que já está no banco é marcado como visto. Quem
 *      reconecta não assiste à última meia hora de combate de uma vez;
 *   2. os portões dos dois canais filtram o que é entrega local e o que
 *      é novidade do servidor;
 *   3. `chaveDoGolpe` guarda a DUPLA. As duas metades podem passar pelos
 *      portões em momentos diferentes e formarem o mesmo par duas vezes.
 *
 * ═══════════════════════════════════════════════════════════════════
 * O CUSTO
 * ═══════════════════════════════════════════════════════════════════
 *
 * Um golpe por vez na tela. O pedido manda limitar simultâneos, e aqui
 * isso também é desenho: dois golpes sobrepostos não são duas cenas, são
 * borrão.
 *
 * Só `transform` e `opacity` animam. Nada de filtro — medi neste projeto
 * que a EXISTÊNCIA de um filtro num elemento animado custa mais que o raio
 * dele. Nada de blur de tela inteira, que o pedido proíbe por escrito.
 *
 * Quando não há golpe, o componente devolve `null`: nenhum nó, nenhuma
 * animação viva, custo zero. É o que o pedido chama de não "manter efeitos
 * ativos em telas fechadas".
 *
 * ═══════════════════════════════════════════════════════════════════
 * DOIS REGISTROS DE TEMPO
 * ═══════════════════════════════════════════════════════════════════
 *
 * A primeira vez que uma habilidade aparece na sessão, ela toca inteira.
 * Da segunda em diante, a versão curta. O 20 natural nunca encurta.
 *
 * Isso não é economia de tempo de máquina, é de paciência: o que faz a
 * mesa achar o golpe lento não é a cena ser longa, é o vigésimo custar o
 * mesmo que o primeiro. Quem decide é `ritmoDoGolpe`, com memória de aba
 * — nada vai para o banco.
 */

const VAZIO = { chave: '', acao: null, rolagem: null, acertou: null, ritmo: 'completo', vida: 0 };

/* Um rabicho depois da duração declarada, para o último quadro não ser
   cortado no meio do próprio desaparecimento. Sem ele, a diferença de
   alguns milissegundos entre o relógio da folha e o do JavaScript aparece
   como um pisca na saída. */
const RABICHO = 160;

export default function GolpeNoMapa({ moldura, tokens = [], sistema, ligado = true, aoAtingir }) {
  const [cena, setCena] = useState(VAZIO);
  const acoesRecentes = useRef([]);
  const rolagensRecentes = useRef([]);
  const jaMostrados = useRef(new Set());
  const tempos = useRef([]);
  /* O sistema é lido dentro do ouvinte, que não re-registra a cada
     renderização: por referência, para a faixa de acerto ser sempre a da
     mesa de agora sem reabrir as escutas. */
  const sistemaRef = useRef(sistema);
  sistemaRef.current = sistema;

  /* Escutar os dois canais. Nenhum deles é criado aqui: os dois já
     existiam, e outros componentes continuam lendo os mesmos. */
  useEffect(() => {
    if (!ligado) return undefined;
    const paraLimpar = [];

    const guardar = (lista, valor, maximo = 12) => {
      lista.current = [...lista.current.filter(x => x.id !== valor.id), valor].slice(-maximo);
    };

    /* `primeiro` existe para quem chega no meio: ao montar, o que já está
       no banco é passado, não novidade. Sem isto, reconectar faria a
       pessoa assistir a todos os golpes guardados de uma vez. */
    let primeiraAcao = true;
    paraLimpar.push(onSnapshot(
      query(col('combat_action_events'), orderBy('ts', 'desc'), limit(10)),
      snap => {
        if (primeiraAcao) {
          primeiraAcao = false;
          snap.docs.forEach(d => jaMostrados.current.add(`visto:${d.id}`));
          snap.docs.forEach(d => guardar(acoesRecentes, { id: d.id, ...(d.data() || {}) }));
          return;
        }
        snap.docChanges().forEach(troca => {
          if (troca.type === 'removed') return;
          guardar(acoesRecentes, { id: troca.doc.id, ...(troca.doc.data() || {}) });
        });
        tentarMontar();
      },
      () => {},
    ));

    let primeiroDado = true;
    paraLimpar.push(onSnapshot(
      query(col('public_dice_events'), orderBy('publishedAt', 'desc'), limit(10)),
      snap => {
        if (primeiroDado) {
          primeiroDado = false;
          snap.docs.forEach(d => guardar(rolagensRecentes, { id: d.id, ...(d.data() || {}) }));
          return;
        }
        snap.docChanges().forEach(troca => {
          if (troca.type === 'removed') return;
          guardar(rolagensRecentes, { id: troca.doc.id, ...(troca.doc.data() || {}) });
        });
        tentarMontar();
      },
      () => {},
    ));

    /* A junção. Procura o par mais recente que ainda não foi mostrado. */
    function tentarMontar() {
      for (const acao of [...acoesRecentes.current].reverse()) {
        if (jaMostrados.current.has(`visto:${acao.id}`)) continue;
        const rolagem = [...rolagensRecentes.current].reverse().find(r => rolagemDaAcao(acao, r));
        if (!rolagem) continue;
        const chave = chaveDoGolpe(acao, rolagem);
        if (!chave || jaMostrados.current.has(chave)) continue;
        jaMostrados.current.add(chave);
        jaMostrados.current.add(`visto:${acao.id}`);
        if (jaMostrados.current.size > 240) {
          jaMostrados.current = new Set([...jaMostrados.current].slice(-160));
        }
        const dadoDaVez = Number(rolagem?.total ?? rolagem?.valor ?? rolagem?.resultado);
        const { acertou: acertouAgora, absurdo: absurdoAgora } = intensidadeDoGolpe(
          acao.abilityType, dadoDaVez, faixaDaMesa(sistemaRef.current),
        );
        /* O ritmo é decidido AQUI, uma vez, e guardado: `ritmoDoGolpe`
           marca a habilidade como vista, e perguntar de novo a cada
           renderização faria a estreia durar um quadro só. */
        const ritmo = ritmoDoGolpe(acao, { absurdo: absurdoAgora });
        const vida = duracaoDoGolpe({
          absurdo: absurdoAgora, esperaDado: false, curto: ritmo === 'curto',
        }) + RABICHO;
        setCena({ chave, acao, rolagem, acertou: acertouAgora, ritmo, vida });
        return;
      }
    }

    return () => {
      paraLimpar.forEach(parar => parar());
      tempos.current.forEach(clearTimeout);
      tempos.current = [];
    };
  }, [ligado]);

  /* A cena sai sozinha quando acaba. Um golpe por vez: o próximo só entra
     depois, e isso é limite de custo e de leitura ao mesmo tempo. */
  useEffect(() => {
    if (!cena.chave) return undefined;
    const t = window.setTimeout(() => setCena(VAZIO), cena.vida || 2400);
    return () => window.clearTimeout(t);
  }, [cena.chave, cena.vida]);

  /* Avisa o mapa na hora do contato, para o ALVO reagir.
     Quem desenha o token é o mapa, e o token tem transform inline — então
     o recuo tem de ser aplicado lá, não aqui. Este componente diz quando
     e para onde; o mapa diz em quem. */
  const avisar = useRef(aoAtingir);
  avisar.current = aoAtingir;
  useEffect(() => {
    if (!cena.chave || !cena.acao?.targetId || !avisar.current) return undefined;
    /* Na versão curta a cena inteira toca nesta fração — inclusive o
       instante do contato. Avisar o mapa no tempo cheio faria o alvo
       reagir depois de o golpe já ter passado por ele. */
    const compasso = cena.ritmo === 'curto' ? RITMO_CURTO : 1;
    const quando = window.setTimeout(() => {
      avisar.current?.({
        id: String(cena.acao.targetId),
        acertou: cena.acertou !== false,
      });
    }, Math.round((cena.acertou === false ? 300 : TEMPOS.ateOContato) * compasso));
    return () => window.clearTimeout(quando);
  }, [cena.chave, cena.acao?.targetId, cena.acertou, cena.ritmo]);

  if (!ligado || !cena.chave || !moldura) return null;

  const { acao, rolagem } = cena;
  const valorDoDado = Number(rolagem?.total ?? rolagem?.valor ?? rolagem?.resultado);
  const faixa = faixaDaMesa(sistema);
  const { forca, absurdo, acertou, perto } = intensidadeDoGolpe(acao.abilityType, valorDoDado, faixa);
  const medidas = medidasDoGolpe(forca, absurdo);

  /* Onde cada um está, em pixels da moldura do mapa. Os tokens vivem em
     porcentagem, que é como esta tela sempre os posicionou. */
  const aondeEsta = (id, xGuardado, yGuardado) => {
    const token = tokens.find(t => String(t.id) === String(id));
    const x = Number(token?.x ?? xGuardado);
    const y = Number(token?.y ?? yGuardado);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    return { x: (x / 100) * moldura.largura, y: (y / 100) * moldura.altura };
  };

  const de = aondeEsta(String(acao.actorId || '').replace(/^p_/, ''), acao.actorX, acao.actorY);
  const para = aondeEsta(acao.targetId, acao.targetX, acao.targetY);
  /* O tamanho do alvo decide a que altura o número flutua: sobre um token
     grande, a folga fixa cairia dentro do retrato dele. */
  const tamanhoDoAlvo = tokens.find(t => String(t.id) === String(acao.targetId))?.size;

  /* Sem os dois lados não há golpe a desenhar. Acontece quando ninguém
     escolheu alvo, e aí o anúncio de habilidade que já existia continua
     dando conta sozinho — como dava antes deste componente existir. */
  if (!de || !para) return null;

  const v = vetorDoGolpe(de, para);
  const estilo = {
    '--de-x': `${de.x}px`, '--de-y': `${de.y}px`,
    '--para-x': `${para.x}px`, '--para-y': `${para.y}px`,
    '--angulo': `${v.angulo}rad`,
    '--distancia': `${v.distancia}px`,
    '--grossura': `${medidas.grossuraDaLanca}px`,
    '--recuo-x': `${v.ux * medidas.recuo}px`,
    '--recuo-y': `${v.uy * medidas.recuo}px`,
    '--empurrao-x': `${v.ux * medidas.empurrao}px`,
    '--empurrao-y': `${v.uy * medidas.empurrao}px`,
    '--lado-x': `${-v.uy * 17}px`,
    '--lado-y': `${v.ux * 17}px`,
    /* O número: corpo, altura acima da cabeça do alvo, e para que lado
       ele escorrega quando o golpe não pega. */
    '--corpo': `${medidas.corpoDoNumero}px`,
    '--alto': `${alturaDoNumero(medidas.corpoDoNumero, tamanhoDoAlvo)}px`,
    '--passou-x': `${v.ux * 30}px`,
    '--passou-y': `${v.uy * 30}px`,
    /* Quão perto a falha chegou, de 0 a 1. Só a falha usa: é com ele que
       o corpo do número separa "nem perto" de "passei raspando", que na
       escala da força estavam a dois pixels um do outro. */
    '--perto': acertou === false ? Number(perto ?? 0).toFixed(3) : 1,
    /* O compasso da cena inteira, numa variável só: a folha multiplica
       toda duração e todo atraso por ela. */
    '--ritmo': cena.ritmo === 'curto' ? RITMO_CURTO : 1,
    '--anel': medidas.anel,
    '--cor': acao.color || '#A855F7',
  };

  return (
    <div
      className="gnm"
      key={cena.chave}
      style={estilo}
      data-acertou={acertou === false ? 'nao' : 'sim'}
      data-absurdo={absurdo ? 'sim' : undefined}
      data-ritmo={cena.ritmo === 'curto' ? 'curto' : 'completo'}
      aria-hidden="true"
    >
      <i className="gnm-lanca" />
      {acertou !== false && (
        <>
          <i className="gnm-contato" />
          <span className="gnm-fagulhas">
            {Array.from({ length: medidas.fagulhas }, (_, i) => (
              <i
                key={i}
                style={{
                  '--fx': `${Math.cos(v.angulo + (i - medidas.fagulhas / 2) * 0.3) * (28 + forca * 46 + i * 3)}px`,
                  '--fy': `${Math.sin(v.angulo + (i - medidas.fagulhas / 2) * 0.3) * (28 + forca * 46 + i * 3)}px`,
                  '--i': i,
                }}
              />
            ))}
          </span>
        </>
      )}
      {/*
        O NÚMERO.

        É o valor do DADO, que é o que a mesa viu cair — nada de dano, PV
        ou conta de jogo: este componente não calcula nenhum e não vai
        começar agora. O corpo dele sai da mesma força que governa a
        lança, as fagulhas e o anel, então um 20 de ultimate chega com o
        dobro do tamanho de um 12 comum sem nenhuma regra própria.

        NA FALHA ELE TAMBÉM APARECE, e isso é o ponto. A curva de
        `intensidadeDoGolpe` já distingue "passei raspando" de "nem
        perto", e até aqui essa diferença era invisível: a falha não
        desenhava nada além da lança passando. Com o número, o corpo
        menor do 1 ao lado do corpo maior do 10 mostra na tela uma
        diferença que o modelo já calculava e ninguém via.
      */}
      {Number.isFinite(valorDoDado) && (
        <span className="gnm-numero"><b>{valorDoDado}</b></span>
      )}
      {absurdo && (
        <>
          <i className="gnm-onda" />
          <i className="gnm-onda gnm-onda-b" />
        </>
      )}
    </div>
  );
}

export { TEMPOS };
