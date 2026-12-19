/**
 * CONFIRMAR ANTES DE APAGAR — o miolo, sem tela
 *
 * O pedido, duas vezes: "confirmações antes de qualquer exclusão" e
 * "exclusões destrutivas devem confirmar o que será apagado e só executar
 * após a confirmação".
 *
 * Duas decisões que valem explicar:
 *
 * A PERGUNTA DIZ O NOME DA COISA. "Tem certeza?" não é uma pergunta — é
 * um pedágio. Quem clicou em apagar já sabe que clicou em apagar; o que
 * ele não sabe, quando errou o alvo, é O QUE vai sumir. O nome na
 * pergunta é a única parte que de fato evita o acidente.
 *
 * ESCAPE CANCELA, E NADA CONFIRMA. Nem Enter, nem espaço. Uma tecla que
 * confirma uma exclusão é uma exclusão esperando um dedo distraído, e o
 * foco nascendo em "Não, cancelar" faz do Enter a tecla segura — que é
 * como tem de ser quando o atalho rápido leva ao resultado irreversível.
 */

export const SIM = 'Sim, excluir';
export const NAO = 'Não, cancelar';

/** O nome, arrumado para caber numa frase. Espaço demais vira um só, e
    nome comprido é cortado — uma pergunta de três linhas não é lida. */
export function nomeNaPergunta(nome) {
  const limpo = String(nome ?? '').replace(/\s+/g, ' ').trim();
  if (!limpo) return '';
  return limpo.length > 60 ? `${limpo.slice(0, 57)}…` : limpo;
}

/** A pergunta. Sem nome, cai numa versão genérica — pior, e ainda assim
    melhor que inventar um nome. */
export function perguntaDeExclusao(nome, generico = 'este item') {
  const alvo = nomeNaPergunta(nome);
  return `Tem certeza que quer excluir ${alvo || generico}?`;
}

/**
 * O que uma tecla faz. Só o Escape decide alguma coisa, e o que ele
 * decide é cancelar.
 */
export function decisaoDaTecla(tecla) {
  if (tecla === 'Escape' || tecla === 'Esc') return 'cancelar';
  return null;
}

/**
 * Quando a exclusão apaga mais do que o nome sugere, a pergunta precisa
 * dizer. Apagar uma cena apaga os segredos e o registro de quem pegou o
 * quê; quem lê "excluir A porta do porão" não imagina que o amuleto do
 * primo sai junto.
 */
export function oQueMaisVaiSumir(extras = []) {
  const lista = extras.map(x => String(x || '').trim()).filter(Boolean);
  if (!lista.length) return '';
  if (lista.length === 1) return `Isto também apaga ${lista[0]}.`;
  const ultimo = lista[lista.length - 1];
  return `Isto também apaga ${lista.slice(0, -1).join(', ')} e ${ultimo}.`;
}
