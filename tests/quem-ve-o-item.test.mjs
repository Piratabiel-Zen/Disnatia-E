/**
 * QUEM VÊ O ITEM
 *
 * O defeito relatado da mesa: "os itens estão aparecendo para todo mundo,
 * sendo usuário, jogador ou mestre. E na verdade deve aparecer para o
 * mestre e de acordo com as opções selecionadas, ou seja, para a mesa
 * toda ou para personagens específicos."
 *
 * Então são três regras, e cada uma tem o seu teste:
 *   · o mestre vê sempre;
 *   · "a mesa toda" é a mesa toda;
 *   · "alguns" é só quem ele marcou — por conta OU por ficha, porque numa
 *     mesa de primos ninguém tem conta e a ficha é a única identidade.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  podeVerAparicao, aparicoesVisiveis, chavesDaPessoa,
  comAlcance, alternarPessoa, alcanceDa, plateiaDa,
} from '../src/features/oneshot/aparicoes.mjs';

const item = (parcial = {}) => ({ id: 'i1', tipo: 'item', titulo: 'Lanterna', ...parcial });

/* `comAlcance` recebe DOIS argumentos: a plateia vem da que a aparição já
   tem. Então marcar pessoas é o trabalho de `alternarPessoa`, uma por uma,
   que é também como o mestre faz na tela — o teste anda pelo mesmo caminho
   que a mão dele. */
const paraAlguns = (base, quem) => quem.reduce((a, q) => alternarPessoa(a, q), base);

/* ═══════════════ O MESTRE VÊ SEMPRE ═══════════════ */

test('o mestre vê inclusive o que não foi liberado a ninguém', () => {
  /* É o acervo dele: um item que ele ainda está preparando precisa
     aparecer para ele e para mais ninguém. */
  const guardado = comAlcance(item(), 'ninguem');
  assert.equal(podeVerAparicao(guardado, { mestre: true }), true);
  assert.equal(podeVerAparicao(guardado, { mestre: false, fichaId: 'haru' }), false);
});

/* ═══════════════ A MESA TODA ═══════════════ */

test('liberado para a mesa aparece para qualquer um da mesa', () => {
  const daMesa = comAlcance(item(), 'mesa');
  assert.equal(podeVerAparicao(daMesa, { fichaId: 'haru' }), true);
  assert.equal(podeVerAparicao(daMesa, { fichaId: 'sakai' }), true);
  assert.equal(podeVerAparicao(daMesa, { uid: 'qualquer' }), true);
});

/* ═══════════════ SÓ ALGUNS ═══════════════ */

test('liberado para alguns aparece só para quem foi marcado', () => {
  const soHaru = paraAlguns(item(), ['haru']);
  assert.equal(podeVerAparicao(soHaru, { fichaId: 'haru' }), true);
  assert.equal(podeVerAparicao(soHaru, { fichaId: 'sakai' }), false);
  assert.equal(podeVerAparicao(soHaru, { fichaId: 'lee' }), false);
});

test('a plateia aceita a ficha de quem não tem conta', () => {
  /* O conserto principal. O seletor só oferecia fichas com `dono`
     preenchido; numa mesa de primos sem conta nenhuma ficha tem dono, a
     lista nascia vazia e liberar para pessoas específicas era impossível.
     A ficha é a identidade que esta mesa de fato usa — o esconderijo e o
     bilhete secreto já trabalham assim. */
  const porFicha = paraAlguns(item(), ['ficha-do-haru']);
  assert.equal(podeVerAparicao(porFicha, { fichaId: 'ficha-do-haru', uid: '' }), true);
  assert.equal(podeVerAparicao(porFicha, { fichaId: 'ficha-do-sakai', uid: '' }), false);
});

test('a plateia antiga, gravada só com uid, continua valendo', () => {
  /* Mesa com conta não pode quebrar por causa do conserto da mesa sem
     conta. As duas chaves convivem. */
  const porUid = paraAlguns(item(), ['uid-do-haru']);
  assert.equal(podeVerAparicao(porUid, { uid: 'uid-do-haru', fichaId: 'ficha-do-haru' }), true);
  assert.equal(podeVerAparicao(porUid, { uid: 'uid-do-sakai', fichaId: 'ficha-do-sakai' }), false);
});

test('quem não tem nem conta nem ficha não vê item restrito', () => {
  /* O visitante que ainda não escolheu ficha. Sem identidade nenhuma, a
     resposta é não — e não "sim, porque não sei de quem é". */
  const restrito = paraAlguns(item(), ['haru']);
  assert.equal(podeVerAparicao(restrito, { uid: '', fichaId: '' }), false);
  assert.equal(podeVerAparicao(restrito, {}), false);
});

/* ═══════════════ O MODO DA TELA, NÃO O PAPEL GRAVADO ═══════════════ */

test('o que libera tudo é o painel de mestre ligado, não o papel gravado', () => {
  /* Esta é a distinção que conserta a mesa principal. Lá o papel gravado é
     'mestre' para todo visitante, porque a mesa existe desde antes do
     login. Se a conta olhasse o papel gravado, todo primo continuaria
     vendo tudo — que é exatamente o defeito relatado. */
  const guardado = comAlcance(item(), 'ninguem');
  assert.equal(podeVerAparicao(guardado, { mestre: true, fichaId: 'haru' }), true);
  assert.equal(podeVerAparicao(guardado, { mestre: false, fichaId: 'haru' }), false);
});

/* ═══════════════ A BOLSA FILTRADA ═══════════════ */

test('a bolsa de cada pessoa tem só o que é dela', () => {
  const acervo = [
    paraAlguns(item({ id: 'copo', titulo: 'Copinho' }), ['lee']),
    paraAlguns(item({ id: 'lencol', titulo: 'Lençol' }), ['lee']),
    paraAlguns(item({ id: 'chave', titulo: 'Chave' }), ['haru']),
    comAlcance(item({ id: 'mapa', titulo: 'Mapa' }), 'mesa'),
    comAlcance(item({ id: 'segredo', titulo: 'Segredo' }), 'ninguem'),
  ];

  /* O caso exato que ele descreveu: "Lee só tem um copinho de comunicação,
     um lençol e é isso. Então só deveria aparecer isso para ele." */
  const doLee = aparicoesVisiveis(acervo, { fichaId: 'lee' }).map(i => i.id);
  assert.deepEqual(doLee.sort(), ['copo', 'lencol', 'mapa']);

  const doHaru = aparicoesVisiveis(acervo, { fichaId: 'haru' }).map(i => i.id);
  assert.deepEqual(doHaru.sort(), ['chave', 'mapa']);

  const doMestre = aparicoesVisiveis(acervo, { mestre: true }).map(i => i.id);
  assert.equal(doMestre.length, 5, 'o mestre vê o acervo inteiro');
});

test('tirar a última pessoa da plateia volta para ninguém', () => {
  /* "alguns" sem ninguém dentro não quer dizer nada, e um item nesse
     estado não pode cair em "todo mundo vê". */
  let i = paraAlguns(item(), ['haru']);
  i = alternarPessoa(i, 'haru');
  assert.equal(alcanceDa(i), 'ninguem');
  assert.deepEqual(plateiaDa(i), []);
  assert.equal(podeVerAparicao(i, { fichaId: 'haru' }), false);
  assert.equal(podeVerAparicao(i, { mestre: true }), true);
});

test('marcar e desmarcar pessoas não vaza para quem saiu', () => {
  let i = comAlcance(item(), 'ninguem');
  i = alternarPessoa(i, 'haru');
  i = alternarPessoa(i, 'sakai');
  assert.equal(podeVerAparicao(i, { fichaId: 'haru' }), true);
  assert.equal(podeVerAparicao(i, { fichaId: 'sakai' }), true);
  assert.equal(podeVerAparicao(i, { fichaId: 'lee' }), false);
  i = alternarPessoa(i, 'haru');
  assert.equal(podeVerAparicao(i, { fichaId: 'haru' }), false, 'quem saiu para de ver');
  assert.equal(podeVerAparicao(i, { fichaId: 'sakai' }), true, 'quem ficou continua vendo');
});

test('as chaves da pessoa põem a ficha na frente e ignoram vazio', () => {
  assert.deepEqual(chavesDaPessoa({ fichaId: 'f', uid: 'u' }), ['f', 'u']);
  assert.deepEqual(chavesDaPessoa({ fichaId: '', uid: 'u' }), ['u']);
  assert.deepEqual(chavesDaPessoa({}), []);
});
