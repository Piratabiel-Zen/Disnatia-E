/**
 * COPIAR SEM ESTRAGAR O ORIGINAL
 *
 * O critério de aceite, palavra por palavra: "copiar um mapa pronto e
 * mudar iluminação e NPC numa mesa não muda nem outra mesa nem o modelo".
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  copiarCena, compartilhamObjeto, luzAjustada, LUZES,
  oQueSoltar, oQueFalta, ACOES_DISPONIVEIS, cenaDoPatio, ARTE_DO_PATIO,
} from '../src/features/cenas/biblioteca.mjs';
import { cenaNova, areaNova, ACOES, PUBLICO } from '../src/features/cenas/cena.mjs';
import { cenaDaPortaDoPorao, MODELOS } from '../src/features/cenas/portaDoPorao.mjs';
import { cenaDaPortaDoQuarto } from '../src/features/cenas/portaDoQuarto.mjs';
import {
  FASES, areasAtivas, comecar, perseguicaoNova, trocarFase,
} from '../src/features/cenas/perseguicao.mjs';

const original = () => cenaNova({
  id: 'modelo',
  nome: 'A porta do porão',
  luz: { tipo: 'vela', intensidade: 0.8 },
  ponto: { mapaId: 'mapa-a', x: 42, y: 58 },
  areas: [
    areaNova({ id: 'amuleto', acao: ACOES.PEGAR, item: { nome: 'Amuleto' },
      publicoDoResultado: { quem: PUBLICO.ESCOLHIDOS, uids: ['haru'] } }),
    areaNova({ id: 'porta', acao: ACOES.OLHAR, texto: 'Cede um palmo.' }),
  ],
});

test('a cópia não compartilha nenhum objeto com o original', () => {
  /* A armadilha é `{...cena}`: copia a cena e compartilha o array de
     áreas. Em JavaScript isso não dá erro — dá um bug que só aparece
     quando alguém abre a outra mesa. */
  const a = original();
  const b = copiarCena(a);
  assert.equal(compartilhamObjeto(a, b), false);
  assert.notEqual(a.areas, b.areas);
  assert.notEqual(a.areas[0].item, b.areas[0].item);
  assert.notEqual(a.luz, b.luz);
});

test('mudar a luz da cópia não muda a do original', () => {
  const a = original();
  const b = copiarCena(a);
  b.luz = luzAjustada(b.luz, { tipo: 'dia', intensidade: 1 });
  assert.equal(a.luz.tipo, 'vela', 'o original ficou como estava');
  assert.equal(a.luz.intensidade, 0.8);
  assert.equal(b.luz.tipo, 'dia');
});

test('mudar uma área da cópia não muda a do original', () => {
  const a = original();
  const b = copiarCena(a);
  b.areas[0].item.nome = 'Outra coisa';
  b.areas[1].texto = 'Texto novo';
  assert.equal(a.areas[0].item.nome, 'Amuleto');
  assert.equal(a.areas[1].texto, 'Cede um palmo.');
});

test('a cópia ganha ids novos, senão grava por cima do original', () => {
  const a = original();
  const b = copiarCena(a);
  assert.notEqual(b.id, a.id);
  assert.equal(b.copiadaDe, 'modelo', 'mas lembra de onde veio');
  for (let i = 0; i < a.areas.length; i++) {
    assert.notEqual(b.areas[i].id, a.areas[i].id);
    assert.equal(b.areas[i].copiadaDe, a.areas[i].id);
  }
});

test('a cópia nasce com o segredo fechado', () => {
  /* Uma área liberada para o Haru, copiada para a mesa do primo, chegaria
     liberada para um uid que não é membro de lá. Não vaza — a regra exige
     ser membro —, mas deixa uma permissão que ninguém pediu. */
  const b = copiarCena(original());
  assert.equal(b.areas[0].publicoDoResultado.quem, PUBLICO.NINGUEM);
  assert.deepEqual(b.areas[0].publicoDoResultado.uids, []);
  assert.ok(!JSON.stringify(b).includes('haru'), 'nenhum uid da mesa antiga sobrou');
});

test('a cópia não leva o ponto do mapa da outra mesa', () => {
  const b = copiarCena(original(), { paraMesa: 'mesa-b' });
  assert.equal(b.ponto, null, '42%/58% de outro mapa cai num lugar sem sentido');
  assert.equal(b.mapaDeOrigem, null);
});

test('duas cópias do mesmo modelo não colidem entre si', () => {
  const a = original();
  const [x, y] = [copiarCena(a), copiarCena(a)];
  assert.notEqual(x.id, y.id);
  assert.notEqual(x.areas[0].id, y.areas[0].id);
  /* E mexer numa não mexe na outra. */
  x.areas[0].nome = 'Mudado';
  assert.notEqual(y.areas[0].nome, 'Mudado');
});

test('copiar o modelo de verdade também não o estraga', () => {
  /* O mesmo teste contra a cena real que o mestre vai copiar, não só
     contra uma montada para o teste. */
  const modelo = cenaDaPortaDoPorao({});
  const antes = JSON.stringify(modelo);
  const copia = copiarCena(modelo, { nome: 'Porão do primo' });
  copia.luz.tipo = 'dia';
  copia.areas[0].texto = 'outra coisa';
  assert.equal(JSON.stringify(modelo), antes, 'o modelo não mudou um caractere');
  assert.equal(copia.nome, 'Porão do primo');
});

/* ═══════════════ A LUZ ═══════════════ */

test('a luz aceita só os três tipos e a intensidade fica entre 0 e 1', () => {
  assert.equal(luzAjustada({}, { tipo: 'discoteca' }).tipo, 'dia');
  assert.equal(luzAjustada({}, { intensidade: 7 }).intensidade, 1);
  assert.equal(luzAjustada({}, { intensidade: -3 }).intensidade, 0);
  assert.equal(luzAjustada({}, { intensidade: '0.5' }).intensidade, 0.5);
  for (const tipo of LUZES) assert.equal(luzAjustada({}, { tipo }).tipo, tipo);
});

/* ═══════════════ SOLTAR RECURSOS ═══════════════ */

test('trocar de cena solta a arte e para o som da que saiu', () => {
  const sai = { id: 'porao', arteId: 'arte-a', som: { id: 'gotejar' } };
  const entra = { id: 'patio', arteId: 'arte-b' };
  const soltar = oQueSoltar({ cenaQueSai: sai, cenaQueEntra: entra });
  assert.deepEqual(soltar.arte, ['porao']);
  assert.deepEqual(soltar.som, ['gotejar']);
  assert.ok(soltar.assinaturas.length, 'e a assinatura da arte também sai');
});

test('duas cenas no mesmo cenário não rebaixam a arte à toa', () => {
  const soltar = oQueSoltar({
    cenaQueSai: { id: 'a', arteId: 'mesma' },
    cenaQueEntra: { id: 'b', arteId: 'mesma' },
  });
  assert.deepEqual(soltar.arte, [], 'a imagem fica: é a mesma');
});

test('mas o som para sempre, mesmo sendo o mesmo som', () => {
  /* Som que recomeça junto com a cena nova soa certo. Som que continua de
     uma cena que já acabou soa como defeito. */
  const soltar = oQueSoltar({
    cenaQueSai: { id: 'a', arteId: 'mesma', som: { id: 'chuva' } },
    cenaQueEntra: { id: 'b', arteId: 'mesma', som: { id: 'chuva' } },
  });
  assert.deepEqual(soltar.som, ['chuva']);
});

test('reabrir a mesma cena não solta nada', () => {
  const cena = { id: 'a', arteId: 'x', som: { id: 's' } };
  assert.deepEqual(oQueSoltar({ cenaQueSai: cena, cenaQueEntra: cena }).som, []);
  assert.deepEqual(oQueSoltar({ cenaQueSai: null, cenaQueEntra: cena }).arte, []);
});

/* ═══════════════ O QUE FALTA NA ÁREA ═══════════════ */

test('o editor sabe dizer o que falta em vez de publicar uma cena morta', () => {
  assert.deepEqual(oQueFalta(areaNova({ acao: ACOES.OLHAR, texto: '' })), ['texto']);
  assert.deepEqual(oQueFalta(areaNova({ acao: ACOES.OLHAR, texto: 'tem' })), []);
  assert.deepEqual(oQueFalta(areaNova({ acao: ACOES.ABRIR_CENA })), ['destino']);
  const semItem = oQueFalta(areaNova({ acao: ACOES.PEGAR }));
  assert.ok(semItem.includes('item'));
});

test('área de pegar com resultado em "ninguém" conta como incompleta', () => {
  /* Senão o mestre publica um item que ninguém pode pegar e passa a
     sessão achando que é bug. */
  const area = areaNova({
    acao: ACOES.PEGAR, item: { nome: 'x' },
    publicoDoResultado: { quem: PUBLICO.NINGUEM, uids: [] },
  });
  assert.ok(oQueFalta(area).includes('publicoDoResultado'));
});

test('todas as ações do editor existem na lista', () => {
  const ids = ACOES_DISPONIVEIS.map(a => a.id);
  for (const acao of Object.values(ACOES)) {
    assert.ok(ids.includes(acao), `a ação ${acao} não está na lista do editor`);
  }
});

/* ═══════════════ O MODELO DE FORA ═══════════════ */

test('o segundo modelo é um exterior e está marcado como provisório', () => {
  const patio = cenaDoPatio({});
  assert.ok(patio.areas.length >= 3);
  assert.match(ARTE_DO_PATIO.autoria, /provisório/i);
  assert.equal(ARTE_DO_PATIO.largura, 1600);
  /* Desenho nosso: SVG embutido, nenhum pedido de rede e nenhum ativo de
     terceiros. */
  assert.ok(ARTE_DO_PATIO.url.startsWith('data:image/svg+xml'));
});

test('as áreas dos dois modelos cabem dentro da imagem', () => {
  for (const cena of [cenaDaPortaDoPorao({}), cenaDoPatio({})]) {
    for (const area of cena.areas) {
      assert.ok(area.x >= 0 && area.x + area.largura <= 100,
        `${cena.nome}/${area.id}: x fora da imagem`);
      assert.ok(area.y >= 0 && area.y + area.altura <= 100,
        `${cena.nome}/${area.id}: y fora da imagem`);
    }
  }
});

/* ═══════════════ OS TRÊS MODELOS ═══════════════ */

test('são três modelos: um interior, um exterior e o quarto da perseguição', () => {
  /* "Comece com poucos modelos (...) incluindo um interior e um exterior,
     sem depender de dois pacotes enormes por sistema." */
  const ids = MODELOS.map(m => m.id);
  assert.deepEqual(ids, ['porta-do-porao', 'patio-do-poco', 'porta-do-quarto']);
  for (const m of MODELOS) {
    assert.ok(m.nome && m.resumo && typeof m.montar === 'function', `${m.id} incompleto`);
    assert.match(m.arte.autoria, /provis[óo]rio|demonstrativo/i,
      `${m.id}: a arte precisa se identificar como provisória`);
    assert.ok(m.arte.url.startsWith('data:image/svg+xml'),
      `${m.id}: desenho nosso, embutido, sem pedido de rede`);
  }
});

test('a porta do quarto tem os quatro pontos que o pedido nomeia', () => {
  const quarto = cenaDaPortaDoQuarto({});
  const ids = quarto.areas.map(a => a.id);
  for (const ponto of ['gaveta', 'janela', 'porta', 'armario']) {
    assert.ok(ids.includes(ponto), `falta ${ponto}`);
  }
});

test('na caçada só a gaveta sai — reduzir não é esconder', () => {
  /* Os três pontos que levam a uma rota continuam apertáveis; o que era só
     leitura sai. Uma fase que desligasse tudo deixaria o jogador olhando
     uma imagem bonita sem nada para fazer. */
  const quarto = cenaDaPortaDoQuarto({});
  const naCacada = areasAtivas(quarto, trocarFase(comecar(perseguicaoNova()), FASES.CACADA))
    .map(a => a.id);
  assert.ok(!naCacada.includes('gaveta'), 'ninguém revira gaveta com a maçaneta girando');
  for (const fica of ['janela', 'armario', 'porta']) {
    assert.ok(naCacada.includes(fica), `${fica} tem de continuar respondendo`);
  }
});

test('as áreas do quarto cabem dentro da imagem', () => {
  for (const area of cenaDaPortaDoQuarto({}).areas) {
    assert.ok(area.x >= 0 && area.x + area.largura <= 100, `${area.id}: x fora`);
    assert.ok(area.y >= 0 && area.y + area.altura <= 100, `${area.id}: y fora`);
  }
});
