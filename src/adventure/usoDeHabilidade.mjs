/* O QUE ACONTECE QUANDO ALGUÉM USA UMA HABILIDADE
 *
 * A RECARGA POR RODADAS NÃO EXISTE MAIS, E A FICHA PRECISAVA SABER DISSO.
 *
 * Usar uma habilidade gravava `cooldowns[id] = N` na ficha, e a ficha a
 * trancava até alguém contar N rodadas. Quem contava era o console de combate,
 * que foi RETIRADO (ver o comentário em AuthenticatedSession.jsx). Hoje
 * `config/combat.active` só é ligado dentro de `nextTurn`, e os dois botões
 * que chamariam `nextTurn` ficam desabilitados enquanto o combate não estiver
 * ativo: não há caminho na interface para iniciar combate. A rodada que a
 * ficha esperava nunca chegava. A habilidade ficava trancada para sempre, e o
 * único jeito de destravar era clicar −1 à mão, uma vez por rodada prometida.
 *
 * POR QUE A TRAVA SAIU EM VEZ DE PASSAR A CONTAR EM TEMPO REAL.
 *
 * Contar em tempo real exigiria inventar quanto dura uma rodada, e a recarga
 * escrita nas habilidades desta mesa não é conversível em segundos:
 * "4 rodadas", "1 vez por combate", "A cada 2 ataques recebidos", "1 vez por
 * dia". Nenhum relógio mede as três últimas, e a primeira só viraria minutos
 * por uma regra que ninguém combinou. Trocar uma promessa que não se cumpre
 * por outra inventada no código é pior: a segunda destrava sozinha na hora
 * errada, no meio de uma cena, e aí o erro fica difícil de ver.
 *
 * O texto da recarga CONTINUA na ficha, ao lado do custo, porque ele sempre
 * foi a REGRA e não um cronômetro — e esta mesa resolve rodada na conversa,
 * do mesmo jeito que resolve iniciativa e turno desde que o console saiu.
 *
 * O que sobra automático é o que o site de fato sabe fazer: descontar o Vigor
 * Cósmico e anunciar o uso para a mesa.
 */

/** Custo em Vigor Cósmico, nos dois nomes que as fichas usam. */
export function custoDaHabilidade(habilidade) {
  const bruto = Number(habilidade?.cost ?? habilidade?.custo ?? 0);
  return Number.isFinite(bruto) && bruto > 0 ? bruto : 0;
}

/**
 * Dá para usar?
 *
 * Só o Vigor decide. Não existe rodada para esperar, e uma recarga que
 * sobrou gravada na ficha do motor antigo NÃO tranca mais nada — é por isso
 * que `cooldowns` nem é consultado aqui.
 */
export function temVigorPara(ficha, habilidade) {
  const custo = custoDaHabilidade(habilidade);
  if (!custo) return true;
  return (Number(ficha?.vigos) || 0) >= custo;
}

/**
 * A ficha depois do uso: só o Vigor muda.
 *
 * `cooldowns` volta exatamente como estava. O que já está gravado não é
 * apagado — nada sai do banco — mas também não volta a crescer, e ninguém
 * mais o lê para trancar a habilidade.
 */
export function fichaDepoisDoUso(ficha, habilidade) {
  const base = ficha || {};
  if (!temVigorPara(base, habilidade)) return base;
  const custo = custoDaHabilidade(habilidade);
  return { ...base, vigos: Math.max(0, (Number(base.vigos) || 0) - custo) };
}
