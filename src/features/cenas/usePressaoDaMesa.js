import { useCallback, useEffect, useState } from 'react';
import { setDoc } from 'firebase/firestore';
import { onSnapshot } from '../../adventure/sharedSnapshot';
import { docIn } from '../../core/campaign';
import { perseguicaoNova } from './perseguicao.mjs';

/**
 * A PRESSÃO, NA MESA INTEIRA
 *
 * A camada de perseguição não serve para nada se só existe na tela do
 * mestre: a fase, a pausa e as rotas são o que a mesa vive. Então ela mora
 * num documento, como a caçada e o som já moram — mesmo caminho, mesmo
 * `onSnapshot`, nenhuma invenção.
 *
 * DUAS COISAS QUE ESTE DESENHO EVITA DE GRAÇA
 *
 * 1. DESVIO DE RELÓGIO. A caçada precisa medir a diferença de relógio
 *    entre os aparelhos, porque ela tem contagem — e esse foi um defeito
 *    caro neste projeto: timer invisível para uns, começando em 90
 *    segundos para outros. A pressão não tem contagem nenhuma, por
 *    proibição do pedido, e por isso não tem o problema. Nada aqui compara
 *    `Date.now()` de dois aparelhos.
 *
 * 2. ESTADO ÓRFÃO. O documento carrega o `cenaId`. Uma caçada deixada
 *    correndo numa cena não vaza para a próxima: quem abre outra cena lê o
 *    documento, vê que é de outra cena e começa do zero.
 *
 * QUEM ESCREVE É SÓ O MESTRE — e isso é a REGRA DO BANCO, não só a tela.
 * O jogador lê e desenha; a única escrita dele é a escolha de rota, e a
 * regra deixa passar esse campo e mais nenhum.
 *
 * POR QUE COLEÇÃO PRÓPRIA, E NÃO `config` COMO A CAÇADA
 *
 * A primeira versão disto morava em `config/pressao`, ao lado de
 * `config/cacada`. Mas `config` é coleção comum da mesa: a regra geral já
 * deixa QUALQUER membro escrever nela. Uma regra estreita ali do lado não
 * restringiria nada, porque as regras do Firestore se somam — basta um
 * match autorizar. É exatamente o erro que este projeto já pagou com as
 * aparições, e está escrito no `firestore.rules` para não se repetir.
 *
 * Como a isenção (`acessoSeletivo`) funciona por COLEÇÃO e não por
 * documento, não dava para proteger um documento dentro de `config` sem
 * desproteger a caçada, o mapa ativo e o resto. Então a pressão ganhou
 * coleção própria, `cena_pressao`, um documento por cena. De quebra, o id
 * do documento ser a cena resolve sozinho o estado órfão: não existe
 * caçada esquecida vazando para a cena seguinte, porque cada cena lê a
 * sua.
 */

export const COLECAO_PRESSAO = 'cena_pressao';

export function usePressaoDaMesa({ cenaId, mestre, ligada = true }) {
  const [daMesa, setDaMesa] = useState(() => perseguicaoNova(cenaId));

  useEffect(() => {
    if (!ligada || !cenaId) { setDaMesa(perseguicaoNova(cenaId)); return undefined; }
    return onSnapshot(
      docIn(COLECAO_PRESSAO, String(cenaId)),
      snap => {
        const doc = snap.exists() ? snap.data() : null;
        if (!doc) { setDaMesa(perseguicaoNova(cenaId)); return; }
        setDaMesa({ ...perseguicaoNova(cenaId), ...doc });
      },
      /* Sem permissão ou sem documento, a camada fica desligada. Falhar
         para o lado de "não está acontecendo nada" é o único jeito de um
         erro de leitura não virar uma caçada fantasma na tela da mesa. */
      () => setDaMesa(perseguicaoNova(cenaId)),
    );
  }, [ligada, cenaId]);

  /**
   * Publica o novo estado. Recebe uma FUNÇÃO que transforma o estado
   * atual, igual a `setState` — assim quem chama escreve
   * `publicar(avancarFase)` e não precisa ler o documento antes.
   */
  const publicar = useCallback(async (transformar) => {
    if (!mestre || !cenaId) return;
    const proximo = typeof transformar === 'function' ? transformar(daMesa) : transformar;
    if (!proximo || proximo === daMesa) return;
    await setDoc(docIn(COLECAO_PRESSAO, String(cenaId)),
      { ...proximo, cenaId: String(cenaId) })
      .catch(e => console.error('Erro ao publicar a pressão da cena:', e));
  }, [mestre, cenaId, daMesa]);

  /** A escolha de rota é do jogador, e a mesa inteira precisa vê-la. */
  const publicarRota = useCallback(async (transformar) => {
    if (!cenaId) return;
    const proximo = typeof transformar === 'function' ? transformar(daMesa) : transformar;
    if (!proximo || proximo.rotaEscolhida === daMesa.rotaEscolhida) return;
    /* `merge` de propósito: a regra do banco só deixa o jogador mexer em
       `rotaEscolhida`, então mandar o documento inteiro seria mandar
       campos que ele não pode escrever — e a regra recusaria a escrita
       toda, inclusive a parte que é dele. */
    await setDoc(docIn(COLECAO_PRESSAO, String(cenaId)),
      { rotaEscolhida: String(proximo.rotaEscolhida || '') }, { merge: true })
      .catch(e => console.error('Erro ao registrar a rota:', e));
  }, [cenaId, daMesa]);

  return { pressao: daMesa, publicar, publicarRota };
}

export default usePressaoDaMesa;
