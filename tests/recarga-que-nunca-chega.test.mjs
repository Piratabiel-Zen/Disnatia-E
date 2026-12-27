/**
 * A HABILIDADE QUE FICAVA TRANCADA PARA SEMPRE
 *
 * Usar uma habilidade gravava `cooldowns[id] = N` na ficha e a trancava atrás
 * de "Faltam N rodadas", com um botão −1. Só que rodada não existe mais neste
 * site: o console de combate foi retirado, `config/combat.active` só é ligado
 * dentro de `nextTurn`, e os dois botões que chamariam `nextTurn` ficam
 * desabilitados enquanto o combate não estiver ativo. Não há caminho na
 * interface para iniciar combate — logo, a rodada nunca chegava. A habilidade
 * ficava presa até alguém clicar −1 à mão, uma vez por rodada prometida.
 *
 * O que estes testes guardam é a GARANTIA, não o desenho do botão:
 *
 *   1. usar uma habilidade nunca deixa a ficha num estado em que ela não
 *      possa ser usada de novo;
 *   2. a recarga que o motor morto já gravou em fichas de verdade não tranca
 *      mais nada — e também não é apagada do banco;
 *   3. a única trava que sobra é o Vigor Cósmico, que destrava sozinha porque
 *      o Vigor é editável na própria ficha.
 *
 * O caso 2 é o que mais importa na prática: as fichas da mesa do Gabriel
 * CHEGAM com recargas gravadas. Um conserto que só parasse de escrever
 * deixaria essas fichas presas do mesmo jeito.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { semComentarios } from './ajuda/semComentarios.mjs';
import { custoDaHabilidade, fichaDepoisDoUso, temVigorPara } from '../src/adventure/usoDeHabilidade.mjs';
import { abilityAvailability } from '../src/adventure/playerPreferences.mjs';

const fonte = caminho => readFileSync(new URL(caminho, import.meta.url), 'utf8');

test('usar uma habilidade com recarga escrita não tranca a habilidade', () => {
  const chamas = { id: 'chamas', custo: 2, cooldown: '4 rodadas' };
  const ficha = { vigos: 5, cooldowns: {} };

  const depois = fichaDepoisDoUso(ficha, chamas);

  assert.equal(depois.vigos, 3, 'o Vigor é o que o uso cobra');
  assert.equal(temVigorPara(depois, chamas), true, 'ficou trancada esperando rodada');
  assert.equal(abilityAvailability(chamas, depois), '', 'a barra de ações negou o segundo uso');
  assert.deepEqual(depois.cooldowns, {}, 'nasceu um contador de rodadas novo');
});

test('a recarga que o motor morto deixou gravada não tranca mais nada', () => {
  const chamas = { id: 'chamas', custo: 2, cooldown: '4 rodadas' };
  const presa = { vigos: 5, cooldowns: { chamas: 3 } };

  assert.equal(temVigorPara(presa, chamas), true);
  assert.equal(abilityAvailability(chamas, presa), '', 'a ficha antiga continua presa');

  // E o número continua gravado: nada sai do banco, nunca.
  assert.deepEqual(fichaDepoisDoUso(presa, chamas).cooldowns, { chamas: 3 });
});

test('nenhuma recarga escrita nas habilidades do jogo tranca o seu dono', () => {
  // As recargas reais da Dinastia E, lidas do próprio arquivo de dados: são
  // elas que provam por que contar em tempo real não servia. "1 vez por
  // combate" e "A cada 2 ataques recebidos" não viram segundos.
  const dados = fonte('../src/data/gameData.jsx');
  const recargas = [...dados.matchAll(/"cooldown":\s*"([^"]+)"/g)].map(par => par[1]);
  assert.ok(recargas.length > 10, 'não achei as recargas do jogo — o arquivo de dados mudou de forma');

  for (const texto of recargas) {
    const habilidade = { id: 'alvo', custo: 2, cooldown: texto };
    const depois = fichaDepoisDoUso({ vigos: 5, cooldowns: {} }, habilidade);
    assert.equal(temVigorPara(depois, habilidade), true, `"${texto}" trancou a habilidade`);
    assert.equal(abilityAvailability(habilidade, depois), '', `"${texto}" barrou o uso seguinte`);
  }
});

test('o Vigor é a única trava, e ela destrava sozinha', () => {
  const golpe = { id: 'golpe', custo: 3 };
  const cansado = { vigos: 2 };

  assert.equal(temVigorPara(cansado, golpe), false);
  assert.equal(abilityAvailability(golpe, cansado), 'VC insuficiente');
  // Sem Vigor, o uso não cobra nada: a ficha volta igual.
  assert.deepEqual(fichaDepoisDoUso(cansado, golpe), cansado);

  // Um ponto de Vigor a mais e a habilidade está liberada — sem rodada,
  // sem botão escondido, sem esperar ninguém.
  assert.equal(temVigorPara({ vigos: 3 }, golpe), true);
  assert.equal(abilityAvailability(golpe, { vigos: 3 }), '');
});

test('custo lê os dois nomes e ignora lixo', () => {
  assert.equal(custoDaHabilidade({ custo: 3 }), 3);
  assert.equal(custoDaHabilidade({ cost: 2 }), 2);
  assert.equal(custoDaHabilidade({ custo: 'três' }), 0);
  assert.equal(custoDaHabilidade({ custo: -4 }), 0);
  assert.equal(custoDaHabilidade(null), 0);
  // Habilidade sem custo é sempre usável.
  assert.equal(temVigorPara({ vigos: 0 }, { custo: 0 }), true);
});

test('a ficha não promete mais recarga automática de Vigor', () => {
  // "+2 por turno" vinha do mesmo motor morto: quem daria os 2 era o avanço
  // de turno. A regra continua nas Regras; no painel ela parecia automática.
  const ficha = semComentarios(fonte('../src/features/sheets/SheetComponents.jsx'));
  assert.ok(!/\+2 por turno/.test(ficha), 'a promessa de recarga por turno voltou para a ficha');
});
