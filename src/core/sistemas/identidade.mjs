/**
 * OS SISTEMAS COM LUGAR RESERVADO
 *
 * ESTE ARQUIVO JÁ TEVE MUITO MAIS, E QUASE TUDO ERA DUPLICATA.
 *
 * Eu escrevi aqui fundo, tinta, realce, letra, canto e régua por sistema —
 * sem ter notado que o projeto já tinha tudo isso, mais completo, em
 * `src/core/temas.mjs`, aplicado por `App.jsx` a cada mesa. Eram dois
 * sistemas pintando as mesmas telas, e o segundo ia perder: `--accent`
 * aparece em 59 lugares do CSS e é o das paletas, não o meu.
 *
 * `src/core/atmosferaDaMesa.mjs` já tinha escrito a regra, e ela está
 * certa: "Sistema e atmosfera são coisas separadas, e misturá-las foi
 * engano meu." A paleta é da MESA — a Estrela de Absinto tem a praça
 * alagada dela, outra mesa de CAIN pode não ter nada em comum. Duas mesas
 * do mesmo sistema podem e devem poder ter caras diferentes.
 *
 * A ORDEM DAS ABAS TAMBÉM SAIU, pelo mesmo motivo e pior: cada sistema já
 * declara a navegação INTEIRA, agrupada e ordenada, em `navegacao`. A
 * lista que eu tinha escrito aqui não só duplicava aquilo — ela discordava
 * dela. Eu afirmava que o CAIN abre em `documentos`; o CAIN abre em
 * `session`. Duas listas que discordam são piores que uma errada: a que
 * ninguém lê nunca é corrigida.
 *
 * Sobrou o que de fato não existia em lugar nenhum: os sistemas com lugar
 * guardado e licença não verificada.
 *
 * Onde foi parar o resto:
 *   paleta e tipografia  → src/core/temas.mjs, por MESA
 *   ordem das abas       → o campo `navegacao` de cada sistema
 *   escala de cinza      → tests/temas-em-escala-de-cinza.test.mjs, que
 *                          agora mede os temas de verdade em vez de uma
 *                          segunda tabela que ninguém lia
 *   o que o pedido cobra da navegação → tests/navegacao-por-sistema.test.mjs
 */

import { SISTEMAS } from './index.mjs';

/* ═══════════════════════════════════════════════════════════════════
   OS SISTEMAS QUE AINDA NÃO ENTRARAM

   O pedido manda preparar estrutura para Tormenta20, D&D, Ordem
   Paranormal e uma adaptação de Jujutsu Kaisen — e, na mesma frase, não
   publicar conteúdo de terceiros sem verificar as permissões.

   As duas coisas juntas significam exatamente isto: uma lista de ids
   reservados, com a licença de cada um marcada como NÃO VERIFICADA, e
   nenhuma regra, ficha, logotipo, personagem ou texto. Acrescentar o
   sistema depois é escrever o arquivo dele e a ordem de abas aqui em
   cima — a estrutura já aceita, e é isso que "preparar estrutura" quer
   dizer sem virar publicação.

   O que já está cadastrado e vale registrar por escrito, porque foi
   auditado: `dinastia-e` é autoral; `oneshot` é autoral; `cain` NÃO é —
   é obra de Tom Bloom, vendida pela CHASM. O que existe no site são nomes
   de coisas, resumos mecânicos escritos com as nossas palavras e sigilos
   desenhados por nós; o texto do livro fica no PDF do Mestre. Isso serve
   para mesa de amigos. Se o site um dia cobrar, o resumo mecânico das
   blasfêmias é a peça a rever primeiro.
   ═══════════════════════════════════════════════════════════════════ */

export const RESERVADOS = Object.freeze([
  Object.freeze({ id: 'tormenta20', nome: 'Tormenta20', licenca: 'nao-verificada' }),
  Object.freeze({ id: 'dnd', nome: 'D&D', licenca: 'nao-verificada', nota: 'edição a confirmar' }),
  Object.freeze({ id: 'ordem-paranormal', nome: 'Ordem Paranormal RPG', licenca: 'nao-verificada' }),
  Object.freeze({ id: 'jjk', nome: 'Adaptação de Jujutsu Kaisen', licenca: 'nao-verificada' }),
]);

/** Pode cadastrar este sistema? Enquanto a licença não for verificada, não
    — e a resposta diz por quê, para a tela não inventar o motivo. */
export function podeCadastrar(sistemaId) {
  if (SISTEMAS[sistemaId]) return { pode: true };
  const reservado = RESERVADOS.find(r => r.id === sistemaId);
  if (reservado) {
    return {
      pode: false,
      motivo: `${reservado.nome} tem lugar reservado, mas a licença para este uso ainda não foi verificada. `
        + 'Até lá o site não publica regras, fichas, logotipos, personagens nem textos dele.',
    };
  }
  return { pode: false, motivo: 'Sistema desconhecido.' };
}
