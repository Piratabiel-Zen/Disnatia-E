/**
 * O QUE ESTE ARQUIVO PROVA
 *
 * As três contas que erram fácil, cada uma com o caso que a quebrou na
 * prática. Testes de desenho não entram aqui — isso é trabalho das
 * checagens de navegador, que medem pixel de verdade.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  areaDaImagem, pontoNoQuadro, pontoNaImagem,
  alcanca, pontoVisivel, resultadoVisivel, areaLiberada, areasVisiveis,
  jaColetado, quemColetou, podeColetar, donosPossiveis,
  areaNova, areaAjustada, cenaNova, cenaComArea, cenaSemArea, cenaComAreaTrocada,
  lugarGuardado, mesmoLugar,
  paraOBanco, doBanco, temSegredo, partirCena, juntarCena, publicoMaisFechado,
  ACOES, PUBLICO, LIBERACAO, MAXIMO_DE_AREAS,
} from '../src/features/cenas/cena.mjs';
import { noPiloto, ligar, desligar, PILOTO_VAZIO } from '../src/features/cenas/pilotoDeCenas.mjs';

/* ═══════════════ 1. ONDE O PONTO ESTÁ ═══════════════ */

test('a moldura centra a imagem e devolve a sobra', () => {
  /* Imagem deitada (2:1) numa caixa quase quadrada: sobra em cima e
     embaixo, e a conta tem que dizer quanto. */
  const m = areaDaImagem({ quadroL: 1000, quadroA: 800, imagemL: 2000, imagemA: 1000 });
  assert.equal(m.largura, 1000);
  assert.equal(m.altura, 500);
  assert.equal(m.x, 0);
  assert.equal(m.y, 150, 'a imagem fica centrada: 150px de barra em cima');
});

test('o ponto volta no mesmo lugar em qualquer tamanho de tela', () => {
  /* A maçaneta está a 62% da largura e 48% da altura da imagem. Três
     telas diferentes, incluindo uma em pé: em todas, o ponto tem que
     cair no mesmo lugar DA IMAGEM — é esta a prova de que zoom,
     redimensionar e tela cheia não movem nada. */
  const maçaneta = { x: 62, y: 48 };
  const telas = [
    { quadroL: 1440, quadroA: 900 },
    { quadroL: 390, quadroA: 844 },
    { quadroL: 3840, quadroA: 2160 },
  ];
  for (const tela of telas) {
    const m = areaDaImagem({ ...tela, imagemL: 1600, imagemA: 1000 });
    const desenhado = pontoNoQuadro(maçaneta, m);
    const devolta = pontoNaImagem({ px: desenhado.esquerda, py: desenhado.topo }, m);
    assert.ok(Math.abs(devolta.x - maçaneta.x) < 0.01, `x em ${tela.quadroL}`);
    assert.ok(Math.abs(devolta.y - maçaneta.y) < 0.01, `y em ${tela.quadroL}`);
  }
});

test('clique na barra preta não é clique na cena', () => {
  const m = areaDaImagem({ quadroL: 1000, quadroA: 800, imagemL: 2000, imagemA: 1000 });
  assert.equal(pontoNaImagem({ px: 500, py: 20 }, m), null, 'barra de cima');
  assert.equal(pontoNaImagem({ px: 500, py: 780 }, m), null, 'barra de baixo');
  assert.ok(pontoNaImagem({ px: 500, py: 400 }, m), 'o meio é imagem');
});

test('a caixa da área não escapa da imagem nem vira alvo invisível', () => {
  const grudadaNaBorda = areaAjustada(areaNova({ x: 98, y: 50, largura: 10, altura: 10 }), {});
  assert.ok(grudadaNaBorda.x + grudadaNaBorda.largura <= 100);
  const minúscula = areaAjustada(areaNova(), { largura: 0.1, altura: 0.1 });
  assert.ok(minúscula.largura >= 2 && minúscula.altura >= 2, 'no celular o dedo precisa acertar');
});

/* ═══════════════ 2. QUEM VÊ ═══════════════ */

test('o público escolhido alcança só quem está na lista', () => {
  const só_o_haru = { quem: PUBLICO.ESCOLHIDOS, uids: ['haru'] };
  assert.equal(alcanca(só_o_haru, 'haru'), true);
  assert.equal(alcanca(só_o_haru, 'sakai'), false);
  assert.equal(alcanca(só_o_haru, 'sakai', true), true, 'o mestre vê tudo');
  assert.equal(alcanca({ quem: PUBLICO.NINGUEM }, 'haru'), false);
  assert.equal(alcanca(undefined, 'haru'), true, 'sem público definido, é de todos');
});

test('o ponto e o resultado têm públicos separados', () => {
  /* Todos veem a porta; só o Haru vê o que tem atrás. É o caso que a
     mesa pediu: a porta é cenário comum, o achado é dele. */
  const area = areaNova({
    publicoDoPonto: { quem: PUBLICO.TODOS, uids: [] },
    publicoDoResultado: { quem: PUBLICO.ESCOLHIDOS, uids: ['haru'] },
  });
  assert.equal(pontoVisivel(area, 'sakai'), true, 'o Sakai vê a porta');
  assert.equal(resultadoVisivel(area, 'sakai'), false, 'mas não o que saiu dela');
  assert.equal(resultadoVisivel(area, 'haru'), true);
});

test('área presa ao mestre só abre depois de liberada', () => {
  const presa = areaNova({ id: 'porta', liberacao: LIBERACAO.PELO_MESTRE });
  assert.equal(areaLiberada(presa, []), false);
  assert.equal(areaLiberada(presa, ['porta']), true);
  assert.equal(areaLiberada(areaNova({ liberacao: LIBERACAO.LIVRE }), []), true);
});

test('o mestre enxerga as áreas presas; o jogador, não', () => {
  const cena = cenaNova({
    areas: [
      areaNova({ id: 'livre' }),
      areaNova({ id: 'presa', liberacao: LIBERACAO.PELO_MESTRE }),
    ],
  });
  assert.deepEqual(areasVisiveis(cena, 'haru', false, []).map(a => a.id), ['livre']);
  assert.deepEqual(areasVisiveis(cena, 'mestre', true, []).map(a => a.id), ['livre', 'presa']);
});

/* ═══════════════ 3. QUEM PEGOU ═══════════════ */

test('o item sai uma vez só, e o segundo clique diz por quê', () => {
  const amuleto = areaNova({ id: 'amuleto', acao: ACOES.PEGAR, item: { nome: 'Amuleto' } });
  const antes = podeColetar({ area: amuleto, registro: {}, uid: 'haru', ehMestre: false });
  assert.equal(antes.pode, true);

  const depois = podeColetar({ area: amuleto, registro: { amuleto: 'haru' }, uid: 'haru' });
  assert.equal(depois.pode, false);
  assert.equal(depois.motivo, 'ja-e-seu');

  const outro = podeColetar({ area: amuleto, registro: { amuleto: 'haru' }, uid: 'sakai' });
  assert.equal(outro.pode, false);
  assert.equal(outro.motivo, 'ja-foi');
  assert.equal(outro.dono, 'haru', 'o mestre precisa saber de quem é');
});

test('sem permissão não pega, mesmo clicando direto', () => {
  /* Este é o teste que vale: o jogador não autorizado não tem botão, mas
     se ele chamar a ação por outro caminho a resposta continua não. */
  const area = areaNova({
    id: 'relíquia', acao: ACOES.PEGAR,
    publicoDoResultado: { quem: PUBLICO.ESCOLHIDOS, uids: ['haru'] },
  });
  assert.equal(podeColetar({ area, registro: {}, uid: 'sakai' }).motivo, 'sem-permissao');
  assert.equal(podeColetar({ area, registro: {}, uid: 'haru' }).pode, true);
});

test('o mestre não carrega item', () => {
  const area = areaNova({ id: 'x', acao: ACOES.PEGAR });
  assert.equal(podeColetar({ area, registro: {}, uid: 'm', ehMestre: true }).motivo, 'mestre-nao-pega');
});

test('a lista de donos possíveis é fechada quando o público é escolhido', () => {
  assert.equal(donosPossiveis(areaNova()), null, 'de todos: qualquer membro');
  assert.deepEqual(
    donosPossiveis(areaNova({ publicoDoResultado: { quem: PUBLICO.ESCOLHIDOS, uids: ['a', 'b'] } })),
    ['a', 'b']);
  assert.deepEqual(donosPossiveis(areaNova({ publicoDoResultado: { quem: PUBLICO.NINGUEM } })), []);
});

test('o registro responde quem pegou', () => {
  assert.equal(jaColetado({ a: 'haru' }, 'a'), true);
  assert.equal(jaColetado({}, 'a'), false);
  assert.equal(quemColetou({ a: 'haru' }, 'a'), 'haru');
  assert.equal(quemColetou({}, 'a'), null);
});

/* ═══════════════ A CENA ═══════════════ */

test('a cena guarda capa, não a arte inteira', () => {
  const cena = cenaNova({ nome: 'Porta do porão', capa: 'data:image/webp;base64,xx' });
  assert.equal(cena.capa, 'data:image/webp;base64,xx');
  assert.equal(cena.imagem, undefined, 'a arte grande mora noutro documento');
  assert.deepEqual(cena.areas, []);
});

test('a cena para de aceitar área no limite', () => {
  let cena = cenaNova();
  for (let i = 0; i < MAXIMO_DE_AREAS + 5; i++) cena = cenaComArea(cena, areaNova({ id: `a${i}` }));
  assert.equal(cena.areas.length, MAXIMO_DE_AREAS);
});

test('tirar e trocar área não mexe nas outras', () => {
  const cena = cenaNova({ areas: [areaNova({ id: 'a' }), areaNova({ id: 'b', nome: 'Antes' })] });
  assert.deepEqual(cenaSemArea(cena, 'a').areas.map(x => x.id), ['b']);
  const trocada = cenaComAreaTrocada(cena, 'b', { nome: 'Depois' });
  assert.equal(trocada.areas[1].nome, 'Depois');
  assert.equal(trocada.areas[0].id, 'a', 'a outra ficou como estava');
});

test('a volta ao mapa compara o lugar com folga de um pixel', () => {
  const antes = lugarGuardado({ zoom: 2.5, rolagemX: 300, rolagemY: 120 });
  assert.equal(mesmoLugar(antes, lugarGuardado({ zoom: 2.5, rolagemX: 300, rolagemY: 121 })), true);
  assert.equal(mesmoLugar(antes, lugarGuardado({ zoom: 1, rolagemX: 300, rolagemY: 120 })), false);
});

/* ═══════════════ ONDE O SEGREDO MORA ═══════════════ */

test('o público vira os campos que a regra do banco confere', () => {
  assert.deepEqual(paraOBanco({ quem: PUBLICO.TODOS }), { liberadoParaTodos: true, liberadoPara: [] });
  assert.deepEqual(paraOBanco({ quem: PUBLICO.NINGUEM }), { liberadoParaTodos: false, liberadoPara: [] });
  assert.deepEqual(paraOBanco({ quem: PUBLICO.ESCOLHIDOS, uids: ['haru'] }),
    { liberadoParaTodos: false, liberadoPara: ['haru'] });
});

test('os campos do banco voltam a virar público', () => {
  assert.equal(doBanco({ liberadoParaTodos: true }).quem, PUBLICO.TODOS);
  assert.equal(doBanco({ liberadoParaTodos: false, liberadoPara: [] }).quem, PUBLICO.NINGUEM);
  const esc = doBanco({ liberadoParaTodos: false, liberadoPara: ['a'] });
  assert.equal(esc.quem, PUBLICO.ESCOLHIDOS);
  assert.deepEqual(esc.uids, ['a']);
});

test('a ida e a volta não perdem nada', () => {
  for (const p of [{ quem: PUBLICO.TODOS, uids: [] },
    { quem: PUBLICO.NINGUEM, uids: [] },
    { quem: PUBLICO.ESCOLHIDOS, uids: ['haru', 'sakai'] }]) {
    assert.deepEqual(doBanco(paraOBanco(p)), p);
  }
});

test('a permissão do documento é a interseção, nunca a união', () => {
  const todos = { quem: PUBLICO.TODOS, uids: [] };
  const haru = { quem: PUBLICO.ESCOLHIDOS, uids: ['haru'] };
  const haruESakai = { quem: PUBLICO.ESCOLHIDOS, uids: ['haru', 'sakai'] };

  /* O caso real: ponto só do Haru, resultado aberto à mesa. O documento
     tem de ficar com o Haru — do contrário o servidor entrega a fresta. */
  assert.deepEqual(publicoMaisFechado(haru, todos), haru);
  assert.deepEqual(publicoMaisFechado(todos, haru), haru);
  assert.deepEqual(publicoMaisFechado(haruESakai, haru), haru, 'fica quem está nos dois');
  assert.equal(publicoMaisFechado(haru, { quem: PUBLICO.ESCOLHIDOS, uids: ['lee'] }).quem,
    PUBLICO.NINGUEM, 'sem ninguém em comum, ninguém');
  assert.equal(publicoMaisFechado(todos, { quem: PUBLICO.NINGUEM }).quem, PUBLICO.NINGUEM);
  assert.deepEqual(publicoMaisFechado(todos, todos), todos);
});

test('área aberta fica na cena; área com segredo sai inteira', () => {
  const cena = cenaNova({
    id: 'porao',
    areas: [
      areaNova({ id: 'parede', nome: 'Parede' }),
      areaNova({ id: 'amuleto', acao: ACOES.PEGAR, item: { nome: 'Amuleto' } }),
      areaNova({ id: 'fresta', publicoDoPonto: { quem: PUBLICO.ESCOLHIDOS, uids: ['haru'] } }),
    ],
  });
  const { documentoDaCena, documentosDeSegredo } = partirCena(cena);

  assert.deepEqual(documentoDaCena.areas.map(a => a.id), ['parede'],
    'só a parede é cenário comum');
  assert.equal(documentosDeSegredo.length, 2);

  /* A prova que importa: a geometria da área escondida não ficou no
     documento que todo mundo lê. Nem o nome, nem o x e o y. */
  const comum = JSON.stringify(documentoDaCena);
  assert.ok(!comum.includes('fresta'), 'nem o id da fresta vaza');
  assert.ok(!comum.includes('Amuleto'), 'nem o nome do item');
});

test('o item sempre vira documento próprio, mesmo liberado para a mesa', () => {
  /* Senão o conteúdo do prêmio chega ao cliente de todo mundo antes da
     hora, que é exatamente o que o pedido proíbe. */
  const area = areaNova({ id: 'x', acao: ACOES.PEGAR, publicoDoPonto: { quem: PUBLICO.TODOS } });
  assert.equal(temSegredo(area), true);
});

test('o jogador junta a cena com menos áreas e não percebe falta', () => {
  const cena = cenaNova({
    id: 'porao',
    areas: [areaNova({ id: 'parede' }),
      areaNova({ id: 'fresta', publicoDoPonto: { quem: PUBLICO.ESCOLHIDOS, uids: ['haru'] } }),
      areaNova({ id: 'cofre', publicoDoPonto: { quem: PUBLICO.ESCOLHIDOS, uids: ['sakai'] } })],
  });
  const { documentoDaCena, documentosDeSegredo } = partirCena(cena);

  const doHaru = documentosDeSegredo.filter(d => d.liberadoPara.includes('haru'));
  const montada = juntarCena(documentoDaCena, doHaru);
  assert.deepEqual(montada.areas.map(a => a.id).sort(), ['fresta', 'parede']);

  const doMestre = juntarCena(documentoDaCena, documentosDeSegredo);
  assert.deepEqual(doMestre.areas.map(a => a.id).sort(), ['cofre', 'fresta', 'parede']);

  const semNada = juntarCena(documentoDaCena, []);
  assert.deepEqual(semNada.areas.map(a => a.id), ['parede']);
});

test('juntar não duplica área que veio pelos dois caminhos', () => {
  const area = areaNova({ id: 'porta' });
  const montada = juntarCena({ id: 'c', areas: [area] },
    [{ cenaId: 'c', areaId: 'porta', area }]);
  assert.equal(montada.areas.length, 1);
});

/* ═══════════════ A CHAVE DO PILOTO ═══════════════ */

test('o piloto nasce desligado para todo mundo', () => {
  assert.equal(noPiloto(PILOTO_VAZIO, 'dinastia-e'), false);
  assert.equal(noPiloto(undefined, 'dinastia-e'), false);
  assert.equal(noPiloto({}, 'dinastia-e'), false);
  assert.equal(noPiloto({ cenas: [] }, 'dinastia-e'), false);
});

test('ligar numa mesa não liga nas outras', () => {
  const p = ligar(PILOTO_VAZIO, 'mesa-de-teste');
  assert.equal(noPiloto(p, 'mesa-de-teste'), true);
  assert.equal(noPiloto(p, 'dinastia-e'), false, 'a mesa real continua de fora');
  assert.equal(noPiloto(p, 'relatos-do-macabro'), false);
});

test('desligar tira da lista sem apagar nada e religar devolve', () => {
  const ligado = ligar(ligar(PILOTO_VAZIO, 'a'), 'b');
  const desligado = desligar(ligado, 'a');
  assert.equal(noPiloto(desligado, 'a'), false);
  assert.equal(noPiloto(desligado, 'b'), true, 'a outra mesa não foi junto');
  assert.equal(noPiloto(ligar(desligado, 'a'), 'a'), true);
});

test('ligar duas vezes não duplica', () => {
  const p = ligar(ligar(PILOTO_VAZIO, 'a'), 'a');
  assert.equal(p.cenas.filter(x => x === 'a').length, 1);
});

/* ═══════════════ A ARMADILHA DA LISTA FECHADA ═══════════════ */

test('areaNova não engole nenhum campo que o projeto de fato usa', () => {
  /*
    ESTE TESTE EXISTE POR UM ERRO QUE SE REPETIU QUATRO VEZES NUM DIA.

    `areaNova` e `cenaNova` são listas FECHADAS de campos: elas montam o
    objeto campo a campo e descartam, caladas, tudo que não conhecem. Isso
    protege o documento de lixo — e, em troca, engole campo novo sem um
    aviso sequer.

    Já comeu `copiadaDe` e `paraMesa` (a cópia saía sem memória de onde
    veio), `npc` (a área do modelo apontava para ninguém) e `naCacada` (a
    janela sumia na caçada, justo o ponto que prova que reduzir não é
    esconder). Nos quatro casos o código parecia certo e o campo
    simplesmente não chegava.

    Então o guarda não é lembrar: é este teste. Ele passa por tudo que o
    projeto passa para `areaNova` e confere que sai do outro lado.
  */
  const tudo = {
    id: 'x', nome: 'Nome', x: 1, y: 2, largura: 3, altura: 4,
    acao: ACOES.PEGAR, liberacao: LIBERACAO.PELO_MESTRE,
    publicoDoPonto: { quem: PUBLICO.ESCOLHIDOS, uids: ['a'] },
    publicoDoResultado: { quem: PUBLICO.ESCOLHIDOS, uids: ['b'] },
    texto: 'texto', item: { nome: 'Item' }, destino: 'd',
    npc: 'npc_1', naCacada: true, relevo: 0.5, arquivado: true,
  };
  const area = areaNova(tudo);
  for (const chave of Object.keys(tudo)) {
    assert.ok(chave in area, `areaNova engoliu o campo "${chave}"`);
  }
  assert.equal(area.npc, 'npc_1');
  assert.equal(area.naCacada, true);
  assert.equal(area.destino, 'd');
  assert.equal(area.item.nome, 'Item');
});

test('cenaNova também não engole o que o projeto usa', () => {
  const tudo = {
    id: 'c', nome: 'Cena', capa: 'capa', mapaDeOrigem: 'm',
    areas: [], luz: { tipo: 'noite', intensidade: 0.5 }, som: { id: 's' },
    criadaEm: 123,
    ponto: { mapaId: 'm', x: 10, y: 20 },
  };
  const cena = cenaNova(tudo);
  for (const chave of Object.keys(tudo)) {
    assert.ok(chave in cena, `cenaNova engoliu o campo "${chave}"`);
  }
  assert.equal(cena.ponto.x, 10);
  assert.equal(cena.luz.tipo, 'noite');
});
