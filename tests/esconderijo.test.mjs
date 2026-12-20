/**
 * O ESCONDERIJO
 *
 * A regra do Ao Oni é de uma linha: entrar no armário encerra a
 * perseguição — mas se a coisa estiver no mesmo cômodo e te vir entrando,
 * ela te mata assim mesmo.
 *
 * Aqui o "mesmo cômodo" é o relógio da caçada, porque o vulto desta mesa é
 * momentâneo e na maior parte do tempo não está em lugar nenhum. Esconder
 * cedo é seguro; esconder nos últimos segundos é quase suicídio. É por isso
 * que o relógio de Nira Oni fica à vista: sem ele esconder é sorte, com ele
 * é decisão — e quem esperou demais sabe exatamente por que foi pego.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { semComentarios } from './ajuda/semComentarios.mjs';

import {
  RISCO_MINIMO, ESPERANCA_MINIMA, SEGUNDOS_DE_ESPERA,
  chanceDePassar, resolverEsconderijo, registroDoEsconderijo,
} from '../src/features/oneshot/esconderijo.mjs';
import { cacadaParaComecar, estadoDaCacada } from '../src/features/oneshot/cacada.mjs';

const fonte = c => readFileSync(new URL(`../${c}`, import.meta.url), 'utf8');
const T0 = 1_000_000;
const emSegundo = (s, extra = {}) => estadoDaCacada(
  cacadaParaComecar({ mapa: 'terreo', segundos: 20, agora: T0, ...extra }),
  { agora: T0 + s * 1000, mapaAtual: 'terreo' },
);

test('sem ninguém caçando, esconder não tem risco', () => {
  // Não tem de quem.
  for (const nada of [null, undefined, { ativa: false }]) {
    assert.equal(chanceDePassar(nada), 1);
  }
});

test('esconder cedo é seguro, esconder tarde é quase suicídio', () => {
  const cedo = chanceDePassar(emSegundo(1));
  const meio = chanceDePassar(emSegundo(10));
  const tarde = chanceDePassar(emSegundo(19));
  assert.ok(cedo > meio && meio > tarde, `${cedo} / ${meio} / ${tarde}`);
  assert.ok(cedo > 0.85, `no começo a chance era só ${cedo}`);
  assert.ok(tarde < 0.2, `a um segundo do fim a chance ainda era ${tarde}`);
});

test('nenhuma das duas pontas é certeza', () => {
  // Certeza tira a decisão, e sem decisão isto vira um botão que a pessoa
  // aperta sempre.
  for (let s = 0; s < 20; s += 0.5) {
    const c = chanceDePassar(emSegundo(s));
    assert.ok(c <= 1 - RISCO_MINIMO, `virou garantia aos ${s}s: ${c}`);
    assert.ok(c >= ESPERANCA_MINIMA, `virou sentença aos ${s}s: ${c}`);
  }
});

test('no Cerco, esconder é a saída', () => {
  /* É a caçada de que não se foge — a de Nira Oni, em que correr não
     resolve e só barricar resolve. Se esconder também falhasse, a mesa
     ficaria sem nenhuma saída, e cena sem saída não é terror: é espera. */
  const cerco = emSegundo(60, { modo: 'cerco' });
  assert.ok(cerco.inescapavel);
  const chance = chanceDePassar(cerco);
  assert.ok(chance > 0.7, `no Cerco a chance de barricar era só ${chance}`);
  // Mas não é garantido, senão o Cerco viraria a caçada mais fácil.
  assert.ok(chance < 1);
  // E não despenca com o tempo, porque o relógio dele conta para cima.
  assert.equal(chanceDePassar(emSegundo(600, { modo: 'cerco' })), chance);
});

test('o sorteio decide, e dá para fixá-lo', () => {
  const tarde = emSegundo(19);
  assert.equal(resolverEsconderijo(tarde, () => 0).passou, true);
  assert.equal(resolverEsconderijo(tarde, () => 0.999).passou, false);
  const cedo = emSegundo(1);
  assert.equal(resolverEsconderijo(cedo, () => 0.5).passou, true);
});

test('sorteio podre não vira passe livre', () => {
  // Um sorteio quebrado tem de errar para o lado seguro: ser pego é
  // reversível na ficção, sumir com o risco não é.
  for (const ruim of [() => NaN, () => undefined, () => 'x']) {
    assert.equal(resolverEsconderijo(emSegundo(10), ruim).passou, false);
  }
});

test('o que a pessoa lê é cena, não diagnóstico', () => {
  // "Falhou no teste" não assusta ninguém.
  const pego = resolverEsconderijo(emSegundo(19), () => 0.999);
  const passou = resolverEsconderijo(emSegundo(1), () => 0);
  for (const r of [pego, passou]) {
    assert.ok(r.motivo.length > 20);
    assert.ok(!/test|chance|rolagem|falh/i.test(r.motivo), `vazou mecânica: ${r.motivo}`);
  }
  assert.notEqual(pego.motivo, passou.motivo);
});

test('o registro diz quem e o quê, e nada mais', () => {
  const r = registroDoEsconderijo({
    quem: 'f1', resultado: { passou: true }, agora: 77,
  });
  assert.deepEqual(r, { quem: 'f1', passou: true, em: 77 });
  assert.equal(registroDoEsconderijo({ quem: '', resultado: { passou: true } }), null);
  assert.equal(registroDoEsconderijo({ quem: 'f1', resultado: null }), null);
});

/* ─── A espera ─── */

test('a espera é longa o bastante para doer', () => {
  // Dar o resultado na hora transformaria a decisão mais tensa da noite
  // num aviso de sistema.
  assert.ok(SEGUNDOS_DE_ESPERA >= 3, `${SEGUNDOS_DE_ESPERA}s é rápido demais`);
  assert.ok(SEGUNDOS_DE_ESPERA <= 6, `${SEGUNDOS_DE_ESPERA}s cansa`);
});

test('quem decide o desfecho é o Mestre, não um dado nesta tela', () => {
  /* O resultado era sorteado aqui, no começo, e o painel do Mestre só
     mostrava. A mesa pediu o contrário: ele vê a pessoa entrar e DIZ se
     foi pega, porque ele sabe onde a coisa está e o dado não sabe.

     O preço está registrado: a decisão deixou de ser do acaso. O ganho é
     que passou a ser da cena — e a espera ficou melhor, porque a pessoa
     não espera um número cair, espera alguém do outro lado da porta
     decidir se a encontrou. */
  const jsx = semComentarios(fonte('src/features/oneshot/Esconderijo.jsx'));
  assert.ok(!/resolverEsconderijo|Math\.random/.test(jsx),
    'a tela do armário voltou a sortear o próprio desfecho');
  assert.match(jsx, /estado === MOMENTOS\.ESCONDIDO \? 'passou'/);
  assert.match(jsx, /estado === MOMENTOS\.PEGO \? 'pego'/);
  // Enquanto o Mestre não responde, espera — sem relógio próprio.
  assert.match(jsx, /: 'esperando'/);
});

test('a sombra não entrega o fim antes dele existir', () => {
  const jsx = semComentarios(fonte('src/features/oneshot/Esconderijo.jsx'));
  assert.ok(!/data-para=/.test(jsx),
    'a sombra voltou a saber o resultado antes do Mestre decidir');
});

test('ser encontrada tem duas linhas e uma mão', () => {
  /* "Que pena…" é quase gentil, e é o silêncio depois dele que assusta.
     A mão é UMA, do lado de fora: o que não se vê é o que a mesa
     completa sozinha, e sempre com algo pior. */
  const jsx = semComentarios(fonte('src/features/oneshot/Esconderijo.jsx'));
  assert.match(jsx, /esc-pena/);
  assert.match(jsx, /esc-achado/);
  assert.match(jsx, /className="esc-mao"/);
  const css = fonte('src/features/oneshot/esconderijo.css');
  assert.match(css, /\.esc-achado\{[^}]*color:#B3121A/);
  assert.match(css, /@keyframes escEscorre/);
  assert.match(css, /@keyframes escMao/);
});

test('esta é a única tela que bloqueia, e de propósito', () => {
  const css = semComentarios(fonte('src/features/oneshot/esconderijo.css'));
  // Quem se escondeu não está mais vendo a casa: a fresta é tudo o que sobra.
  assert.match(css, /\.esc\{[^}]*position:fixed;inset:0/);
  assert.ok(!/\.esc\{[^}]*pointer-events:none/.test(css));
  /*
    A GARANTIA É "ESTREITA", NÃO "OITO PIXELS".

    Este assert cravava `width:8px`. Quando a fresta passou a 12px — para
    caber o fio de luz que o box-shadow interno vinha apagando desde
    sempre — ele reprovou uma correção. É a quarta vez neste trabalho que
    um teste cobra a forma do código em vez da coisa que ele existe para
    proteger, e as quatro custaram o mesmo tempo.

    O que importa de verdade: a fresta é o campo de visão de quem está com
    medo. Larga demais deixa de ser fresta e a cena inteira se desfaz.
  */
  const larguraDaFresta = css.match(/\.esc-fresta\{[^}]*width:(\d+)px/);
  assert.ok(larguraDaFresta, 'a fresta precisa de largura fixa');
  assert.ok(Number(larguraDaFresta[1]) <= 16,
    `a fresta é o campo de visão de quem está com medo: ${larguraDaFresta[1]}px é largo demais`);
  // E a caçada, que é a outra tela, continua não bloqueando.
  const cac = semComentarios(fonte('src/features/oneshot/cacada.css'));
  assert.match(cac, /\.cac\{[^}]*pointer-events:none/);
});

test('a espera continua mesmo sem movimento', () => {
  const css = semComentarios(fonte('src/features/oneshot/esconderijo.css'));
  // A espera É a mecânica; encurtá-la seria entregar o resultado.
  assert.match(css, /html\[data-motion="reduced"\][\s\S]{0,300}animation:none/);
  assert.match(css, /html\[data-motion="reduced"\] \.esc\[data-fase="pego"\] \.esc-porta-e/);
  assert.ok(!/prefers-reduced-motion/.test(css));
});

test('só quem tem ficha pode se esconder', () => {
  const mapa = semComentarios(fonte('src/features/mapa-batalha/BattleMapPage.jsx'));
  assert.match(mapa, /ehNoite && !masterMode && playerSheetId && !escondido/);
  // E o estado da caçada entra congelado no momento da entrada: se o
  // relógio continuasse correndo por baixo, a chance mudaria no meio da
  // espera e a sombra já estaria encenando outra coisa.
  /* O estado da caçada é calculado UMA vez, na entrada, e vai tanto para
     a tela quanto para o registro que o Mestre lê. Calcular duas vezes
     deixaria a sombra encenando uma chance e o painel mostrando outra. */
  assert.match(mapa, /const cacada = estadoDaCacada\(cacadaDaMesa, \{/);
  assert.match(mapa, /setEscondido\(cacada\)/);
});

test('ser pego mostra a coisa, e não um quadro preto', () => {
  const jsx = semComentarios(fonte('src/features/oneshot/Esconderijo.jsx'));
  const css = semComentarios(fonte('src/features/oneshot/esconderijo.css'));
  /* As portas abriam e revelavam PRETO. Abrir para o nada é o oposto de um
     susto: é um anticlímax com som de porta. */
  assert.match(jsx, /\{fase === 'pego' && \(\s*<div className="esc-coisa"/);
  // Com a imagem que o Mestre escolheu, se escolheu alguma.
  assert.match(jsx, /imagem\s*\?\s*<img src=\{imagem\}/);
  assert.match(css, /@keyframes escChega/);
  // E um clarão de um quadro só: mais que isso vira filtro de festa.
  assert.match(css, /@keyframes escClarao\{0%\{opacity:0\}12%\{opacity:1\}100%\{opacity:0\}\}/);
});

test('a legenda do fim não tapa o rosto da coisa', () => {
  const css = semComentarios(fonte('src/features/oneshot/esconderijo.css'));
  // Tapar o susto com uma legenda é desperdiçar o único quadro que a cena
  // inteira estava construindo.
  assert.match(css, /\.esc\[data-fase="pego"\] \.esc-texto\{[^}]*align-self:end/);
});

test('a imagem do vulto chega ao armário como foi anexada', () => {
  const mapa = semComentarios(fonte('src/features/mapa-batalha/BattleMapPage.jsx'));
  assert.match(mapa, /imagem=\{imagemDoVulto !== VULTO_DESENHADO \? imagemDoVulto : ''\}/);
  const css = semComentarios(fonte('src/features/oneshot/esconderijo.css'));
  const bloco = css.slice(css.indexOf('.esc-coisa svg,.esc-coisa img{'));
  assert.ok(!/grayscale|sepia|saturate|contrast\(/.test(bloco.slice(0, 220)),
    'nada pode repintar a imagem que o Mestre escolheu');
});

test('os botões do Mestre podem ser clicados', () => {
  /* O painel do vigia nasceu atravessável: ele fica por cima do mapa e
     clicar "através" dele é o certo para mover token. Quando ganhou os
     dois botões da decisão, eles herdaram o `pointer-events:none` e o
     Mestre não conseguia escolher nada — nem em tela cheia, nem fora.
     O painel segue atravessável; os botões, não. */
  const css = readFileSync(new URL('../src/features/oneshot/vigia-do-esconderijo.css', import.meta.url), 'utf8');
  assert.match(css, /\.vig-decidir button\{pointer-events:auto\}|\.vig-decidir,\s*\n\.vig-decidir button\{pointer-events:auto\}/,
    'os botões da decisão voltaram a ser atravessáveis');
  const altura = Number(/\.vig\{[\s\S]*?z-index:(\d+)/.exec(css)?.[1]);
  assert.ok(altura >= 46, `o painel caiu para z-index ${altura}: botão embaixo de outra coisa é botão que não existe`);
});

test('a decisão do Mestre não tem prazo', () => {
  /* Enquanto ele não aperta, a pessoa fica no armário — dois segundos ou
     cem. Nada na vista do Mestre pode expirar sozinho uma linha que está
     ENTRANDO: expirar seria decidir por ele. */
  const vigia = readFileSync(new URL('../src/features/oneshot/vigiaDoEsconderijo.mjs', import.meta.url), 'utf8');
  assert.ok(!/setTimeout|expirad|vencid/i.test(vigia),
    'apareceu prazo na vista do Mestre');
});
