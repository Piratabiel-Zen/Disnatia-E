import { alcanceDa, plateiaDa } from './aparicoes.mjs';

/**
 * ANTES DE REVELAR, DIGA A QUEM
 *
 * O pedido é específico: "mostre quem vai receber uma revelação privada
 * antes de confirmar". E a razão é a que mais dói numa mesa de terror:
 * revelar para a pessoa errada não dá para desfazer. Ela já viu. Não
 * existe "cancelar" depois de alguém ler o nome do assassino.
 *
 * Por que isto não é um `confirm()` genérico: a pergunta útil não é "tem
 * certeza?" — quem clicou já tem certeza do que quis clicar. A pergunta
 * útil é "para o Haru e o Lee, e mais ninguém: confirma?". O conteúdo da
 * frase é o aviso inteiro; a pergunta em si não avisa nada.
 *
 * Os controles de revelar que a mesa já tem — a bolsa de itens, a aba
 * Aparições, o bilhete secreto — continuam sendo os controles. Isto não é
 * um quarto lugar que também revela; é a confirmação que faltava nos
 * três, escrita uma vez.
 */

/** Quem recebe, em nomes, já ordenado para a frase ficar estável. */
export function plateiaEmNomes(aparicao, nomePorChave = {}) {
  return plateiaDa(aparicao)
    .map(chave => nomePorChave[String(chave)] || 'alguém sem nome')
    .sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

/** Uma lista em português, com "e" antes do último. */
export function listaEmPortugues(nomes = []) {
  const limpos = nomes.map(n => String(n || '').trim()).filter(Boolean);
  if (!limpos.length) return '';
  if (limpos.length === 1) return limpos[0];
  return `${limpos.slice(0, -1).join(', ')} e ${limpos[limpos.length - 1]}`;
}

/**
 * A pergunta que o mestre lê antes de confirmar.
 *
 * Devolve `null` quando não há o que confirmar — e isto é metade do
 * desenho. Guardar uma revelação (pôr em "ninguém") não precisa de
 * confirmação: é o movimento seguro, e pedir confirmação para o movimento
 * seguro ensina o mestre a clicar em "sim" sem ler. Aí, quando vier a
 * pergunta que importa, ele clica em "sim" sem ler.
 */
export function perguntaDaRevelacao(aparicao, { nomePorChave = {}, oQue = 'isto' } = {}) {
  if (!aparicao) return null;
  const alcance = alcanceDa(aparicao);
  const nome = String(aparicao.titulo || '').trim() || oQue;

  if (alcance === 'ninguem') return null;

  if (alcance === 'mesa') {
    return {
      alcance,
      pergunta: `Mostrar ${nome} para a mesa inteira?`,
      aviso: 'Todo mundo vê, e isso não dá para desfazer.',
      quem: ['a mesa inteira'],
    };
  }

  const nomes = plateiaEmNomes(aparicao, nomePorChave);
  if (!nomes.length) return null;

  return {
    alcance,
    /* Os nomes vêm ANTES do fim da frase, porque é o que precisa ser lido.
       "Mostrar a carta para o Haru?" se lê inteiro; "Confirmar revelação
       da carta para os destinatários selecionados?" não se lê — se pula. */
    pergunta: `Mostrar ${nome} para ${listaEmPortugues(nomes)}?`,
    aviso: nomes.length === 1
      ? 'Só essa pessoa vê.'
      : `Só essas ${nomes.length} pessoas veem.`,
    quem: nomes,
  };
}

/**
 * Esta mudança abre mais do que estava aberto?
 *
 * Só o que ABRE precisa de confirmação. Fechar, tirar alguém da lista ou
 * guardar de volta são movimentos de recolher, e recolher é sempre
 * seguro. Confirmar os dois igualmente treinaria o mestre a não ler.
 */
export function estaAbrindo(antes, depois) {
  const peso = a => ({ ninguem: 0, alguns: 1, mesa: 2 }[alcanceDa(a)] ?? 0);
  const pa = peso(antes);
  const pd = peso(depois);
  if (pd > pa) return true;
  if (pd < pa) return false;
  /* Mesmo alcance: abriu se entrou alguém novo na plateia. */
  const antesTinha = new Set(plateiaDa(antes).map(String));
  return plateiaDa(depois).some(quem => !antesTinha.has(String(quem)));
}

/**
 * Quem ENTRA com esta mudança — não a plateia inteira.
 *
 * Quando o mestre acrescenta o Lee a uma revelação que o Haru já via, a
 * pergunta tem de falar do Lee. Dizer "para o Haru e o Lee" faria parecer
 * que o Haru está recebendo agora, e numa mesa ao vivo isso é o mestre
 * narrando a cena errada.
 */
export function quemEntra(antes, depois) {
  const antesTinha = new Set(plateiaDa(antes).map(String));
  return plateiaDa(depois).map(String).filter(quem => !antesTinha.has(quem));
}
