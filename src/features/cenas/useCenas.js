import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  deleteDoc, getDoc, setDoc, serverTimestamp,
} from 'firebase/firestore';
import { onSnapshot } from '../../adventure/sharedSnapshot';
import { col, docIn, globalDoc } from '../../core/campaign';
import { observarLiberados } from '../acesso/observarLiberados';
import { ehMestre } from '../../core/acesso.mjs';
import {
  COLECOES, cenaNova, partirCena, juntarCena, paraOBanco,
  idDaColeta, registroDeColetas, podeColetar,
} from './cena.mjs';
import { DOC_PILOTO, noPiloto, ligar, desligar, PILOTO_VAZIO } from './pilotoDeCenas.mjs';

/**
 * AS CENAS, VINDAS DO BANCO
 *
 * Três assinaturas, nunca quatro:
 *
 *   `cenas` e `cena_segredos` por `observarLiberados`, que é o caminho que
 *   este projeto já usa para material liberado por pessoa. Ele pede em duas
 *   consultas o que a regra aprova, porque uma regra que olha o documento
 *   reprova a consulta inteira em vez de filtrar.
 *
 *   `cena_coleta` direto, porque quem pegou o quê a mesa toda pode saber.
 *
 *   A ARTE NÃO TEM ASSINATURA. Ela é buscada uma vez, quando a cena abre,
 *   e fica guardada na sessão. Assinar a arte de todas as cenas foi
 *   justamente o que fazia a aba custar 400ms para abrir: o peso não era
 *   desenhar uma cena, era carregar todas.
 */

/* Um cache de arte por sessão. Vive fora do React de propósito: trocar de
   aba e voltar não devolve o custo do download. */
const arteNaSessao = new Map();

export function esquecerArte(cenaId) {
  if (cenaId) arteNaSessao.delete(cenaId);
  else arteNaSessao.clear();
}

/** A chave do piloto. Mora num documento global porque ela decide se a
    mesa tem cenas — perguntar isso dentro do escopo da mesa seria
    perguntar depois de já ter montado o que a chave deveria evitar. */
export function usePiloto(mesaId) {
  const [piloto, setPiloto] = useState(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    const [colecao, documento] = DOC_PILOTO.split('/');
    return onSnapshot(
      globalDoc(colecao, documento),
      snap => { setPiloto(snap.exists() ? snap.data() : PILOTO_VAZIO); setCarregando(false); },
      /* Sem permissão ou sem documento, o piloto fica desligado. Falhar
         para o lado de "não existe" é o único jeito de uma chave de teste
         não virar um risco por si só. */
      () => { setPiloto(PILOTO_VAZIO); setCarregando(false); },
    );
  }, []);

  const ligado = noPiloto(piloto, mesaId);

  const trocar = useCallback(async (queroLigado) => {
    const [colecao, documento] = DOC_PILOTO.split('/');
    const proximo = queroLigado ? ligar(piloto, mesaId) : desligar(piloto, mesaId);
    await setDoc(globalDoc(colecao, documento), proximo, { merge: true });
  }, [piloto, mesaId]);

  return { ligado, carregando, trocar };
}

/** A arte de uma cena, pedida só quando precisa. */
export function useArteDaCena(cenaId) {
  const [arte, setArte] = useState(() => arteNaSessao.get(cenaId) || null);
  const [carregando, setCarregando] = useState(Boolean(cenaId) && !arteNaSessao.has(cenaId));

  useEffect(() => {
    if (!cenaId) { setArte(null); setCarregando(false); return undefined; }
    if (arteNaSessao.has(cenaId)) { setArte(arteNaSessao.get(cenaId)); setCarregando(false); return undefined; }
    let vivo = true;
    setCarregando(true);
    getDoc(docIn(COLECOES.ARTE, cenaId))
      .then(snap => {
        if (!vivo) return;
        const dado = snap.exists() ? snap.data() : null;
        arteNaSessao.set(cenaId, dado);
        setArte(dado);
      })
      /* Arte que não veio não trava a navegação: a cena abre com o fundo
         vazio e o mestre vê o aviso. É o pedido literal — "uma imagem que
         falha não bloqueia a navegação". */
      .catch(() => { if (vivo) setArte(null); })
      .finally(() => { if (vivo) setCarregando(false); });
    return () => { vivo = false; };
  }, [cenaId]);

  return { arte, carregando };
}

export function useCenas({ membro, mesaId }) {
  const mestre = ehMestre(membro);
  const uid = String(membro?.uid || '');

  const [documentosDeCena, setDocumentosDeCena] = useState([]);
  const [segredos, setSegredos] = useState([]);
  const [coletas, setColetas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);

  const { ligado: pilotoLigado, carregando: pilotoCarregando, trocar: trocarPiloto } = usePiloto(mesaId);

  /* Nada é assinado enquanto o piloto estiver desligado. Esta é a linha
     que faz "não afetar mesas existentes" ser verdade e não promessa: uma
     mesa fora do piloto não abre assinatura nenhuma, não lê nenhum
     documento e não paga nada por um recurso que ela não usa. */
  const ativo = pilotoLigado;

  useEffect(() => {
    if (!ativo || !membro) { setDocumentosDeCena([]); setCarregando(false); return undefined; }
    setCarregando(true);
    setErro(null);
    return observarLiberados(COLECOES.CENAS, membro,
      lista => { setDocumentosDeCena(lista); setCarregando(false); },
      falha => { setErro(falha); setCarregando(false); });
  }, [ativo, uid, membro?.papel]);

  useEffect(() => {
    if (!ativo || !membro) { setSegredos([]); return undefined; }
    return observarLiberados(COLECOES.SEGREDOS, membro, setSegredos, () => setSegredos([]));
  }, [ativo, uid, membro?.papel]);

  useEffect(() => {
    if (!ativo || !membro) { setColetas([]); return undefined; }
    return onSnapshot(
      col(COLECOES.COLETA),
      snap => setColetas(snap.docs.map(d => ({ ...d.data(), id: d.id }))),
      () => setColetas([]),
    );
  }, [ativo, uid, membro?.papel]);

  /* As cenas montadas: a parte aberta mais os segredos que ESTE cliente
     recebeu. O jogador sem direito simplesmente tem uma cena com menos
     áreas — nenhuma tela precisa saber que faltou alguma. */
  const cenas = useMemo(
    () => documentosDeCena
      .map(doc => juntarCena(doc, segredos))
      .sort((a, b) => (a.criadaEm || 0) - (b.criadaEm || 0)),
    [documentosDeCena, segredos],
  );

  const registro = useMemo(() => registroDeColetas(coletas), [coletas]);

  /* ── ESCRITAS DO MESTRE ───────────────────────────────────────────── */

  const gravar = useCallback(async (cena, arte) => {
    const { documentoDaCena, documentosDeSegredo } = partirCena(cena);

    /* A arte primeiro. Se ela falhar, a cena não chega a existir — melhor
       do que uma cena publicada apontando para uma imagem que não subiu. */
    if (arte) {
      await setDoc(docIn(COLECOES.ARTE, cena.id),
        { ...arte, liberadoParaTodos: true, liberadoPara: [] });
      arteNaSessao.set(cena.id, arte);
    }

    /* Os segredos antes da cena, pelo mesmo motivo: a cena é o que o
       jogador vê primeiro, então ela é a última a aparecer. */
    for (const segredo of documentosDeSegredo) {
      await setDoc(docIn(COLECOES.SEGREDOS, segredo.id), segredo);
    }

    /* Segredo de área que o mestre apagou ou abriu precisa sair, senão
       continua entregue a quem já tinha direito. */
    const devemExistir = new Set(documentosDeSegredo.map(s => s.id));
    const presentes = segredos.filter(s => s.cenaId === cena.id);
    for (const sobrando of presentes) {
      if (!devemExistir.has(sobrando.id)) await deleteDoc(docIn(COLECOES.SEGREDOS, sobrando.id));
    }

    await setDoc(docIn(COLECOES.CENAS, cena.id), {
      ...documentoDaCena,
      ...paraOBanco(cena.publico),
      atualizadaEm: serverTimestamp(),
    });
  }, [segredos]);

  const criar = useCallback(async (parcial) => {
    const cena = cenaNova(parcial);
    await gravar(cena, null);
    return cena;
  }, [gravar]);

  const apagar = useCallback(async (cenaId) => {
    /* De dentro para fora: segredo, arte e coleta antes da cena. Ao
       contrário, uma falha no meio deixa segredo órfão — um documento
       ainda entregue a um jogador de uma cena que não existe mais. */
    for (const segredo of segredos.filter(s => s.cenaId === cenaId)) {
      await deleteDoc(docIn(COLECOES.SEGREDOS, segredo.id));
    }
    for (const coleta of coletas.filter(c => c.cenaId === cenaId)) {
      await deleteDoc(docIn(COLECOES.COLETA, coleta.id));
    }
    await deleteDoc(docIn(COLECOES.ARTE, cenaId)).catch(() => {});
    await deleteDoc(docIn(COLECOES.CENAS, cenaId));
    esquecerArte(cenaId);
  }, [segredos, coletas]);

  /** Devolver o item. Só o mestre, e é a única forma de desfazer. */
  const devolver = useCallback(
    (cenaId, areaId) => deleteDoc(docIn(COLECOES.COLETA, idDaColeta(cenaId, areaId))),
    [],
  );

  /* ── A COLETA, QUE É DO JOGADOR ───────────────────────────────────── */

  /**
   * Pegar o item. Três coisas valem a pena dizer sobre esta função:
   *
   * 1. Ela não confere se já foi pego antes de escrever. Conferir primeiro
   *    e escrever depois é a corrida clássica: dois cliques no mesmo
   *    segundo passam os dois pela conferência. Quem decide é o `create`,
   *    que o Firestore recusa se o documento existir.
   *
   * 2. Erro de permissão e erro de rede não são a mesma coisa e não podem
   *    virar a mesma mensagem. Permissão negada é resposta: alguém pegou
   *    antes, ou esta pessoa não tinha direito. Rede caída não é resposta
   *    nenhuma, e aí o jogador precisa poder tentar de novo.
   *
   * 3. O item só sai da cena depois do registro. Nunca antes.
   */
  const coletar = useCallback(async (cena, area) => {
    const permissao = podeColetar({ area, registro, uid, ehMestre: mestre });
    if (!permissao.pode) return { ok: false, motivo: permissao.motivo, dono: permissao.dono };

    const id = idDaColeta(cena.id, area.id);
    try {
      await setDoc(docIn(COLECOES.COLETA, id), {
        cenaId: cena.id, areaId: area.id, uid,
        item: area.item?.nome || area.nome,
        quando: serverTimestamp(),
      });
      return { ok: true };
    } catch (falha) {
      const codigo = falha?.code || '';
      if (codigo === 'permission-denied' || codigo === 'already-exists') {
        /* Alguém chegou antes, ou o servidor disse não. A escuta de
           `cena_coleta` já vai trazer quem é — a tela não precisa
           adivinhar nem este caminho precisa ler de novo. */
        return { ok: false, motivo: 'ja-foi', recuperavel: false };
      }
      return { ok: false, motivo: 'rede', recuperavel: true };
    }
  }, [registro, uid, mestre]);

  return {
    /* o que as telas usam */
    cenas, registro, carregando: carregando || pilotoCarregando, erro,
    /* a chave */
    pilotoLigado, trocarPiloto,
    /* escritas */
    criar, gravar, apagar, coletar, devolver,
    mestre,
  };
}
