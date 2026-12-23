/**
 * QUEM É O ALVO DO GOLPE
 *
 * O Gabriel foi direto: "o usuário deve selecionar o alvo que quer
 * acertar". Hoje o `AbilityFeedbackBridge` grava `targetId:''` fixo, então
 * o evento da habilidade sai sem saber em quem bateu — e sem alvo não há
 * direção, e sem direção não há golpe, só uma luz no meio da tela.
 *
 * POR QUE UM MÓDULO E NÃO UMA PROPRIEDADE: quem sabe a seleção é o
 * `BattleMapPage`; quem publica o evento é o `AbilityFeedbackBridge`, que
 * é montado em outro lugar da árvore e escuta um evento de janela. Passar
 * a seleção de um ao outro por propriedade significaria atravessar meia
 * dúzia de componentes que não têm nada a ver com isso.
 *
 * ISTO NÃO É SINCRONIZAÇÃO, e a diferença importa: é memória de UMA aba,
 * do que ESTA pessoa está olhando agora. Nada aqui vai para o banco nem
 * atravessa a rede. A sincronização de verdade continua sendo a que já
 * existe — `combat_action_events` e `public_dice_events` — e o pedido diz
 * para não inventar outra.
 */

let alvo = null;

/**
 * Guarda o alvo escolhido.
 *
 * Só o necessário para a apresentação: quem é, como se chama, e onde está
 * no mapa. Guardar o token inteiro seria segurar uma referência que o
 * mapa vai trocar embaixo de nós no próximo arrasto.
 */
export function lembrarAlvo(token) {
  if (!token?.id) { alvo = null; return; }
  alvo = Object.freeze({
    id: String(token.id),
    nome: String(token.nome || token.name || ''),
    tipo: String(token.tipo || token.type || 'token'),
    /* Percentuais do mapa, que é como os tokens são posicionados aqui.
       Guardados por valor: o mapa pode mover o token antes de a
       apresentação rodar, e o golpe deve sair de onde ele estava quando
       a habilidade foi usada. */
    x: Number(token.x),
    y: Number(token.y),
  });
}

export function esquecerAlvo() { alvo = null; }

/** O alvo de agora, ou `null`. Devolve o objeto congelado, não uma cópia. */
export function alvoDeAgora() { return alvo; }

/**
 * O alvo pronto para ir no evento da habilidade.
 *
 * Devolve os mesmos campos que o evento já tem hoje — `targetId`,
 * `targetName`, `targetType` — para o formato do documento não mudar.
 * Quem lê eventos antigos continua lendo; eles simplesmente vêm vazios,
 * como vieram desde sempre.
 */
export function alvoParaOEvento() {
  if (!alvo) return { targetId: '', targetName: '', targetType: 'none' };
  return {
    targetId: alvo.id,
    targetName: alvo.nome,
    targetType: alvo.tipo,
    /* A posição vai junto porque quem apresenta pode não ter o mapa à
       mão — e porque o token pode ter andado entre o golpe e a cena. */
    targetX: Number.isFinite(alvo.x) ? alvo.x : null,
    targetY: Number.isFinite(alvo.y) ? alvo.y : null,
  };
}
