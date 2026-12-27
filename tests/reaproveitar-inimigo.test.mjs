/**
 * REAPROVEITAR INIMIGO
 *
 * Três capangas do mesmo tipo não podem custar o formulário inteiro três
 * vezes; a mesma criatura não pode ser digitada em `enemies` e em
 * `bestiario`; e o teto de 15 fichas não pode ser um botão que não faz
 * nada.
 *
 * O que estes testes provam de verdade, e não a forma do código:
 *  - a cópia não compartilha objeto nenhum com o original;
 *  - a cópia NÃO leva o que pertence à luta passada;
 *  - inimigo sem `bestiarioId` continua exatamente como hoje;
 *  - o que é resolvido para a TELA nunca vira o que se grava no banco.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  copiarInimigo, nomeDaCopia, hpCheio, vigorCheio, CAMPOS_DE_ESTADO,
  inimigoResolvido, herdadoAgora, comSobrescrito, voltarASeguir,
  vincularAoBestiario, desvincularDoBestiario, inimigoDoBestiario,
  ameacaEquivalente, CAMPOS_HERDADOS,
  estadoDoLimite, LIMITE_DE_INIMIGOS,
} from '../src/features/inimigos/reaproveitarInimigo.mjs';
import { compartilhamObjeto } from '../src/features/cenas/biblioteca.mjs';
import { camposQueMudaram } from '../src/features/sheets/camposQueMudaram.mjs';

/* Um capanga como a tela grava: espancado, envenenado, com recarga
   correndo e uma relíquia na mão. */
const capanga = () => ({
  id: 'inimigo_a',
  nome: 'Capanga', tipo: 'Humano', classe: 'bruto', nivel: 4, perigo: 'Alto',
  hp: 4, hp_max: 30, hp_bonus: 5, vigos: 1, vigos_max: 8, alcance: '2m',
  forca: 6, agilidade: 3, durabilidade: 5, inteligencia: 1, percepcao: 2, sorte: 0,
  foto: 'data:image/jpeg;base64,AAAA', notas: 'Faca enferrujada', lore: 'Serve ao porto.',
  habilidades: [
    { id: 'enemy_ab_1', nome: 'Corte Abissal', dano: '1D8 + Força', custo: 2, cooldown: '3 rodadas', tipoHab: 'especial', descricao: 'Abre a guarda.' },
    { id: 'enemy_ab_2', nome: 'Investida', dano: '1D6', custo: 1, cooldown: '—', tipoHab: 'normal', descricao: '' },
  ],
  cooldowns: { enemy_ab_1: 3 },
  status: { envenenado: true, sangrando: 2 },
  artefato_id: 'artefato-2',
});

/* ─────────────── 1. A CÓPIA ─────────────── */

test('a cópia não compartilha nenhum objeto com o original', () => {
  /* `{...inimigo}` compartilha o array `habilidades`: mudar o dano da
     habilidade do capanga 2 mudaria a do capanga 1.

     ATENÇÃO, e isto é o que a quebra proposital ensinou: com a ficha
     EXATAMENTE como ela está hoje, trocar `copiaFunda` por `{...original}`
     passava neste teste. Não porque a cópia rasa seja segura, mas porque
     por acaso todo campo de objeto da ficha é refeito logo abaixo —
     `habilidades` no `.map`, `cooldowns` e `status` zerados. Bastava um
     campo de objeto novo para o defeito voltar invisível. `sobrescritos`
     é esse campo, e ele já existe: por isso ele entra no teste. */
  const a = { ...capanga(), sobrescritos: { nivel: true } };
  const b = copiarInimigo(a, { nomesExistentes: [a.nome] });
  assert.equal(compartilhamObjeto(a, b), false);
  assert.notEqual(a.habilidades, b.habilidades);
  assert.notEqual(a.habilidades[0], b.habilidades[0]);
  assert.notEqual(a.status, b.status);
  assert.notEqual(a.sobrescritos, b.sobrescritos);
  b.sobrescritos.nome = true;
  assert.equal(a.sobrescritos.nome, undefined, 'marcar na cópia não marca no original');
});

test('mexer na cópia não muda o original', () => {
  const a = capanga();
  const b = copiarInimigo(a, { nomesExistentes: [a.nome] });
  b.habilidades[0].dano = '2D12';
  b.habilidades[0].descricao = 'Outra coisa';
  b.notas = 'Outra faca';
  assert.equal(a.habilidades[0].dano, '1D8 + Força');
  assert.equal(a.habilidades[0].descricao, 'Abre a guarda.');
  assert.equal(a.notas, 'Faca enferrujada');
});

test('a cópia traz o trabalho: habilidades, atributos, classe e lore', () => {
  /* É para isto que o botão existe. Se a cópia viesse vazia destes
     campos, o Mestre digitaria tudo de novo do mesmo jeito. */
  const a = capanga();
  const b = copiarInimigo(a, { nomesExistentes: [a.nome] });
  assert.equal(b.habilidades.length, 2);
  assert.equal(b.habilidades[0].nome, 'Corte Abissal');
  assert.equal(b.habilidades[0].custo, 2);
  assert.equal(b.habilidades[0].cooldown, '3 rodadas');
  assert.equal(b.habilidades[0].descricao, 'Abre a guarda.');
  assert.equal(b.habilidades[1].dano, '1D6');
  assert.equal(b.classe, 'bruto');
  assert.equal(b.nivel, 4);
  assert.equal(b.forca, 6);
  assert.equal(b.alcance, '2m');
  assert.equal(b.lore, 'Serve ao porto.');
  assert.equal(b.hp_max, 30);
  assert.equal(b.hp_bonus, 5);
  assert.equal(b.vigos_max, 8);
});

test('a cópia NÃO leva o estado da luta passada', () => {
  /* Esta é a lista do "público herdado" daqui: HP ferido, vigor gasto,
     recarga correndo, veneno e a relíquia única. */
  const a = capanga();
  const b = copiarInimigo(a, { nomesExistentes: [a.nome] });
  assert.equal(b.hp, 35, 'nasce com o HP cheio: 30 de base mais 5 de bônus');
  assert.equal(b.vigos, 8, 'nasce com o vigor cheio');
  assert.deepEqual(b.cooldowns, {}, 'recarga é de quem usou; a cópia não usou');
  assert.deepEqual(b.status, {}, 'veneno e sangramento são da luta');
  assert.equal(b.artefato_id, '', 'artefato é relíquia única e não se duplica sozinho');
  for (const campo of CAMPOS_DE_ESTADO) {
    assert.notDeepEqual(b[campo], a[campo], `${campo} não pode vir igual ao original ferido`);
  }
});

test('ficha e habilidades ganham id novo, e o cooldown não cai na habilidade errada', () => {
  /* Id repetido não é cópia, é gravação por cima. E os cooldowns são
     indexados por id de habilidade: id repetido faria a recarga de um
     capanga aparecer no outro. */
  const a = capanga();
  const b = copiarInimigo(a, { nomesExistentes: [a.nome] });
  assert.notEqual(String(b.id), String(a.id));
  assert.equal(String(b.copiadoDe), 'inimigo_a');
  const idsA = a.habilidades.map(h => String(h.id));
  for (const hab of b.habilidades) {
    assert.ok(!idsA.includes(String(hab.id)), 'habilidade copiada precisa de id próprio');
  }
  assert.equal(new Set(b.habilidades.map(h => String(h.id))).size, 2, 'ids distintos entre si');
  assert.equal(String(b.habilidades[0].copiadaDe), 'enemy_ab_1');
});

test('o nome numera sozinho, e numera de novo sobre a cópia', () => {
  assert.equal(nomeDaCopia('Capanga', ['Capanga']), 'Capanga (2)');
  assert.equal(nomeDaCopia('Capanga', ['Capanga', 'Capanga (2)']), 'Capanga (3)');
  assert.equal(nomeDaCopia('Capanga (2)', ['Capanga', 'Capanga (2)']), 'Capanga (3)');
  assert.equal(nomeDaCopia('Capanga', ['capanga (2)']), 'Capanga (3)', 'não repete por causa de maiúscula');
  assert.equal(nomeDaCopia('', []), 'Inimigo (2)');
  assert.equal(copiarInimigo(capanga(), { nome: 'Chefe do porto' }).nome, 'Chefe do porto');
});

test('cópia de ficha sem nada preenchido não explode', () => {
  const b = copiarInimigo({ id: 1 });
  assert.equal(b.hp, hpCheio(b));
  assert.equal(b.vigos, vigorCheio(b));
  assert.deepEqual(b.habilidades, []);
  assert.ok(String(b.id).length > 1);
});

/* ─────────────── 2. O VÍNCULO COM O BESTIÁRIO ─────────────── */

const criatura = () => ({
  id: 'besta_1', nome: 'Besta das Sombras', tipo: 'Aberração', nivel: 12,
  foto: 'data:image/jpeg;base64,BBBB', descricao: 'Caça pelo cheiro.',
  nivelAmeaca: 'Supremo',
});

test('inimigo sem bestiarioId continua exatamente como hoje', () => {
  /* Nenhum dado existente se move. Esta é a garantia de que a mudança
     não quebra nenhuma das fichas antigas. */
  const a = capanga();
  assert.equal(inimigoResolvido(a, criatura()), a, 'devolve a mesma ficha, sem cópia nem campo novo');
  assert.equal(inimigoResolvido(a, null), a);
  assert.equal(herdadoAgora(a, criatura(), 'nome'), false);
});

test('vinculado, nome, tipo, nível e foto vêm do bestiário', () => {
  const a = vincularAoBestiario({ ...capanga(), nome: 'Nome velho' }, criatura());
  const visao = inimigoResolvido(a, criatura());
  assert.equal(visao.nome, 'Besta das Sombras');
  assert.equal(visao.tipo, 'Aberração');
  assert.equal(visao.nivel, 12);
  assert.equal(visao.foto, 'data:image/jpeg;base64,BBBB');
  assert.deepEqual(visao.camposHerdados, CAMPOS_HERDADOS);
});

test('a ficha ACOMPANHA a criatura quando ela muda depois', () => {
  /* A decisão, escrita no módulo: acompanha. Congelar devolveria a
     divergência que o vínculo existe para acabar. */
  const a = vincularAoBestiario(capanga(), criatura());
  const depois = { ...criatura(), nome: 'Besta das Sombras Maior', foto: 'data:image/jpeg;base64,CCCC' };
  const visao = inimigoResolvido(a, depois);
  assert.equal(visao.nome, 'Besta das Sombras Maior');
  assert.equal(visao.foto, 'data:image/jpeg;base64,CCCC');
});

test('campo editado na ficha para de seguir o bestiário, e só ele', () => {
  /* "Besta das Sombras (ferida)", nível 3 de uma criatura catalogada no
     12: o nível mexe em mecânica, então precisa poder divergir. */
  let a = vincularAoBestiario(capanga(), criatura());
  a = comSobrescrito(a, 'nivel', 3);
  const visao = inimigoResolvido(a, criatura());
  assert.equal(visao.nivel, 3, 'o nível sobrescrito é o da ficha');
  assert.equal(visao.nome, 'Besta das Sombras', 'os outros campos continuam seguindo');
  assert.equal(herdadoAgora(a, criatura(), 'nivel'), false);
  assert.equal(herdadoAgora(a, criatura(), 'nome'), true);

  const voltou = voltarASeguir(a, 'nivel');
  assert.equal(inimigoResolvido(voltou, criatura()).nivel, 12);
});

test('o que é resolvido para a tela nunca vira gravação', () => {
  /* A armadilha do listener que grava de volta o que acabou de ler. Se
     a visão resolvida fosse salva, nome, tipo, nível e foto da criatura
     seriam copiados para dentro do inimigo — e a duplicação voltaria
     sozinha, inclusive os bytes da foto. */
  const a = vincularAoBestiario({ ...capanga(), nome: '', tipo: '', foto: '' }, criatura());
  const visao = inimigoResolvido(a, criatura());
  const patch = camposQueMudaram(a, { ...a, notas: 'Chegou com dois' });
  assert.deepEqual(Object.keys(patch), ['notas'], 'editar as notas grava só as notas');
  assert.ok(!('foto' in patch) && !('nome' in patch));
  assert.notEqual(visao.foto, a.foto, 'a visão mostra a foto da criatura');
  assert.equal(a.foto, '', 'o documento do inimigo continua sem foto');
});

test('ficha nova a partir do bestiário não guarda foto própria', () => {
  /* É aqui que a foto deixa de ser comprimida e guardada duas vezes. */
  const nova = inimigoDoBestiario(criatura(), { id: 9, nome: '', tipo: '', foto: '', perigo: 'Médio', nivel: 1 });
  assert.equal(nova.foto, '');
  assert.equal(nova.nome, '');
  assert.equal(nova.bestiarioId, 'besta_1');
  assert.equal(nova.perigo, 'Extremo', 'Supremo do bestiário cai em Extremo na ficha');
  const visao = inimigoResolvido(nova, criatura());
  assert.equal(visao.nome, 'Besta das Sombras');
  assert.equal(visao.foto, 'data:image/jpeg;base64,BBBB');
});

test('as duas escalas de ameaça se encontram sem mudar dado gravado', () => {
  assert.equal(ameacaEquivalente('Baixo'), 'Baixo');
  assert.equal(ameacaEquivalente('Alto'), 'Alto');
  assert.equal(ameacaEquivalente('Supremo'), 'Extremo');
  assert.equal(ameacaEquivalente('Catastrófico'), 'Extremo');
  assert.equal(ameacaEquivalente('inventado'), '', 'valor desconhecido não vira palpite');
});

test('desvincular mantém na tela o que a ficha estava mostrando', () => {
  /* Soltar a ficha não pode esvaziar o nome e a foto dela. */
  const a = vincularAoBestiario({ ...capanga(), nome: '', foto: '' }, criatura());
  const solta = desvincularDoBestiario(a, criatura());
  assert.equal(solta.bestiarioId, null);
  assert.equal(solta.nome, 'Besta das Sombras');
  assert.equal(solta.foto, 'data:image/jpeg;base64,BBBB');
  assert.equal(inimigoResolvido(solta, criatura()).nome, 'Besta das Sombras');
});

test('criatura apagada do bestiário não apaga a ficha do inimigo', () => {
  /* O `get()` que falta: sem a criatura carregada, a ficha desenha o que
     tem. Nada de tela em branco por causa de um id que não resolve. */
  const a = vincularAoBestiario(capanga(), criatura());
  const visao = inimigoResolvido(a, undefined);
  assert.equal(visao.nome, 'Capanga');
  assert.equal(visao.nivel, 4);
});

test('vínculo errado não é aplicado', () => {
  const a = vincularAoBestiario(capanga(), criatura());
  const outra = { ...criatura(), id: 'besta_outra', nome: 'Outra coisa' };
  assert.equal(inimigoResolvido(a, outra).nome, 'Capanga', 'criatura de outro id não entra');
});

test('campo vazio no bestiário não apaga o que a ficha tem', () => {
  const a = vincularAoBestiario(capanga(), criatura());
  const semFoto = { ...criatura(), foto: '', tipo: null };
  const visao = inimigoResolvido(a, semFoto);
  assert.equal(visao.foto, 'data:image/jpeg;base64,AAAA');
  assert.equal(visao.tipo, 'Humano');
});

test('a cópia leva o vínculo junto, e não a foto', () => {
  const a = vincularAoBestiario({ ...capanga(), foto: '' }, criatura());
  const b = copiarInimigo(a, { nomeBase: 'Besta das Sombras', nomesExistentes: ['Besta das Sombras'] });
  assert.equal(b.bestiarioId, 'besta_1', 'continua vinculada');
  assert.equal(b.foto, '', 'a cópia não duplica a foto: ela vem do bestiário');
  assert.equal(inimigoResolvido(b, criatura()).tipo, 'Aberração', 'tipo e nível continuam vindo de lá');
});

test('duplicar ficha vinculada dá nomes que se distinguem na tira', () => {
  /* Sem isto, três capangas vinculados à mesma criatura apareciam com o
     mesmo nome — o problema que o botão existe para resolver, de volta
     por outro caminho. O nome gravado na ficha vinculada é vazio, então
     a numeração tem de partir do nome EXIBIDO. */
  const a = vincularAoBestiario({ ...capanga(), nome: '' }, criatura());
  const vistos = ['Besta das Sombras'];
  const b = copiarInimigo(a, { nomeBase: 'Besta das Sombras', nomesExistentes: vistos });
  vistos.push(inimigoResolvido(b, criatura()).nome);
  const c = copiarInimigo(a, { nomeBase: 'Besta das Sombras', nomesExistentes: vistos });
  assert.equal(inimigoResolvido(b, criatura()).nome, 'Besta das Sombras (2)');
  assert.equal(inimigoResolvido(c, criatura()).nome, 'Besta das Sombras (3)');
  assert.equal(b.sobrescritos.nome, true, 'o nome numerado é desta ficha');
  assert.equal(b.sobrescritos.foto, undefined, 'só o nome diverge; a foto continua seguindo');
});

/* ─────────────── 3. O TETO DE FICHAS ─────────────── */

test('o teto avisa antes de chegar', () => {
  assert.equal(estadoDoLimite(5).aviso, '', 'longe do teto não enche a tela de aviso');
  assert.equal(estadoDoLimite(11).aviso, '');
  assert.match(estadoDoLimite(12).aviso, /Restam 3/);
  assert.match(estadoDoLimite(14).aviso, /Resta 1 ficha/);
  assert.equal(estadoDoLimite(12).podeCriar, true);
});

test('no teto, o botão explica em vez de não fazer nada', () => {
  const cheio = estadoDoLimite(15);
  assert.equal(cheio.podeCriar, false);
  assert.equal(cheio.restam, 0);
  assert.ok(cheio.aviso.length > 40, 'precisa dizer o motivo, não só "cheio"');
  assert.match(cheio.aviso, /bestiário/, 'oferece o caminho que não exige apagar nada');
  assert.doesNotMatch(cheio.aviso, /apagu|exclu|remov/i, 'nada sai do Firebase');
});

test('o teto é um número, não uma regra escondida em quatro telas', () => {
  assert.equal(LIMITE_DE_INIMIGOS, 15, 'o mesmo 15 de sheets e do mapa');
  assert.equal(estadoDoLimite(20, 20).podeCriar, false);
  assert.equal(estadoDoLimite(20, 25).podeCriar, true);
  assert.equal(estadoDoLimite(-3).restam, 15, 'contagem inválida não vira teto negativo');
});
