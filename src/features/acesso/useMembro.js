import { useEffect, useState } from 'react';
import { aoMudarConta, observarMembro } from '../../core/auth';
import { activeCampaign, isPrimaryCampaign } from '../../core/campaign';
import { aoMudarPrevia, membroEfetivo, previaDeJogador } from './previaDeJogador.mjs';
import { useGovernanca } from './useGovernanca';
import { papelNaDinastia, PAPEIS } from './governanca.mjs';

/**
 * Quem eu sou nesta mesa.
 *
 * Devolve o registro de membro (uid, nome, papel) ou null quando a pessoa não
 * é da mesa. As telas usam isto para saber o que oferecer — mas quem decide
 * de verdade é o servidor, nas regras.
 *
 * ACOMPANHA, NÃO LÊ UMA VEZ. A primeira versão lia o registro no momento em
 * que a conta aparecia e parava ali. Quem entrava na mesa e só depois digitava
 * a senha de Mestre ficava com todas as telas vazias e um aviso de "entre na
 * campanha" — já estava registrado no servidor, mas nada na tela voltava a
 * perguntar. Só recarregando a página a mesa aparecia, e ninguém adivinha isso.
 *
 * A DINASTIA E É O CASO À PARTE, e durante muito tempo o caso errado.
 *
 * Ela existe desde antes do login e não exige conta, então aqui se devolvia
 * `{ papel: 'mestre' }` para TODO visitante dela — não por escolha, mas
 * porque não havia a quem perguntar. Isso é o que fazia os itens aparecerem
 * para a mesa inteira: não era bug da tela de itens, era esta linha. Tela
 * consertada ali escondia; não impedia.
 *
 * Agora existe a quem perguntar, atrás de uma chave: `governanca/dinastia-e`.
 * Com a chave DESLIGADA — o padrão, e o estado de hoje — continua Mestre para
 * todos, byte por byte, porque mudar isso sem a chave é a migração destrutiva
 * que o pedido proíbe. Com a chave ligada, o papel passa a vir do cadastro, e
 * quem não está cadastrado é visitante.
 */
export function useMembro() {
  const campanha = activeCampaign();
  const [membro, setMembro] = useState(null);
  const [previa, setPrevia] = useState(previaDeJogador);
  useEffect(() => aoMudarPrevia(setPrevia), []);
  const [carregando, setCarregando] = useState(true);
  const primaria = isPrimaryCampaign();
  /* O hook roda sempre, mesmo fora da campanha primária: hook dentro de
     `if` é a regra do React que não se quebra. Fora dela o valor é
     ignorado, e a assinatura é de um documento só. */
  const { governanca, carregando: carregandoChave } = useGovernanca(
    primaria ? 'dinastia-e' : null,
  );

  useEffect(() => {
    let vivo = true;
    let pararDeObservar = () => {};
    const idDaMesa = primaria ? 'dinastia-e' : campanha?.id;
    const parar = aoMudarConta(conta => {
      pararDeObservar();
      pararDeObservar = () => {};
      if (!conta) { if (vivo) { setMembro(null); setCarregando(false); } return; }
      pararDeObservar = observarMembro(idDaMesa, conta.uid, registro => {
        if (!vivo) return;
        setMembro(registro);
        setCarregando(false);
      });
    });
    return () => { vivo = false; pararDeObservar(); parar(); };
  }, [campanha?.id, primaria]);

  // `membro` já sai com a prévia aplicada, para nenhuma tela precisar saber
  // que ela existe: quem está em prévia simplesmente É jogador para elas.
  // `membroReal` fica disponível para a barra que oferece sair da prévia.
  /*
    NA DINASTIA E O PAPEL PASSA PELA CHAVE.

    `papelNaDinastia` devolve Mestre com a chave desligada — o de hoje — e
    o papel do cadastro com ela ligada. Enquanto a chave está CARREGANDO a
    resposta é a de hoje, não "visitante": um piscar de tela trancada no
    carregamento de cada página seria pior que o problema, e quem decide o
    acesso de verdade é o servidor.
  */
  if (primaria) {
    const papel = carregandoChave
      ? PAPEIS.MESTRE
      : papelNaDinastia(governanca, membro);
    const naMesa = papel === PAPEIS.VISITANTE
      ? { uid: membro?.uid || 'visitante', nome: membro?.nome || '', papel }
      : { uid: membro?.uid || 'dinastia-e', nome: membro?.nome || '', papel, fichaId: membro?.fichaId || '' };
    return {
      membro: membroEfetivo(naMesa, previa),
      membroReal: naMesa,
      previa,
      carregando: carregandoChave,
      campanha,
      governanca,
    };
  }

  return { membro: membroEfetivo(membro, previa), membroReal: membro, previa, carregando, campanha };
}
