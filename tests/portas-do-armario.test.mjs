import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const fonte = caminho => readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8');

/**
 * AS PORTAS DO ARMÁRIO SÓ EXISTEM NO GESTO
 *
 * Na mesa, todo token da casa apareceu com duas portas de madeira na
 * frente, no lugar do personagem. As folhas eram desenhadas sempre e só
 * ganhavam animação quando alguém se escondia: parado, o estado delas é
 * "fechada", e fechada por cima do boneco é exatamente o que se viu.
 *
 * A regra agora mora em dois lugares de propósito — no desenho, que só
 * monta as folhas durante o gesto, e no estilo, que não as mostra sem
 * uma das duas fases. Uma porta sobre um personagem que não se escondeu
 * é pior que nenhuma animação: mente sobre onde a pessoa está.
 */

test('as folhas só são montadas enquanto fecham ou abrem', () => {
  const jsx = fonte('src/features/mapa-batalha/BattleMapPage.jsx');
  assert.ok(jsx.includes('{faseDoArmario && <span className="oneshot-token-doors"'),
    'as portas voltaram a ser desenhadas em todo token da mesa de horror');
  assert.ok(!/\{ehNoite && <span className="oneshot-token-doors"/.test(jsx),
    'a condição antiga (desenhar sempre que for noite) voltou');
});

test('e o estilo também não deixa porta sem fase', () => {
  const css = fonte('src/features/oneshot/token-esconderijo.css');
  assert.match(css, /\.oneshot-token-doors \{ display: none; \}/);
  for (const fase of ['oneshot-token-hidden', 'oneshot-token-opening']) {
    assert.ok(css.includes(`.${fase} > .oneshot-token-doors`),
      `a fase ${fase} deixou de mostrar as portas`);
  }
});

test('escondido é sumir, não é ficar com a porta na frente', () => {
  /* O pedido da mesa foi "some literalmente". A porta fecha e o token
     inteiro vai embora; o que fica para o Mestre é o painel do vigia,
     não uma peça no mapa dizendo onde a pessoa está. */
  const css = fonte('src/features/oneshot/token-esconderijo.css');
  const fechar = css.slice(css.indexOf('@keyframes oneshot-token-close'));
  assert.match(fechar.slice(0, 200), /100% \{ opacity: 0; visibility: hidden; \}/);
});
