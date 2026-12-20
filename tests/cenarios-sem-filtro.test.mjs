/**
 * FILTRO EM ELEMENTO QUE ANIMA
 *
 * Este teste guarda a descoberta que o conserto das duas linhagens
 * produziu, e que vale para o site inteiro:
 *
 *   O RAIO DO FILTRO QUASE NÃO IMPORTA. Medido na bancada, na cena dos
 *   Assassinos do Fogo Azul: blur(2px) custava 166ms por quadro e
 *   blur(13px) custava 183ms — mas SEM filtro nenhum custa 66ms. O caro
 *   não é a convolução; é existir um filtro num elemento que anima. Com
 *   filtro, o elemento sai do caminho composto e é rasterizado e
 *   refiltrado a cada quadro, qualquer que seja o raio.
 *
 *   Não existe meio-termo barato: ou tem filtro, ou não tem.
 *
 * Por isso a regra não é "use raio pequeno", é "não ponha filtro no que
 * anima". A maciez vai para o degradê; o brilho vai para o cenário.
 *
 * O teste é de TEXTO e não de navegador porque ele precisa rodar em todo
 * `npm test`, barato, antes de alguém publicar. A prova de que o conserto
 * funciona é a medição, registrada nos comentários do CSS.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/features/classes/cenarios.css', import.meta.url), 'utf8');
const semComentarios = css.replace(/\/\*[\s\S]*?\*\//g, '');

/** As regras do arquivo, como pares seletor + corpo. */
function regras(texto) {
  const saida = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(texto))) {
    const seletor = m[1].trim();
    if (seletor.startsWith('@') || seletor.includes('%')) continue;
    saida.push({ seletor, corpo: m[2] });
  }
  return saida;
}

/*
  A LISTA DOS QUE PODEM, COM O NÚMERO DE CADA UM.

  A primeira versão deste teste proibia filtro em QUALQUER elemento que
  anima. Ela reprovou três cenas que medem 33ms — ou seja, que estão boas.
  Uma regra absoluta que reprova código bom é uma regra que alguém
  desliga, e aí ela deixa de guardar o que importa.

  O que separa as boas das ruins é o TAMANHO do que se filtra. As chamas
  tinham 150x620px e custavam 200ms; a pena do corvo tem 15x62px e a cena
  inteira custa 33ms. O CSS não sabe dizer o tamanho de nada, então quem
  diz é esta lista: cada seletor liberado veio com uma medição.

  Para acrescentar um seletor aqui: meça a cena na bancada antes e depois,
  e ponha o número. Sem número não entra — é o que impede a lista de virar
  um lugar onde se escondem filtros caros.
*/
const LIBERADOS = Object.freeze({
  '.scene-corvos i,.scene-arcanjo i': 'penas de 15x62px; a cena mede 33,4ms',
  '.scene-necromante i:nth-child(4n)': 'cinzas pequenas; a cena mede 33,3ms',
});

test('filtro em elemento que anima só onde foi medido', () => {
  const culpadas = regras(semComentarios)
    .filter(r => /(^|[^-])filter\s*:/.test(r.corpo) && /animation\s*:/.test(r.corpo))
    .filter(r => !/filter\s*:\s*none/.test(r.corpo))
    .map(r => r.seletor)
    .filter(seletor => !(seletor in LIBERADOS));

  assert.deepEqual(culpadas, [],
    `filtro num elemento que anima, sem medição: ${culpadas.join(' | ')}. `
    + 'Meça a cena antes e depois e, se o custo for baixo, acrescente o seletor '
    + 'a LIBERADOS com o número.');
});

test('todo liberado tem o número que o liberou', () => {
  for (const [seletor, razao] of Object.entries(LIBERADOS)) {
    assert.match(razao, /\d+[,.]?\d*ms/, `${seletor} está liberado sem medição`);
  }
});

test('as duas linhagens consertadas continuam sem filtro', () => {
  /* Nomeadas de propósito: foram as duas que o Gabriel apontou como
     travando na mesa, e são as que alguém pode "melhorar" de volta.
     
     Inclui a camada da FRENTE do fogo, que está declarada longe das
     outras regras dela, lá no topo do arquivo, e que eu quase deixei
     passar: ela tinha blur(26px), o dobro do raio da camada de trás, e
     sozinha respondia pela metade do custo que sobrava. */
  for (const cena of ['scene-fogo', 'scene-escarlate']) {
    const delas = regras(semComentarios).filter(r => r.seletor.includes(cena));
    assert.ok(delas.length > 0, `não achei regra nenhuma de .${cena}`);
    for (const r of delas) {
      const temFiltro = /(^|[^-])filter\s*:/.test(r.corpo) && !/filter\s*:\s*none/.test(r.corpo);
      assert.ok(!temFiltro, `${r.seletor} voltou a ter filtro`);
    }
  }
});

test('a chama guarda a maciez no degradê, que é onde ela sai de graça', () => {
  /* Borrar um degradê radial é borrar o que já é borrado. A cauda longa
     faz o papel do halo que o blur dava. */
  const chama = regras(semComentarios).find(r => r.seletor === '.scene-fogo i');
  assert.ok(chama, 'a regra da chama sumiu');
  assert.match(chama.corpo, /radial-gradient/);
  const paradas = (chama.corpo.match(/\d+%/g) || []).length;
  assert.ok(paradas >= 6, `o degradê precisa de paradas suficientes para ser macio (${paradas})`);
  assert.match(chama.corpo, /transparent\s+9?[0-9]%/, 'e de uma cauda que chega a transparente');
});

test('o brilho das rochas foi para o cenário, não sumiu', () => {
  /* Degradê de fundo é pintado uma vez; drop-shadow numa pedra que
     flutua é refeito a cada quadro. */
  const brilho = regras(semComentarios).find(r => r.seletor === '.scene-escarlate .classe-scene-glow');
  assert.ok(brilho, 'o brilho do cenário escarlate sumiu');
  const vermelhos = (brilho.corpo.match(/rgba\(2[0-9]{2},\s*\d+,\s*\d+/g) || []).length;
  assert.ok(vermelhos >= 2, `o cenário precisa carregar o vermelho que as rochas perderam (${vermelhos})`);
});

test('a medição ficou escrita no arquivo, com os números', () => {
  /* Um conserto de desempenho sem o número vira folclore: seis meses
     depois ninguém sabe se ainda vale, e alguém devolve o filtro.
     
     A asserção pede a FORMA do número e não um valor exato: a primeira
     versão exigia "66,6ms" literal, e quebrou assim que eu corrigi o
     comentário para o intervalo medido de verdade. Um teste que obriga o
     comentário a mentir é pior que nenhum teste. */
  const numeros = css.match(/\d+(?:[,.]\d+)?ms/g) || [];
  assert.ok(numeros.length >= 6,
    `o CSS precisa carregar as medições que justificam o conserto (achei ${numeros.length})`);
  assert.match(css, /200ms|216ms|183/, 'o custo de antes do fogo');
  assert.match(css, /83,3ms|83\.3ms/, 'o custo de antes do escarlate');
  /* E a ressalva sobre a bancada, sem a qual os números prometem demais. */
  assert.match(css, /v[íi]deo por software|swiftshader/i,
    'a ressalva de que a bancada não é a máquina do jogador');
});
