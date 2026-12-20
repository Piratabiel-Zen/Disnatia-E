/**
 * A CAMADA DE PERSEGUIÇÃO
 *
 * Metade destes testes guarda PROIBIÇÕES, não funcionalidades. O pedido
 * nomeia quatro, e as quatro são do tipo que volta sozinha quando alguém
 * mexe no arquivo em seis meses achando que está melhorando:
 *
 *   sem relógio · sem perseguidor automático · sem dano, morte ou Pavor
 *   automáticos · nenhum efeito esconde a escolha
 *
 * Um teste que proíbe parece estranho até o dia em que ele acusa.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  FASES, ORDEM_DAS_FASES, EFEITO_DA_FASE, ROTAS,
  perseguicaoNova, comecar, trocarFase, avancarFase, reverterFase,
  pausar, retomar, encerrar, escolherRota,
  rotasLegiveis, sinalDaFase, areasAtivas, resultadoNarrativo, somDaFase,
} from '../src/features/cenas/perseguicao.mjs';
import { ehAmbiente, ehToque, coracao, COMECO_DO_CORACAO } from '../src/features/oneshot/som.mjs';

const fonte = readFileSync(
  new URL('../src/features/cenas/perseguicao.mjs', import.meta.url), 'utf8');
const semComentarios = fonte.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

/* ═══════════════ AS QUATRO PROIBIÇÕES ═══════════════ */

test('SEM RELÓGIO: nada neste arquivo avança a fase sozinho', () => {
  /* "Avanço manual apenas. Sem timer, sem IA de perseguidor." */
  assert.ok(!/setTimeout|setInterval|requestAnimationFrame/.test(semComentarios),
    'apareceu um relógio no arquivo da perseguição');
  assert.ok(!/Date\.now\(\)\s*[-+]/.test(semComentarios),
    'apareceu aritmética de tempo: o começo de uma contagem regressiva');
});

test('SEM PERSEGUIDOR AUTOMÁTICO: não há criatura com posição ou rota', () => {
  /* A coisa está onde o mestre disser que está. */
  assert.ok(!/\bperseguidor\b|\bcriatura\.|\bposicaoDaCoisa\b|\bmover/i.test(semComentarios),
    'apareceu algo que se move sozinho');
});

test('SEM DANO AUTOMÁTICO: esta camada nunca escreve numa ficha', () => {
  /* "Não aplique dano, morte ou Pavor automaticamente. Se o sistema já
     tiver Pavor, preserve a mecânica existente." */
  assert.ok(!/\bhp\b|\bdano\b|\bpavor\b|\bmorte\b|\bvida\b|ficha\./i.test(semComentarios),
    'a perseguição encostou em ficha, dano, vida ou Pavor');
  /* E nem tem Pavor próprio: se o sistema da mesa tem, é o dele que vale. */
  assert.ok(!Object.keys(EFEITO_DA_FASE[FASES.CACADA]).includes('pavor'));
});

test('O CUSTO DE CADA ROTA É DITO EM PALAVRAS, NÃO EM NÚMERO', () => {
  /* Um número aqui seria uma regra nova que ninguém pediu, e que
     conflitaria com o sistema de cada mesa. */
  for (const [id, rota] of Object.entries(ROTAS)) {
    assert.equal(typeof rota.custo, 'string', `${id} sem custo em palavras`);
    assert.ok(rota.custo.length > 10, `${id}: o custo precisa explicar, não rotular`);
    assert.ok(!/\d/.test(rota.custo), `${id}: apareceu número no custo (${rota.custo})`);
  }
});

test('NENHUM EFEITO ESCONDE A ESCOLHA: na caçada as três rotas são legíveis', () => {
  const correndo = trocarFase(comecar(perseguicaoNova('c')), FASES.CACADA);
  const rotas = rotasLegiveis(correndo).map(r => r.id);
  assert.deepEqual(rotas.sort(), ['esconder', 'fugir', 'ganhar-tempo']);
  for (const r of rotasLegiveis(correndo)) {
    assert.ok(r.nome && r.custo, `a rota ${r.id} precisa de nome e custo legíveis`);
  }
});

test('reduzir não é esconder: na caçada o que leva a algum lugar continua clicável', () => {
  /* Uma fase que desligasse tudo deixaria o jogador olhando uma imagem
     bonita sem nada para fazer — o oposto de urgência, que é impotência. */
  const cena = {
    areas: [
      { id: 'porta', acao: 'mapa' },
      { id: 'armario', acao: 'pegar' },
      { id: 'janela', acao: 'abrir' },
      { id: 'retrato', acao: 'olhar' },
      { id: 'bilhete', acao: 'olhar', naCacada: true },
    ],
  };
  const naCacada = areasAtivas(cena, trocarFase(comecar(perseguicaoNova()), FASES.CACADA))
    .map(a => a.id);
  assert.ok(naCacada.includes('porta'), 'a porta tem de responder');
  assert.ok(naCacada.includes('armario'), 'o armário também');
  assert.ok(naCacada.includes('janela'));
  assert.ok(!naCacada.includes('retrato'), 'ninguém lê um retrato com a maçaneta girando');
  assert.ok(naCacada.includes('bilhete'), 'mas o mestre pode marcar o que fica');
});

/* ═══════════════ AS FASES ═══════════════ */

test('a camada nasce desligada, na exploração', () => {
  const nova = perseguicaoNova('porta-do-quarto');
  assert.equal(nova.correndo, false);
  assert.equal(nova.fase, FASES.EXPLORACAO);
  assert.equal(nova.rotaEscolhida, '');
  assert.deepEqual(rotasLegiveis(nova), [], 'desligada não oferece rota nenhuma');
});

test('desligada, nenhuma troca de fase pega', () => {
  const nova = perseguicaoNova('c');
  assert.equal(trocarFase(nova, FASES.CACADA).fase, FASES.EXPLORACAO);
  assert.equal(avancarFase(nova).fase, FASES.EXPLORACAO);
});

test('as quatro fases andam na ordem do pedido', () => {
  assert.deepEqual([...ORDEM_DAS_FASES],
    ['exploracao', 'suspeita', 'cacada', 'rastro']);
  let e = comecar(perseguicaoNova('c'));
  for (const esperada of ORDEM_DAS_FASES.slice(1)) {
    e = avancarFase(e);
    assert.equal(e.fase, esperada);
  }
  assert.equal(avancarFase(e).fase, FASES.RASTRO, 'e para no fim, sem dar a volta');
});

test('o mestre pode pular direto para qualquer fase', () => {
  /* Nem toda cena passa pelas quatro: às vezes a coisa já chega caçando. */
  const e = trocarFase(comecar(perseguicaoNova('c')), FASES.CACADA);
  assert.equal(e.fase, FASES.CACADA);
  assert.equal(e.faseAnterior, FASES.EXPLORACAO);
});

test('fase inventada não entra', () => {
  const e = comecar(perseguicaoNova('c'));
  assert.equal(trocarFase(e, 'apocalipse').fase, FASES.EXPLORACAO);
  assert.equal(trocarFase(e, '').fase, FASES.EXPLORACAO);
});

test('na suspeita, o sinal é o silêncio — e ele vem escrito', () => {
  /* O pedido pede que na suspeita os passos no corredor PAREM. Uma
     mudança que só se ouve é uma mudança que metade da mesa não recebe:
     quem está sem som, no silencioso ou sem fone. */
  const e = trocarFase(comecar(perseguicaoNova('c')), FASES.SUSPEITA);
  assert.match(sinalDaFase(e), /passos/i);
  assert.match(sinalDaFase(e), /pararam/i);
  assert.equal(EFEITO_DA_FASE[FASES.SUSPEITA].ambiente, 'silencio');
  /* E nenhum toque: tocar 'passo' na suspeita seria tocar passos
     justamente na fase em que eles param. */
  assert.equal(EFEITO_DA_FASE[FASES.SUSPEITA].toque, '');
});

test('toda fase tem sinal em texto, não só som', () => {
  for (const fase of ORDEM_DAS_FASES) {
    const efeito = EFEITO_DA_FASE[fase];
    assert.ok(efeito.sinal && efeito.sinal.length > 5,
      `a fase ${fase} não tem sinal escrito`);
  }
});

test('na caçada, a maçaneta se move', () => {
  const e = trocarFase(comecar(perseguicaoNova('c')), FASES.CACADA);
  assert.match(sinalDaFase(e), /maçaneta/i);
});

/* ═══════════════ O SOM ═══════════════ */

test('o som de cada fase sai do vocabulário que a mesa já tem', () => {
  /* "Reutilizando o áudio existente." Quatro ambientes e cinco toques, em
     som.mjs, todos sintetizados. Inventar nome aqui exigiria um segundo
     motor de som para tocá-lo. */
  for (const fase of ORDEM_DAS_FASES) {
    const efeito = EFEITO_DA_FASE[fase];
    assert.ok(ehAmbiente(efeito.ambiente),
      `a fase ${fase} pede um ambiente que o motor não conhece: ${efeito.ambiente}`);
    if (efeito.toque) {
      assert.ok(ehToque(efeito.toque),
        `a fase ${fase} pede um toque que o motor não conhece: ${efeito.toque}`);
    }
  }
});

test('o coração entra na caçada e não antes', () => {
  /* Batendo a cena inteira ele vira ruído de fundo e, na hora de
     assustar, não assusta mais. O corte do motor é 0,55. */
  assert.ok(EFEITO_DA_FASE[FASES.CACADA].tensao > COMECO_DO_CORACAO,
    'a caçada precisa passar do corte do coração');
  assert.ok(EFEITO_DA_FASE[FASES.SUSPEITA].tensao < COMECO_DO_CORACAO,
    'a suspeita precisa ficar abaixo dele');
  assert.ok(coracao(EFEITO_DA_FASE[FASES.CACADA].tensao).batendo);
  assert.ok(!coracao(EFEITO_DA_FASE[FASES.SUSPEITA].tensao).batendo);
});

test('desligada ou silenciada, a camada não toca nada', () => {
  assert.equal(somDaFase(perseguicaoNova('c')).ligado, false);
  const correndo = trocarFase(comecar(perseguicaoNova('c')), FASES.CACADA);
  assert.equal(somDaFase(correndo, { silenciado: true }).ligado, false);
  assert.equal(somDaFase(correndo, { silenciado: true }).tensao, 0);
});

test('a cena pode ter ambiente próprio, e ele vale na exploração', () => {
  /* Um pátio na chuva não vira porão porque a camada ligou. Nas fases de
     aperto, quem manda é a fase. */
  const explorando = comecar(perseguicaoNova('c'));
  assert.equal(somDaFase(explorando, { ambienteDaCena: 'chuva' }).ambiente, 'chuva');
  const cacando = trocarFase(explorando, FASES.CACADA);
  assert.equal(somDaFase(cacando, { ambienteDaCena: 'chuva' }).ambiente, 'silencio');
});

test('pausado, o ambiente continua e o toque não', () => {
  /* A pausa é o mestre pensando, não a casa ficando quieta. Cortar o som
     avisaria a mesa de que alguém está mexendo nos controles. */
  const pausado = pausar(trocarFase(comecar(perseguicaoNova('c')), FASES.CACADA));
  const som = somDaFase(pausado);
  assert.equal(som.ligado, true);
  assert.equal(som.ambiente, 'silencio');
  assert.equal(som.toque, '', 'o toque não repete na pausa');
});

test('o carimbo do toque é o instante da troca de fase', () => {
  /* O motor descarta toque velho, então quem chega atrasado pega o
     ambiente que vale sem levar na cara a batida que já tocou. */
  const e = trocarFase(comecar(perseguicaoNova('c'), 1000), FASES.CACADA, 5000);
  assert.equal(somDaFase(e).tocadoEm, 5000);
});

/* ═══════════════ PAUSAR, REVERTER, ENCERRAR ═══════════════ */

test('pausar para os efeitos sem trocar de tela', () => {
  let e = trocarFase(comecar(perseguicaoNova('c')), FASES.CACADA);
  e = pausar(e);
  assert.equal(e.pausada, true);
  assert.equal(e.fase, FASES.CACADA, 'a fase continua a mesma');
  assert.equal(e.correndo, true, 'e a camada continua ligada');
  assert.deepEqual(rotasLegiveis(e), [],
    'pausada não oferece rota — ninguém diante de um botão que não responde');
  assert.match(sinalDaFase(e), /pausado/);
});

test('retomar devolve as rotas', () => {
  const e = retomar(pausar(trocarFase(comecar(perseguicaoNova('c')), FASES.CACADA)));
  assert.equal(e.pausada, false);
  assert.equal(rotasLegiveis(e).length, 3);
});

test('avançar sai da pausa: quem avança está retomando', () => {
  const e = avancarFase(pausar(trocarFase(comecar(perseguicaoNova('c')), FASES.SUSPEITA)));
  assert.equal(e.pausada, false);
  assert.equal(e.fase, FASES.CACADA);
});

test('reverter a fase NÃO desfaz a rota que a mesa escolheu', () => {
  /* "Reverter a fase não desfaz inventário, dados ou resultados." */
  let e = trocarFase(comecar(perseguicaoNova('c')), FASES.CACADA);
  e = escolherRota(e, 'fugir');
  assert.equal(e.rotaEscolhida, 'fugir');
  e = reverterFase(e);
  assert.equal(e.fase, FASES.EXPLORACAO, 'a fase voltou');
  assert.equal(e.rotaEscolhida, 'fugir', 'e a fuga continua tendo acontecido');
});

test('reverter guarda uma fase só, não um histórico', () => {
  /* Um histórico inteiro convida a desfazer a cena toda, e desfazer a cena
     toda é narrar de novo o que a mesa já viveu. */
  let e = comecar(perseguicaoNova('c'));
  e = avancarFase(e); e = avancarFase(e);
  assert.equal(e.fase, FASES.CACADA);
  e = reverterFase(e);
  assert.equal(e.fase, FASES.SUSPEITA);
  e = reverterFase(e);
  assert.equal(e.fase, FASES.SUSPEITA, 'não dá para voltar duas');
});

test('encerrar cessa os efeitos e devolve a interação normal', () => {
  const cena = { areas: [{ id: 'retrato', acao: 'olhar' }, { id: 'porta', acao: 'mapa' }] };
  let e = trocarFase(comecar(perseguicaoNova('c')), FASES.CACADA);
  assert.equal(areasAtivas(cena, e).length, 1, 'na caçada o retrato não responde');
  e = encerrar(e);
  assert.equal(e.correndo, false);
  assert.deepEqual(rotasLegiveis(e), []);
  assert.equal(areasAtivas(cena, e).length, 2, 'encerrada, a cena volta inteira');
});

test('encerrar NÃO apaga o resultado narrativo', () => {
  /* "Encerrar cessa os efeitos e devolve a interação normal sem apagar o
     resultado narrativo." A mesa fugiu pela janela, e isso aconteceu. */
  let e = escolherRota(trocarFase(comecar(perseguicaoNova('c')), FASES.CACADA), 'esconder');
  e = encerrar(e);
  assert.equal(e.rotaEscolhida, 'esconder');
  assert.match(resultadoNarrativo(e), /Esconder-se/);
});

/* ═══════════════ A ESCOLHA DA ROTA ═══════════════ */

test('só dá para escolher rota na caçada, e só com a camada correndo', () => {
  const explorando = comecar(perseguicaoNova('c'));
  assert.equal(escolherRota(explorando, 'fugir').rotaEscolhida, '',
    'não há de quem fugir na exploração');
  const pausado = pausar(trocarFase(comecar(perseguicaoNova('c')), FASES.CACADA));
  assert.equal(escolherRota(pausado, 'fugir').rotaEscolhida, '');
  const desligado = perseguicaoNova('c');
  assert.equal(escolherRota(desligado, 'fugir').rotaEscolhida, '');
});

test('rota inventada não entra', () => {
  const e = trocarFase(comecar(perseguicaoNova('c')), FASES.CACADA);
  assert.equal(escolherRota(e, 'voar').rotaEscolhida, '');
  assert.equal(escolherRota(e, '').rotaEscolhida, '');
});

test('escolher de novo troca a rota, porque a mesa muda de ideia', () => {
  let e = trocarFase(comecar(perseguicaoNova('c')), FASES.CACADA);
  e = escolherRota(e, 'fugir');
  e = escolherRota(e, 'ganhar-tempo');
  assert.equal(e.rotaEscolhida, 'ganhar-tempo');
});

test('sem rota escolhida, não há resultado inventado', () => {
  assert.equal(resultadoNarrativo(perseguicaoNova('c')), '');
  assert.equal(resultadoNarrativo({ rotaEscolhida: 'voar' }), '');
});
