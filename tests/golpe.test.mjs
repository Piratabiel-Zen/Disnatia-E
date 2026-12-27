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
  PESO_DA_HABILIDADE, FAIXA_PADRAO, TEMPOS, RITMO_CURTO,
  faixaDaMesa, intensidadeDoGolpe, medidasDoGolpe, duracaoDoGolpe, alturaDoNumero,
  vetorDoGolpe, chaveDoGolpe, rolagemDaAcao, JANELA_DO_DADO,
  assinaturaDaHabilidade, ritmoDoGolpe, esquecerRitmos,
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

/* ═══════════ O NÚMERO ═══════════ */

test('a falha diz quão perto chegou, numa escala que a tela mostra', () => {
  /*
    A força da falha vive entre 0,06 e 0,17. Toda medida tirada dela
    chega achatada: entre um 1 e um 10 o corpo do número muda dois
    pixels, que ninguém enxerga a um metro da tela. `perto` é a mesma
    conta numa escala utilizável — não é outra curva.
  */
  assert.equal(intensidadeDoGolpe('comum', 1).perto, 0, 'o pior dado está no chão da faixa');
  const dez = intensidadeDoGolpe('comum', 10).perto;
  assert.ok(dez > 0.8 && dez <= 1, `um 10 quase acerta: ${dez}`);
  for (let d = 2; d <= 10; d++) {
    assert.ok(intensidadeDoGolpe('comum', d).perto > intensidadeDoGolpe('comum', d - 1).perto,
      `d${d} tinha de estar mais perto que d${d - 1}`);
  }
  /* Fora da falha ele não significa nada, e vale 1 para quem multiplicar
     por ele não precisar saber disso. */
  assert.equal(intensidadeDoGolpe('comum', 15).perto, 1);
  assert.equal(intensidadeDoGolpe('comum', 20).perto, 1);
  assert.equal(intensidadeDoGolpe('comum', null).perto, 1);
});

test('o número flutua acima da cabeça do alvo, nunca sobre o rosto', () => {
  /*
    Um algarismo plantado no retrato esconde justamente quem levou o
    golpe — erro já cometido e corrigido uma vez neste projeto. Por
    baixo também não dá: é onde moram o nome e a vida do token, e foi
    exatamente ali que o "V I N T E" se sobrepôs ao nome.
  */
  const tokenComum = 70;
  const alto = alturaDoNumero(45, tokenComum);
  assert.ok(alto > tokenComum / 2 + 20,
    `${alto}px não tira o número de cima de um token de ${tokenComum}px`);
  /* Token maior empurra o número mais para cima; número maior também. */
  assert.ok(alturaDoNumero(45, 140) > alturaDoNumero(45, 70));
  assert.ok(alturaDoNumero(45, 70) > alturaDoNumero(21, 70));
  /* Tamanho ausente ou estragado não pode devolver NaN nem zero: zero
     põe o número no meio do rosto. */
  for (const ruim of [undefined, null, 0, -30, 'grande', NaN]) {
    const r = alturaDoNumero(30, ruim);
    assert.ok(Number.isFinite(r) && r > 30, `tamanho ${ruim} deu ${r}`);
  }
});

/* ═══════════ DOIS REGISTROS DE TEMPO ═══════════ */

test('a segunda vez da mesma habilidade toca a versão curta', () => {
  /*
    "O vigésimo golpe custar o mesmo que o primeiro" é o que produz a
    sensação de lentidão — não a cena ser longa. Final Fantasy IX
    resolveu assim: completa uma vez, curta nas seguintes.
  */
  esquecerRitmos();
  const corte = { abilityName: 'Corte Espiral', abilityType: 'especial' };
  assert.equal(ritmoDoGolpe(corte), 'completo', 'a estreia toca inteira');
  assert.equal(ritmoDoGolpe(corte), 'curto');
  assert.equal(ritmoDoGolpe(corte), 'curto');
  assert.equal(ritmoDoGolpe({ abilityName: 'Sopro de Cinzas', abilityType: 'especial' }), 'completo',
    'habilidade nova é estreia de novo');
});

test('o absurdo nunca encurta, e mesmo assim conta como visto', () => {
  esquecerRitmos();
  const lamina = { abilityName: 'Lâmina Cósmica', abilityType: 'ultimate' };
  assert.equal(ritmoDoGolpe(lamina, { absurdo: true }), 'completo', 'a estreia num 20');
  assert.equal(ritmoDoGolpe(lamina, { absurdo: true }), 'completo',
    'um 20 é raro por construção: nunca é ele que cansa a mesa');
  assert.equal(ritmoDoGolpe(lamina), 'curto',
    'mas depois de aparecer, a versão comum dela já é repetição');
});

test('a mesma habilidade de outra pessoa não é estreia', () => {
  /* O que cansa é ver a mesma CENA. Ela é da habilidade, não de quem
     usou: a Lâmina Cósmica do Ignácio e a do Kenai são a mesma. */
  esquecerRitmos();
  const a = { abilityName: 'Lâmina Cósmica', abilityType: 'ultimate', actorId: 'ignacio' };
  const b = { abilityName: 'Lâmina Cósmica', abilityType: 'ultimate', actorId: 'kenai' };
  assert.equal(assinaturaDaHabilidade(a), assinaturaDaHabilidade(b));
  assert.equal(ritmoDoGolpe(a), 'completo');
  assert.equal(ritmoDoGolpe(b), 'curto');
});

test('habilidade sem nome toca inteira, em vez de quebrar', () => {
  /* Sem nome não há o que lembrar. Na dúvida, a cena completa: é o pior
     caso de tempo e o melhor de leitura. */
  esquecerRitmos();
  assert.equal(assinaturaDaHabilidade({}), '');
  assert.equal(assinaturaDaHabilidade(null), '');
  assert.equal(ritmoDoGolpe({}), 'completo');
  assert.equal(ritmoDoGolpe({}), 'completo');
});

test('isto é memória de aba, não sincronização', () => {
  /* Mesmo motivo de `alvoDoGolpe.mjs`: o pedido diz para não inventar
     camada nova de sincronização. O que já apareceu nesta aba não vai
     para o banco, não atravessa a rede e não sobrevive a um F5 — e não
     deve: quem recarregou merece a cena inteira de novo. */
  const fonte = readFileSync(new URL('../src/experience/golpe.mjs', import.meta.url), 'utf8');
  for (const proibido of ['firebase', 'firestore', 'onSnapshot', 'setDoc', 'docIn', 'localStorage']) {
    assert.ok(!fonte.includes(proibido), `${proibido} apareceu: a memória de aba virou banco`);
  }
});

test('a versão curta cabe entre 600 e 900ms', () => {
  /* Curta demais e a mesa não vê nada; longa demais e não resolveu o
     problema que existe para resolver. */
  const curto = duracaoDoGolpe({ curto: true });
  assert.ok(curto >= 600 && curto <= 900, `${curto}ms está fora da faixa pedida`);
  assert.ok(curto < duracaoDoGolpe({ esperaDado: false }), 'a curta tem de ser menor que a cheia');
  assert.ok(RITMO_CURTO > 0 && RITMO_CURTO < 1);
});

test('a versão curta não espera o dado', () => {
  /* Na segunda vez a mesa já sabe o que a habilidade faz: o que ela
     quer é o resultado. */
  assert.equal(duracaoDoGolpe({ curto: true, esperaDado: true }),
    duracaoDoGolpe({ curto: true, esperaDado: false }));
});

test('o 20 ignora o pedido de encurtar', () => {
  assert.equal(duracaoDoGolpe({ curto: true, absurdo: true, esperaDado: false }),
    duracaoDoGolpe({ curto: false, absurdo: true, esperaDado: false }));
});

test('a janela do dado é generosa, de propósito', () => {
  /* Numa mesa real a pessoa aperta a habilidade, fala, e só então joga o
     dado. Apertado demais, o golpe tocaria sem o resultado — e a mesa
     veria uma coisa contradizer a outra. */
  assert.ok(JANELA_DO_DADO >= 15000, `${JANELA_DO_DADO}ms é curto para a mesa falar antes de rolar`);
});
