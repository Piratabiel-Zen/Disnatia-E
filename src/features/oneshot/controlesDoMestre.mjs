/**
 * OS CONTROLES DO MESTRE, AGRUPADOS POR TAREFA
 *
 * O pedido: "organize controles por contexto (ações mais usadas na sessão,
 * raras em menu secundário)". E, logo antes: "se já existir um controle
 * equivalente, integre em vez de duplicar".
 *
 * As duas frases juntas decidem o que este arquivo é e o que ele NÃO é.
 *
 * O QUE ELE NÃO É: uma reconstrução. A mesa de som, o vigia do
 * esconderijo, o começo da caçada, o bilhete secreto e a bolsa de itens já
 * existem, já funcionam e já estão em produção. Nenhum deles é reescrito
 * aqui, e nenhum muda de lugar na tela — cada um tem o seu canto e a sua
 * altura, e mover quatro arquivos de CSS para encaixá-los numa barra seria
 * trocar um problema de organização por um de sobreposição.
 *
 * O QUE ELE É: a lista de quais controles pertencem a qual tarefa, e a
 * regra de que só uma tarefa fica aberta por vez. Hoje são seis painéis
 * flutuando sobre o mapa ao mesmo tempo; a barra os faz revezar.
 *
 * POR QUE TRÊS GRUPOS, E NÃO CINCO: os três são os que o pedido nomeia
 * para a cena — Pressão, Revelar, Ambiente. Reaproveitar os mesmos nomes
 * na mesa evita que o mestre aprenda dois vocabulários para a mesma
 * coisa: o que ele chama de "revelar" na cena é o que ele chama de
 * "revelar" no mapa.
 *
 * O QUE FICA DE FORA DA BARRA, DE PROPÓSITO: o painel que pergunta a qual
 * ficha um token pertence. Ele não é item de menu — é resposta a um gesto,
 * aparece quando o mestre seleciona um token sem ficha atrás. Pô-lo atrás
 * de "Mais ações" faria selecionar um token não produzir resposta
 * nenhuma, que é a pior troca possível: organização ganhando de reação.
 */

export const GRUPOS = Object.freeze({
  PRESSAO: 'pressao',
  REVELAR: 'revelar',
  AMBIENTE: 'ambiente',
  MAIS: 'mais',
});

/**
 * Cada controle, com o seu grupo e a sua frequência.
 *
 * `frequencia` decide quem fica na frente e quem vai para "Mais ações":
 * `sessao` é o que ele aperta durante a mesa, `raro` é o que ele aperta
 * uma vez por noite ou menos. A diferença não é de importância — marcar
 * esconderijos é importante — é de quantas vezes a mão vai lá.
 */
export const CONTROLES = Object.freeze([
  Object.freeze({
    id: 'cacada',
    nome: 'Caçada',
    grupo: GRUPOS.PRESSAO,
    frequencia: 'sessao',
    resumo: 'Começar e encerrar a caçada da noite.',
  }),
  Object.freeze({
    id: 'vigia',
    nome: 'Quem se escondeu',
    grupo: GRUPOS.PRESSAO,
    frequencia: 'sessao',
    resumo: 'Decidir se quem entrou no armário foi pego.',
  }),

  Object.freeze({
    id: 'itens',
    nome: 'Itens',
    grupo: GRUPOS.REVELAR,
    frequencia: 'sessao',
    resumo: 'Mostrar um item à mesa ou a alguém.',
  }),
  Object.freeze({
    id: 'bilhete',
    nome: 'Bilhete secreto',
    grupo: GRUPOS.REVELAR,
    frequencia: 'sessao',
    resumo: 'Mandar um recado para uma pessoa só.',
  }),
  Object.freeze({
    id: 'som',
    nome: 'Som da casa',
    grupo: GRUPOS.AMBIENTE,
    frequencia: 'sessao',
    resumo: 'Trocar o ambiente, tocar um som, sussurrar.',
  }),
  Object.freeze({
    id: 'marcar-esconderijos',
    nome: 'Marcar esconderijos',
    grupo: GRUPOS.MAIS,
    frequencia: 'raro',
    resumo: 'Pôr as estrelas no mapa. Uma vez por mapa, antes de a mesa começar.',
  }),
]);

export const NOME_DO_GRUPO = Object.freeze({
  [GRUPOS.PRESSAO]: 'Pressão',
  [GRUPOS.REVELAR]: 'Revelar',
  [GRUPOS.AMBIENTE]: 'Ambiente',
  [GRUPOS.MAIS]: 'Mais ações',
});

/** Os controles de um grupo, os da sessão antes dos raros. */
export function controlesDoGrupo(grupo) {
  return CONTROLES
    .filter(c => c.grupo === grupo)
    .sort((a, b) => (a.frequencia === b.frequencia ? 0 : a.frequencia === 'sessao' ? -1 : 1));
}

/** Os grupos que aparecem na barra, na ordem. "Mais ações" por último. */
export function gruposDaBarra() {
  return [GRUPOS.PRESSAO, GRUPOS.REVELAR, GRUPOS.AMBIENTE, GRUPOS.MAIS]
    .filter(g => controlesDoGrupo(g).length > 0);
}

/**
 * Abrir um grupo fecha o anterior.
 *
 * É a regra inteira da barra: UM grupo por vez. Hoje são seis painéis
 * sobre o mapa ao mesmo tempo, e o mapa é a coisa que a mesa está
 * olhando. Clicar no grupo aberto fecha — um segundo toque devolve o mapa
 * sem o mestre precisar procurar um X.
 */
export function abrirGrupo(aberto, grupo) {
  if (!grupo) return '';
  if (aberto === grupo) return '';
  return String(grupo);
}

/** Este controle está visível agora? */
export function controleVisivel(id, aberto) {
  const controle = CONTROLES.find(c => c.id === id);
  if (!controle) return false;
  return controle.grupo === aberto;
}
