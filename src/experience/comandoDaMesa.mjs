/* O COMANDO DE MESTRE ATRAVESSA UM F5
 *
 * `access` e `campaign` sempre foram restaurados do localStorage; `masterMode`
 * não. O resultado era caro no pior momento: um F5 sem querer, o notebook
 * dormindo, uma aba restaurada pelo navegador — e o Mestre caía na porta de
 * entrada para digitar a senha de novo no meio da narração, com a mesa
 * esperando. Pior: a porta, ao ver `access.role === 'master'` sem
 * `masterMode`, chamava `onLogout` e apagava o acesso guardado.
 *
 * O papel já estava guardado (`{role:'master', ts}` em
 * `dinastia_access_v1<sufixo da mesa>`, uma chave por mesa). O que faltava era
 * ligar a chave ao estado da tela. É só isso que este módulo decide.
 *
 * MAS ISTO É CREDENCIAL DE PODER, E NÃO VALE PARA SEMPRE.
 *
 * Duas coisas o derrubam:
 *
 *   1. O PRAZO. Doze horas desde que a senha foi digitada. Uma sessão inteira
 *      cabe nisso com folga, inclusive uma que vara a madrugada, e o aparelho
 *      esquecido na casa de alguém não amanhece Mestre. Prazo absoluto, não
 *      por inatividade: renovar a cada visita faria o comando nunca expirar em
 *      quem abre o site todo dia, que é justamente o caso do Gabriel.
 *
 *   2. A TROCA DA SENHA DE MESTRE. `CampaignPasswordButton` grava
 *      `masterPinUpdatedAt` no registro da mesa junto com o resumo novo. Um
 *      comando concedido ANTES dessa troca vale pela senha velha e cai.
 *      Repare que aqui não entra nenhum resumo de senha: o carimbo de tempo
 *      já conta o que precisa ser contado, então nada parecido com uma senha
 *      é copiado para o localStorage.
 *
 * Isto é conferido na HORA DE RESTAURAR, não a cada mudança remota. Quem
 * troca a senha de Mestre é, quase sempre, o próprio Mestre na própria tela —
 * expulsá-lo da sessão por ter trocado a própria senha seria trocar um defeito
 * por outro. Da próxima vez que o aparelho abrir, a senha nova é pedida.
 *
 * O que isto NÃO é: não é autorização. Quem decide o que o Mestre pode
 * escrever são as regras do Firestore, pelo papel gravado em
 * `campaigns/{id}/membros/{uid}`. Isto só evita pedir a senha de novo a quem
 * acabou de digitá-la.
 */

export const VALIDADE_DO_COMANDO_MS = 12 * 60 * 60 * 1000;

// Relógio de aparelho erra. Um comando datado alguns minutos no futuro ainda
// é deste aparelho; datado em outro dia, não se sabe de onde vem.
const TOLERANCIA_DE_RELOGIO_MS = 5 * 60 * 1000;

const numero = valor => {
  const n = Number(valor);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/**
 * O modo Mestre guardado neste aparelho ainda vale para esta mesa?
 *
 * @param access   o que `loadStoredAccess()` devolveu
 * @param campaign o registro da mesa (para `masterPinUpdatedAt`)
 */
export function comandoDeMestreAindaVale(access, campaign, agora = Date.now()) {
  if (access?.role !== 'master') return false;
  const concedidoEm = numero(access.ts);
  if (!concedidoEm) return false;
  if (concedidoEm > agora + TOLERANCIA_DE_RELOGIO_MS) return false;
  if (agora - concedidoEm > VALIDADE_DO_COMANDO_MS) return false;
  if (senhaDeMestreMudouDepois(access, campaign)) return false;
  return true;
}

/**
 * A senha de Mestre da mesa mudou depois que este comando foi dado?
 *
 * Serve para o caso que o parágrafo acima deixa em aberto: a senha trocada em
 * OUTRO aparelho. O registro da mesa guardado aqui pode ser o de antes da
 * troca, e aí a conferência da restauração não teria como saber. Quando a
 * mesa chega pelo snapshot com o carimbo novo, o que este aparelho tem
 * guardado deixa de valer — sem derrubar quem está com o comando na mão
 * agora, que é quase sempre o próprio Mestre que acabou de trocar a senha.
 */
export function senhaDeMestreMudouDepois(access, campaign) {
  if (access?.role !== 'master') return false;
  return numero(campaign?.masterPinUpdatedAt) > numero(access.ts);
}

/** Por que o comando caiu — para dizer à pessoa em vez de só mandá-la à porta. */
export function motivoDaQuedaDoComando(access, campaign, agora = Date.now()) {
  if (access?.role !== 'master') return '';
  if (comandoDeMestreAindaVale(access, campaign, agora)) return '';
  if (senhaDeMestreMudouDepois(access, campaign)) {
    return 'A senha de Mestre desta mesa mudou. Digite a nova para retomar o comando.';
  }
  return 'O comando de Mestre expirou neste aparelho. Digite a senha de novo.';
}
