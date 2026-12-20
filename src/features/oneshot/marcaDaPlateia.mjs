/**
 * QUEM VÊ CADA ITEM, DITO DE UM JEITO QUE SE LÊ DE RELANCE
 *
 * A pergunta que o Mestre faz à bolsa no meio da cena não é "que itens
 * existem" — ele sabe, ele os criou. É "quem está com o quê". E a tela
 * antiga respondia isso num <small> de 9px espremido entre a foto e três
 * botões de 30 por 19 pixels.
 *
 * Então a resposta virou uma MARCA: um símbolo e um número, no cartão,
 * grandes o bastante para serem lidos sem foco.
 *
 * A MARCA NÃO PODE DEPENDER DE COR. É a mesma regra que acabou de valer
 * para os temas das mesas, e vale mais ainda aqui: esta tela é usada de
 * madrugada, com o brilho baixo, por seis pessoas em celulares diferentes,
 * e uma delas pode não distinguir vermelho de verde. Um ponto dourado e um
 * ponto cinza são o mesmo ponto em escala de cinza.
 *
 * Por isso cada estado tem SÍMBOLO próprio, e não só tom próprio:
 *
 *   ninguém   ○   círculo vazio
 *   alguns    ◑   meio cheio, com o número de pessoas ao lado
 *   a mesa    ●   cheio
 *
 * O número ao lado de "alguns" existe porque "alguns" com a plateia vazia
 * já enganou uma vez: parecia liberado e não estava. Um "0" ali é a
 * diferença entre achar que entregou e ter entregado.
 */

/*
  O SÍMBOLO NÃO É MAIS UM CARACTERE.

  Era ○ ◑ ●. Na tela renderizada o ◑ virou um triangulozinho: as fontes do
  projeto ('IM Fell English SC', Cinzel) não têm esses caracteres, então
  cada uma cai numa fonte de recurso diferente, e o símbolo que devia dizer
  "só algumas pessoas" dizia qualquer coisa. Hoje o círculo é desenhado em
  CSS — cheio, meio cheio, vazio — e sai igual em toda máquina.

  Cada estado tem DUAS palavras: a curta, que cabe num cartão de 100px, e a
  longa, que a gaveta e o leitor de tela usam. Frase inteira no cartão é
  texto demais: cartão é relance.
*/
export const MARCAS = Object.freeze({
  ninguem: Object.freeze({ curto: 'ninguém', rotulo: 'ninguém vê' }),
  alguns: Object.freeze({ curto: 'alguns', rotulo: 'só quem você apontar' }),
  mesa: Object.freeze({ curto: 'a mesa', rotulo: 'a mesa inteira vê' }),
});

/**
 * A marca de um item.
 *
 * `quantos` só aparece em "alguns": na mesa inteira o número não diz nada
 * (é todo mundo) e em "ninguém" seria sempre zero.
 */
export function marcaDoItem(alcance, quantos = 0) {
  const id = MARCAS[String(alcance)] ? String(alcance) : 'ninguem';
  const marca = MARCAS[id];
  const n = Number(quantos) || 0;
  return {
    id,
    /* No cartão: curto. "2 pessoas" em vez de só "2" porque o número
       sozinho, ao lado de um círculo, parece parte do desenho. */
    texto: id === 'alguns' ? `${n} ${n === 1 ? 'pessoa' : 'pessoas'}` : marca.curto,
    /* Na gaveta: a frase inteira. */
    frase: id === 'alguns'
      ? `${n} ${n === 1 ? 'pessoa apontada' : 'pessoas apontadas'}`
      : marca.rotulo,
    /* Para leitor de tela, sempre a frase inteira: ninguém navega por
       símbolo. */
    paraOuvir: id === 'alguns'
      ? `${n} ${n === 1 ? 'pessoa vê' : 'pessoas veem'}`
      : marca.rotulo,
    /* O caso que engana: "alguns" sem ninguém apontado parece entregue e
       não está. A tela destaca isso, em vez de deixar passar. */
    enganoso: id === 'alguns' && n === 0,
  };
}

/** Está na mão de alguém? Usado para ordenar e para o resumo do topo. */
export const estaEntregue = (alcance, quantos = 0) =>
  String(alcance) === 'mesa' || (String(alcance) === 'alguns' && Number(quantos) > 0);

/**
 * O resumo do topo: quanto da bolsa já saiu da mão do Mestre.
 *
 * Uma linha só, e ela responde "já entreguei tudo?" sem o Mestre precisar
 * conferir item por item no meio de uma cena.
 */
export function resumoDaBolsa(itens = []) {
  const total = itens.length;
  const entregues = itens.filter(i => estaEntregue(i.alcance, i.quantos)).length;
  if (!total) return '';
  if (!entregues) return `${total} ${total === 1 ? 'item' : 'itens'}, nada entregue`;
  if (entregues === total) return `${total} ${total === 1 ? 'item' : 'itens'}, tudo entregue`;
  return `${entregues} de ${total} entregues`;
}
