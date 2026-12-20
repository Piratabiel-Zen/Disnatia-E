/**
 * A CONFIRMAÇÃO ANTES DE APAGAR
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SIM, NAO, nomeNaPergunta, perguntaDeExclusao, decisaoDaTecla, oQueMaisVaiSumir,
} from '../src/core/confirmacao.mjs';

test('a pergunta diz o nome da coisa', () => {
  /* "Tem certeza?" não é pergunta, é pedágio: quem clicou em apagar já
     sabe que clicou em apagar. O que ele não sabe, quando errou o alvo, é
     O QUE vai sumir. */
  assert.equal(perguntaDeExclusao('A porta do porão'),
    'Tem certeza que quer excluir A porta do porão?');
});

test('os dois botões são exatamente os pedidos', () => {
  assert.equal(SIM, 'Sim, excluir');
  assert.equal(NAO, 'Não, cancelar');
});

test('nome comprido é cortado e espaço repetido some', () => {
  assert.equal(nomeNaPergunta('  a   porta \n do  porão '), 'a porta do porão');
  const comprido = nomeNaPergunta('x'.repeat(200));
  assert.ok(comprido.length <= 60, `ficou com ${comprido.length}`);
  assert.ok(comprido.endsWith('…'));
});

test('sem nome, a pergunta cai no genérico em vez de inventar', () => {
  assert.equal(perguntaDeExclusao(''), 'Tem certeza que quer excluir este item?');
  assert.equal(perguntaDeExclusao(null, 'esta cena'), 'Tem certeza que quer excluir esta cena?');
  assert.equal(perguntaDeExclusao(undefined), 'Tem certeza que quer excluir este item?');
});

test('só o Escape decide, e o que ele decide é cancelar', () => {
  assert.equal(decisaoDaTecla('Escape'), 'cancelar');
  assert.equal(decisaoDaTecla('Esc'), 'cancelar');
  /* Nenhuma tecla confirma. Uma tecla que confirma uma exclusão é uma
     exclusão esperando um dedo distraído. */
  for (const tecla of ['Enter', ' ', 'y', 'Y', 's', 'S', 'Delete', 'Backspace', 'Tab']) {
    assert.equal(decisaoDaTecla(tecla), null, `${tecla} não pode decidir nada`);
  }
});

test('a pergunta avisa o que mais vai sumir junto', () => {
  assert.equal(oQueMaisVaiSumir([]), '');
  assert.equal(oQueMaisVaiSumir(['os segredos']), 'Isto também apaga os segredos.');
  assert.equal(oQueMaisVaiSumir(['os segredos', 'a arte', 'o registro de quem pegou']),
    'Isto também apaga os segredos, a arte e o registro de quem pegou.');
  assert.equal(oQueMaisVaiSumir(['', '  ', 'a arte']), 'Isto também apaga a arte.');
});

test('o foco nasce no "Não", que é o que faz do Enter a tecla segura', () => {
  const fonte = readFileSync(new URL('../src/core/confirmacao.jsx', import.meta.url), 'utf8');
  assert.match(fonte, /refDoNao\.current\?\.focus\(\)/);
  /* E o "Não" vem antes no DOM, não só na aparência. */
  assert.ok(fonte.indexOf('confirmacao-nao') < fonte.indexOf('confirmacao-sim'));
});

test('sem o componente montado, a exclusão é cancelada e não some em silêncio', () => {
  const fonte = readFileSync(new URL('../src/core/confirmacao.jsx', import.meta.url), 'utf8');
  assert.match(fonte, /console\.error/);
  assert.match(fonte, /Promise\.resolve\(false\)/);
});

test('o Tab não escapa do diálogo para um botão de apagar atrás dele', () => {
  const fonte = readFileSync(new URL('../src/core/confirmacao.jsx', import.meta.url), 'utf8');
  assert.match(fonte, /evento\.key !== 'Tab'/);
});

test('os dois botões têm o mesmo tamanho de alvo', () => {
  /* O que separa o perigoso do seguro é a cor, não a área: um botão de
     apagar maior é um convite. */
  const css = readFileSync(new URL('../src/core/confirmacao.css', import.meta.url), 'utf8');
  const bloco = css.slice(css.indexOf('.confirmacao-botoes button'));
  assert.match(bloco, /min-height: 44px/);
  assert.match(bloco, /min-width: 132px/);
  assert.ok(!/\.confirmacao-sim\s*\{[^}]*min-width/.test(css), 'o "sim" não ganha largura própria');
});

test('nada de blur nem animação de entrada no diálogo', () => {
  const css = readFileSync(new URL('../src/core/confirmacao.css', import.meta.url), 'utf8');
  const semComentario = css.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/backdrop-filter|filter:\s*blur/.test(semComentario), 'blur em tela cheia, não');
  assert.ok(!/animation:/.test(semComentario),
    'um diálogo que o dedo está esperando não pode chegar depois do dedo');
});

/* ═══════════ CONFIRMAÇÃO QUE NÃO APAGA NADA ═══════════ */

test('a pergunta e os botões aceitam texto próprio', () => {
  /*
    NEM TODA CONFIRMAÇÃO APAGA COISA.

    Girar a chave das contas não apaga nada — a própria tela diz isso com
    todas as letras, na lista do que muda. Um botão "Sim, excluir" ali
    embaixo seria a tela contradizendo o próprio aviso, e a pessoa pararia
    para decidir em qual das duas acreditar bem no momento em que ela
    precisa decidir outra coisa.

    O padrão continua sendo o de exclusão: nenhum chamador antigo muda.
  */
  const fonte = readFileSync(new URL('../src/core/confirmacao.jsx', import.meta.url), 'utf8');
  assert.match(fonte, /\{pergunta\.pergunta \|\| perguntaDeExclusao\(/,
    'sem `pergunta`, o texto tem de ser o de sempre');
  assert.match(fonte, /\{pergunta\.sim \|\| SIM\}/, 'o "sim" cai no padrão');
  assert.match(fonte, /\{pergunta\.nao \|\| NAO\}/, 'o "não" cai no padrão');
  assert.match(fonte, /pergunta\.detalhes\?\.length/,
    'a lista escrita à mão não pode passar pela frase de "vai sumir junto"');
  /* O foco continua nascendo no "Não", seja qual for o rótulo: é o que faz
     do Enter a tecla segura, e isso não muda com o texto do botão. */
  assert.match(fonte, /refDoNao\.current\?\.focus\(\)/);
});
