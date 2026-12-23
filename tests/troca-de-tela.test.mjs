/**
 * A TROCA DE TELA
 *
 * Escolhida entre tres propostas mostradas lado a lado. Venceu a que
 * assenta a tela no lugar: so opacidade e meio por cento de escala.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles/troca-de-tela.css', import.meta.url), 'utf8');
const sessao = readFileSync(new URL('../src/AuthenticatedSession.jsx', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');

test('a folha chega ao navegador', () => {
  /* Uma CSS que ninguem importa nao existe. */
  assert.match(app, /import "\.\/styles\/troca-de-tela\.css";/);
});

test('a tela nova e envolvida, e a chave e a aba', () => {
  assert.match(sessao, /<div className="tela-assenta" key=\{tab\}>/,
    'sem key={tab} a animacao nao reroda quando duas abas compartilham componente');
});

test('nada desliza', () => {
  /*
    "Aparece subindo com fade" e o movimento mais generico da web. Se
    alguem acrescentar translate aqui depois, o site perde o que tem de
    proprio e ganha cara de template.
  */
  const quadros = css.slice(css.indexOf('@keyframes telaAssenta'));
  assert.ok(!/translate/.test(quadros), 'apareceu translate: a tela voltou a deslizar');
});

test('a escala e sutil o bastante para nao ler como zoom', () => {
  const m = css.match(/transform:scale\((\.\d+)\)/);
  assert.ok(m, 'cade a escala');
  const escala = Number(m[1]);
  assert.ok(escala >= 0.99 && escala < 1,
    `escala ${escala}: abaixo de 0,99 o olho le como zoom, nao como assentar`);
});

test('a animacao termina em transform:none, nunca em scale(1)', () => {
  /*
    Esta e a linha que parece inofensiva e nao e.

    Com `both`, o elemento guarda o ultimo quadro para sempre. Um
    transform diferente de `none` faz desta div o bloco de referencia de
    todo descendente `position:fixed` — e ela envolve a tela inteira.
    Um sobreposto que deveria se ancorar na janela passaria a se ancorar
    aqui, e isso so aparece quando a pagina rola ou um modal abre perto
    da borda: o tipo de defeito que ninguem liga a troca de aba.
  */
  const quadros = css.slice(css.indexOf('@keyframes telaAssenta'));
  assert.match(quadros, /to\{opacity:1;transform:none\}/,
    'o quadro final precisa zerar o transform, nao fixar scale(1)');
  assert.ok(!/to\{[^}]*scale\(1\)/.test(quadros), 'scale(1) grudado no fim cria bloco de referencia');
});

test('movimento reduzido troca na hora, e a tela aparece', () => {
  /*
    `animation:none` sozinho e armadilha: sem o resto, o `both` deixaria
    a tela parada no primeiro quadro, que e opacidade 0 — quem pediu
    menos movimento simplesmente nao veria a tela.
  */
  const i = css.indexOf('html[data-motion="reduced"] .tela-assenta');
  assert.ok(i > 0, 'falta a regra de movimento reduzido');
  const bloco = css.slice(i, css.indexOf('}', i));
  for (const linha of ['animation:none', 'opacity:1', 'transform:none']) {
    assert.ok(bloco.includes(linha), `falta ${linha} no bloco de movimento reduzido`);
  }
});

test('prefers-reduced-motion continua banido no projeto', () => {
  /* O projeto inteiro usa html[data-motion="reduced"], porque a mesa
     escolhe isso na propria tela e nao so no sistema. */
  assert.ok(!css.includes('prefers-reduced-motion'));
});
