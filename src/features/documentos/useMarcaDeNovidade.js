import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { activeCampaignId } from '../../core/campaign';
import {
  assentarPrimeiraVisita, chaveDaVisita, depositoDoNavegador, documentosNovos,
  fecharVisita, jaVisto, marcarComoVisto, normalizarVisita, primeiraVisita, visitaVazia,
} from './marcaDeNovidade.mjs';

/**
 * A MARCA DE NOVIDADE, LIGADA NA TELA.
 *
 * Toda a decisão mora em `marcaDeNovidade.mjs`, que não sabe o que é React nem
 * o que é navegador e por isso dá para testar com `node --test`. Aqui só mora
 * a fiação: quando ler, quando gravar, e o cuidado de não gravar em laço.
 *
 * `recebeu` é obrigatório e é a parte sutil: ele diz que a escuta do Firestore
 * JÁ ENTREGOU um retrato, nem que seja uma lista vazia de verdade. Assentar a
 * primeira visita antes disso daria `vistos: []` com a lista ainda por chegar,
 * e um segundo depois o arquivo inteiro apareceria marcado como novidade.
 */
export function useMarcaDeNovidade({ documentos = [], quem = null, mestre = false, recebeu = false } = {}) {
  const deposito = useMemo(() => depositoDoNavegador(), []);
  const chave = quem?.uid ? chaveDaVisita(activeCampaignId(), quem.uid) : '';

  const [visita, setVisita] = useState(visitaVazia);

  // Ler é uma vez por pessoa, não por renderização. Gravar de volta o que
  // acabou de ser lido é como se criam os laços que comem bateria em silêncio.
  useEffect(() => {
    if (!chave || mestre) { setVisita(visitaVazia()); return; }
    setVisita(normalizarVisita(deposito.ler(chave)));
  }, [chave, mestre, deposito]);

  // Os refs existem para a limpeza do desmonte enxergar o estado do ÚLTIMO
  // retrato. Sem eles, a função de limpeza fecharia a visita com a lista que
  // existia quando o efeito foi criado, podando ids que voltaram a existir.
  const docsRef = useRef(documentos);
  docsRef.current = documentos;
  const visitaRef = useRef(visita);
  visitaRef.current = visita;

  const guardar = useCallback(proximo => {
    visitaRef.current = proximo;
    setVisita(proximo);
    if (chave) deposito.gravar(chave, proximo);
  }, [chave, deposito]);

  // Primeira abertura: carimba e dá tudo por visto. Fica de fora do Mestre e
  // de quem não tem identidade — sem identidade não há de quem guardar visita.
  useEffect(() => {
    if (!chave || mestre || !recebeu) return;
    if (!primeiraVisita(visitaRef.current)) return;
    guardar(assentarPrimeiraVisita(docsRef.current));
  }, [chave, mestre, recebeu, guardar, documentos]);

  // Sair da aba adianta o carimbo e poda os ids mortos. NÃO apaga marca: quem
  // apaga é abrir o documento, um a um.
  useEffect(() => {
    if (!chave || mestre) return undefined;
    return () => {
      if (primeiraVisita(visitaRef.current)) return;
      deposito.gravar(chave, fecharVisita(visitaRef.current, docsRef.current));
    };
  }, [chave, mestre, deposito]);

  const novos = useMemo(
    () => new Set(documentosNovos({ documentos, visita, mestre })),
    [documentos, visita, mestre],
  );

  const verDocumento = useCallback(id => {
    if (!id || mestre) return;
    // Sem o `jaVisto` cada reabertura de um documento já lido gravaria de
    // novo a mesma lista no localStorage, sem mudar nada.
    if (jaVisto(visitaRef.current, id)) return;
    guardar(marcarComoVisto(visitaRef.current, id));
  }, [guardar, mestre]);

  return { novos, verDocumento, duravel: deposito.duravel };
}
