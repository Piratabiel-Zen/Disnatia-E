/**
 * O GOLPE: A APRESENTAÇÃO ESCALA, A REGRA NÃO MUDA
 *
 * O Gabriel pediu o golpe "mais agressivo a depender do golpe a ser
 * utilizado e principalmente de acordo com o dado tirado, sendo 20 algo
 * absurdo".
 *
 * O primeiro teste deste arquivo é o que guarda a fronteira: nada disto
 * toca regra. O pedido também diz, com todas as letras, "não invente regra
 * de crítico nem altere dano, custos, recargas ou condições para servir à
 * animação".
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  PESO_DA_HABILIDADE, FAIXA_PADRAO, TEMPOS,
  faixaDaMesa, intensidadeDoGolpe, medidasDoGolpe, duracaoDoGolpe,
  vetorDoGolpe, chaveDoGolpe, rolagemDaAcao, JANELA_DO_DADO,
} from '../src/experience/golpe.mjs';

/* ═══════════ A FRONTEIRA: ISTO NÃO É REGRA ═══════════ */

test('nada aqui fala de dano, PV, custo, recarga ou condição', () => {
  /*
    O teste mais importante do arquivo, e ele lê o próprio código.

    Se um dia alguém precisar do dano aqui dentro para "deixar o golpe
    melhor", é porque a animação começou a decidir coisa de jogo — e é
    exatamente isso que o pedido proíbe. O erro apareceria como uma
    propriedade nova neste módulo, então é aqui que ele é barrado.
  */
  const fonte = readFileSync(new URL('../src/experience/golpe.mjs', import.meta.url), 'utf8');
  const semComentarios = fonte.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  for (const proibido of ['dano', 'hp', 'vigor', 'custo', 'recarga', 'cooldown', 'condicao']) {
    assert.ok(!new RegExp(`\\b${proibido}\\b`, 'i').test(semComentarios),
      `"${proibido}" apareceu no módulo da apresentação: ela voltou a decidir coisa de jogo`);
  }
});

test('o mesmo dano sai de um 11 e de um 20: só a tela muda', () => {
  /* A prova do ponto. A função nem recebe dano — ela não tem como mexer
     nele. O que muda entre 11 e 20 é a força, e só. */
  const onze = intensidadeDoGolpe('comum', 11);
  const vinte = intensidadeDoGolpe('comum', 20);
  assert.equal(onze.acertou, true);
  assert.equal(vinte.acertou, true);
  assert.ok(vinte.forca > onze.forca * 2, 'o 20 tem de pesar muito mais na tela');
  assert.ok(!('dano' in onze) && !('dano' in vinte));
});

/* ═══════════ A ESCALA ═══════════ */

test('a força cresce com o dado, dentro da faixa de sucesso', () => {
  const valores = [11, 13, 15, 17, 19].map(d => intensidadeDoGolpe('comum', d).forca);
  for (let i = 1; i < valores.length; i++) {
    assert.ok(valores[i] > valores[i - 1],
      `d${[11,13,15,17,19][i]} tinha de pesar mais que o anterior: ${valores}`);
  }
});

test('a força cresce com a habilidade, no mesmo dado', () => {
  const d = 15;
  const comum = intensidadeDoGolpe('comum', d).forca;
  const especial = intensidadeDoGolpe('especial', d).forca;
  const ultimate = intensidadeDoGolpe('ultimate', d).forca;
  assert.ok(comum < especial && especial < ultimate, `${comum} < ${especial} < ${ultimate}`);
});

test('o 20 é um salto, não o topo da rampa', () => {
  /* "sendo 20 algo absurdo". Se ele fosse só o fim da rampa, a diferença
     entre 19 e 20 seria igual à entre 18 e 19 — e aí ele não é absurdo,
     é só o maior. */
  const d18 = intensidadeDoGolpe('comum', 18).forca;
  const d19 = intensidadeDoGolpe('comum', 19).forca;
  const d20 = intensidadeDoGolpe('comum', 20).forca;
  const passoNormal = d19 - d18;
  const saltoFinal = d20 - d19;
  assert.ok(saltoFinal > passoNormal * 2,
    `o 20 precisa saltar: passo ${passoNormal.toFixed(3)}, salto ${saltoFinal.toFixed(3)}`);
  assert.equal(intensidadeDoGolpe('comum', 20).absurdo, true);
  assert.equal(intensidadeDoGolpe('comum', 19).absurdo, false);
});

test('na falha a força cai junto com o dado', () => {
  /* Um 1 sai mais fraco que um 10, para a mesa sentir "quase" e "nem
     perto". O jogo trata os dois como a mesma falha. */
  const um = intensidadeDoGolpe('comum', 1);
  const dez = intensidadeDoGolpe('comum', 10);
  assert.equal(um.acertou, false);
  assert.equal(dez.acertou, false);
  assert.ok(dez.forca > um.forca);
  assert.ok(dez.forca < intensidadeDoGolpe('comum', 11).forca,
    'a falha mais alta ainda pesa menos que o acerto mais baixo');
});

test('sem dado, a habilidade sozinha decide', () => {
  /* Habilidade usada sem rolagem: a tela não pode ficar esperando um dado
     que não vem. */
  for (const nada of [undefined, null, NaN, 'x']) {
    const r = intensidadeDoGolpe('especial', nada);
    assert.ok(r.forca > 0, `${nada} tinha de dar força própria`);
    assert.equal(r.acertou, null, 'sem dado não há acerto nem erro a afirmar');
    assert.equal(r.absurdo, false);
  }
});

test('habilidade desconhecida cai no comum, sem quebrar', () => {
  assert.equal(intensidadeDoGolpe('inventada', 15).forca, intensidadeDoGolpe('comum', 15).forca);
  assert.equal(PESO_DA_HABILIDADE.comum, PESO_DA_HABILIDADE.normal,
    'o site chama de "normal" o que o protótipo chamou de "comum"');
});

test('a força nunca sai de 0 a 1', () => {
  for (const hab of Object.keys(PESO_DA_HABILIDADE)) {
    for (let d = -5; d <= 30; d++) {
      const { forca } = intensidadeDoGolpe(hab, d);
      assert.ok(forca >= 0 && forca <= 1, `${hab} d${d} deu ${forca}`);
    }
  }
});

/* ═══════════ A FAIXA VEM DA MESA, NÃO DAQUI ═══════════ */

test('cada mesa traz a própria faixa de acerto', () => {
  /* "Cada mesa mantém suas próprias regras." A animação lê do sistema em
     vez de cravar 11–20 dentro de si. */
  assert.deepEqual(faixaDaMesa({ dados: { notacao: 'd20' } }), FAIXA_PADRAO);
  const d6 = faixaDaMesa({ dados: { notacao: 'd6' } });
  assert.equal(d6.maximo, 6);
  assert.equal(d6.minimoParaAcertar, 4);
  /* Num d6, o 6 é o absurdo — não o 20. */
  assert.equal(intensidadeDoGolpe('comum', 6, d6).absurdo, true);
  assert.equal(intensidadeDoGolpe('comum', 5, d6).absurdo, false);
  assert.equal(intensidadeDoGolpe('comum', 3, d6).acertou, false);
});

test('sistema sem dados declarados cai no padrão', () => {
  assert.deepEqual(faixaDaMesa(undefined), FAIXA_PADRAO);
  assert.deepEqual(faixaDaMesa({}), FAIXA_PADRAO);
});

/* ═══════════ AS MEDIDAS ═══════════ */

test('toda medida da cena cresce junto com a força', () => {
  /* Um número só governando tudo é o que impede o golpe forte de ser "o
     fraco com mais partícula". */
  const fraco = medidasDoGolpe(0.2);
  const forte = medidasDoGolpe(0.9);
  for (const campo of ['grossuraDaLanca', 'recuo', 'empurrao', 'fagulhas', 'anel', 'corpoDoNumero']) {
    assert.ok(forte[campo] > fraco[campo], `${campo} não cresceu: ${fraco[campo]} → ${forte[campo]}`);
  }
});

test('a lança nunca fica fina a ponto de virar arranhão', () => {
  /* Medido na tela renderizada: abaixo de 8px ela lê como um fio de
     cabelo, não como fogo. */
  for (const f of [0, 0.01, 0.1, -1]) {
    assert.ok(medidasDoGolpe(f).grossuraDaLanca >= 8, `força ${f} deu ${medidasDoGolpe(f).grossuraDaLanca}px`);
  }
});

test('o absurdo joga o alvo mais longe que qualquer força normal', () => {
  assert.ok(medidasDoGolpe(1, true).empurrao > medidasDoGolpe(1, false).empurrao);
});

/* ═══════════ O TEMPO ═══════════ */

test('o ataque comum termina rápido', () => {
  /* "O feedback de ataque comum fica no mapa e termina rápido." Um ataque
     comum lento é o que deixa a mesa mais devagar, e o pedido proíbe. */
  const comum = duracaoDoGolpe({ absurdo: false, esperaDado: false });
  assert.ok(comum <= 1400, `${comum}ms é lento demais para um ataque comum`);
});

test('o absurdo tem o tempo que o momento pede', () => {
  const comum = duracaoDoGolpe({ absurdo: false, esperaDado: false });
  const absurdo = duracaoDoGolpe({ absurdo: true, esperaDado: false });
  assert.ok(absurdo > comum);
  assert.ok(absurdo <= 2600, `${absurdo}ms prende a mesa tempo demais`);
});

test('esperar o dado custa o que custa, e isso está declarado', () => {
  const com = duracaoDoGolpe({ esperaDado: true });
  const sem = duracaoDoGolpe({ esperaDado: false });
  assert.equal(com - sem, TEMPOS.esperaPeloDado);
});

/* ═══════════ A DIREÇÃO ═══════════ */

test('o golpe tem lado', () => {
  /* Sem o vetor, o impacto vira uma explosão redonda que não diz de onde
     veio — e "reação direcional do alvo" é literalmente o que o pedido
     pede. */
  const v = vetorDoGolpe({ x: 0, y: 0 }, { x: 30, y: 40 });
  assert.equal(v.distancia, 50);
  assert.ok(Math.abs(v.ux - 0.6) < 1e-9 && Math.abs(v.uy - 0.8) < 1e-9);
  assert.equal(v.valido, true);
});

test('alvo em cima de quem bate não quebra a cena', () => {
  /* Acontece: dois tokens no mesmo quadrado. Feio ficar sem direção,
     muito pior quebrar no meio de uma sessão. */
  for (const caso of [[{x:5,y:5},{x:5,y:5}], [null,{x:1,y:1}], [{x:0,y:0},{x:NaN,y:2}]]) {
    const v = vetorDoGolpe(caso[0], caso[1]);
    assert.equal(v.valido, false);
    assert.ok(Number.isFinite(v.ux) && Number.isFinite(v.uy) && Number.isFinite(v.angulo));
  }
});

/* ═══════════ NÃO DUPLICAR ═══════════ */

test('a mesma dupla de eventos dá a mesma chave', () => {
  /* "Recarregar, reconectar, trocar de aba ou receber o mesmo resultado
     duas vezes não deve duplicar efeitos." */
  const a = { id: 'acao1' }, r = { id: 'rol1' };
  assert.equal(chaveDoGolpe(a, r), chaveDoGolpe({ id: 'acao1' }, { id: 'rol1' }));
  assert.notEqual(chaveDoGolpe(a, r), chaveDoGolpe(a, { id: 'rol2' }));
  assert.equal(chaveDoGolpe(a, null), '', 'sem os dois lados não há golpe a travar');
  assert.equal(chaveDoGolpe(null, r), '');
});

test('o dado só conta para a habilidade da mesma pessoa, logo depois', () => {
  const acao = { id: 'a1', actorId: 'ignacio', ts: 1000 };
  assert.equal(rolagemDaAcao(acao, { actorId: 'ignacio', publishedAt: 3000 }), true);
  assert.equal(rolagemDaAcao(acao, { actorId: 'kenai', publishedAt: 3000 }), false,
    'dado de outra pessoa não é desta habilidade');
  assert.equal(rolagemDaAcao(acao, { actorId: 'ignacio', publishedAt: 900 }), false,
    'dado anterior à habilidade não conta');
  assert.equal(rolagemDaAcao(acao, { actorId: 'ignacio', publishedAt: 1000 + JANELA_DO_DADO + 1 }), false,
    'passou da janela: é outra jogada');
  assert.equal(rolagemDaAcao(acao, { sheetId: 'ignacio', ts: 2000 }), true,
    'a pessoa pode vir em sheetId e o tempo em ts');
});

test('a janela do dado é generosa, de propósito', () => {
  /* Numa mesa real a pessoa aperta a habilidade, fala, e só então joga o
     dado. Apertado demais, o golpe tocaria sem o resultado — e a mesa
     veria uma coisa contradizer a outra. */
  assert.ok(JANELA_DO_DADO >= 15000, `${JANELA_DO_DADO}ms é curto para a mesa falar antes de rolar`);
});
