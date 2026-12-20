import { useCallback, useEffect, useState } from 'react';
import { doc, onSnapshot, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../../core/firebase';
import { listarMembros } from '../../core/auth';
import {
  COLECAO_GOVERNANCA, GOVERNANCA_ABERTA, doBanco, paraOBanco,
  degrauDe, governancaDoDegrau, podeGirarAChave, oQueMudaAoGirar,
  membroNovo, ficariaSemMestre, PAPEIS,
} from './governanca.mjs';

/**
 * A chave das contas desta mesa.
 *
 * ACOMPANHA EM VEZ DE LER UMA VEZ, pelo mesmo motivo que `useMembro` passou
 * a acompanhar: quem gira a chave numa aba precisa ver a outra aba mudar.
 * Ler uma vez deixaria a segunda tela mostrando um degrau que não existe
 * mais, e a pessoa decidindo por cima de informação velha.
 *
 * ERRO DE LEITURA É "ABERTA", NÃO "FECHADA", e isto é deliberado: a chave é
 * legível por todos nas regras, então uma falha aqui é rede, não permissão.
 * Tratar falha de rede como mesa fechada significaria a mesa sumindo da tela
 * do Gabriel num soluço de Wi-Fi. A tela mostraria menos do que ele tem
 * direito, e ele não saberia por quê. O servidor continua decidindo o
 * acesso de verdade — aqui é só o que a tela oferece.
 */
export function useGovernanca(mesaId = 'dinastia-e') {
  const [governanca, setGovernanca] = useState(GOVERNANCA_ABERTA);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    if (!mesaId) { setCarregando(false); return undefined; }
    let vivo = true;
    const parar = onSnapshot(
      doc(db, COLECAO_GOVERNANCA, mesaId),
      snap => {
        if (!vivo) return;
        setGovernanca(snap.exists() ? doBanco(snap.data()) : { ...GOVERNANCA_ABERTA });
        setCarregando(false);
      },
      () => {
        if (!vivo) return;
        setGovernanca({ ...GOVERNANCA_ABERTA });
        setCarregando(false);
      },
    );
    return () => { vivo = false; parar(); };
  }, [mesaId]);

  return { governanca, degrau: degrauDe(governanca), carregando };
}

/**
 * Girar a chave.
 *
 * Confere antes de escrever — não porque a conferência da tela valha
 * alguma coisa (as regras cobram o mesmo, e é lá que vale), mas porque uma
 * recusa explicada é melhor que um `permission-denied` cru. Quem leva
 * "permissão negada" ao tentar proteger a própria mesa não descobre que o
 * que faltava era se cadastrar primeiro.
 */
export async function girarAChave(mesaId, degrauNovo, { governancaAtual, registro } = {}) {
  const permissao = podeGirarAChave(governancaAtual, registro);
  if (!permissao.pode) return { ok: false, motivo: permissao.motivo };

  const alvo = governancaDoDegrau(degrauNovo);
  try {
    if (!alvo.contas) {
      /* Desligar APAGA o documento em vez de gravar `contas: false`.
         Assim o estado "aberta" tem uma forma só — ausente — e não duas
         que podem divergir. As regras já tratam ausente como aberta, e um
         estado com duas representações é como uma delas fica para trás. */
      await deleteDoc(doc(db, COLECAO_GOVERNANCA, mesaId));
    } else {
      await setDoc(doc(db, COLECAO_GOVERNANCA, mesaId), paraOBanco(alvo));
    }
    return { ok: true, avisos: oQueMudaAoGirar(governancaAtual, alvo) };
  } catch (erro) {
    return { ok: false, motivo: erro?.code === 'permission-denied'
      ? 'O servidor recusou: só o Mestre cadastrado desta mesa muda isto.'
      : 'Não deu para gravar agora. A mesa continua como estava.' };
  }
}

/**
 * Quem está cadastrado nesta mesa, e como mexer nisso.
 *
 * Busca a própria lista em vez de recebê-la pronta: a tela da chave é a
 * única que precisa dela, e passá-la por propriedade significaria quem a
 * monta ter de saber o que ela faz. Para quem não é Mestre a lista volta
 * vazia pelas regras, e isso já é a resposta certa.
 */
export function useMembrosDaMesa(mesaId = 'dinastia-e') {
  const [membros, setMembros] = useState([]);
  const [carregando, setCarregando] = useState(true);

  const recarregar = useCallback(async () => {
    if (!mesaId) { setMembros([]); setCarregando(false); return; }
    setCarregando(true);
    try { setMembros(await listarMembros(mesaId)); }
    catch { setMembros([]); }
    finally { setCarregando(false); }
  }, [mesaId]);

  useEffect(() => { recarregar(); }, [recarregar]);

  const cadastrar = useCallback(async (dados) => {
    const registro = membroNovo(dados);
    if (!registro) return { ok: false, motivo: 'Falta a conta de quem vai entrar.' };
    try {
      await setDoc(doc(db, 'campaigns', mesaId, 'membros', registro.uid), registro, { merge: true });
      await recarregar();
      return { ok: true };
    } catch (erro) {
      return { ok: false, motivo: erro?.code === 'permission-denied'
        ? 'O servidor recusou: só o Mestre cadastra gente nesta mesa.'
        : 'Não deu para cadastrar agora.' };
    }
  }, [mesaId, recarregar]);

  const remover = useCallback(async (membro) => {
    /*
      A MESA NÃO FICA SEM MESTRE.

      Mesma família de erro da chave: uma mesa sem Mestre é uma mesa que
      ninguém reabre — e, com a chave ligada, ninguém reabre MESMO, porque
      a tela que reabriria exige ser Mestre. Conferido aqui porque as
      regras do Firestore não sabem contar quantos Mestres restam; elas só
      sabem se QUEM ESCREVE é um. É limite de lá, dito em voz alta em vez
      de fingido como garantia.
    */
    if (ficariaSemMestre(membros, membro?.uid)) {
      return { ok: false, motivo: 'Esta é a única pessoa com papel de Mestre. '
        + 'Cadastre outra antes de remover esta, senão a mesa fica sem quem a reabra.' };
    }
    try {
      await deleteDoc(doc(db, 'campaigns', mesaId, 'membros', String(membro.uid)));
      await recarregar();
      return { ok: true };
    } catch (erro) {
      return { ok: false, motivo: erro?.code === 'permission-denied'
        ? 'O servidor recusou: só o Mestre mexe no cadastro desta mesa.'
        : 'Não deu para remover agora.' };
    }
  }, [mesaId, membros, recarregar]);

  const temMestre = membros.some(m => String(m?.papel) === PAPEIS.MESTRE);

  return { membros, carregando, temMestre, cadastrar, remover, recarregar };
}
