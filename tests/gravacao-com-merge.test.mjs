/**
 * NINGUÉM GRAVA FICHA OU INIMIGO INTEIRO.
 *
 * Este teste existe porque eu consertei um de cinco caminhos e relatei
 * como se tivesse consertado todos.
 *
 * O defeito: gravar o documento inteiro a partir de um retrato do
 * `onSnapshot`. Com 500 a 900ms de espera, dá tempo de outra pessoa
 * mudar outro campo — e a gravação inteira o apaga, em silêncio. O caso
 * real é o Mestre mexendo no HP pelo mapa enquanto o jogador corrige a
 * perícia na ficha.
 *
 * Eram quatro portas de edição, em três arquivos. Eu fechei uma e disse
 * "a ficha agora grava só o que mudou". Um teste que varre todas elas é
 * a única coisa que impede isso de acontecer de novo — revisão humana
 * não pegou, auditoria não pegou, e o validador listou as quatro sem
 * que eu tivesse fechado as outras três.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const raiz = new URL('../src/', import.meta.url).pathname;

function todosOsFontes(dir) {
  const fora = [];
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) fora.push(...todosOsFontes(caminho));
    else if (/\.(jsx?|mjs)$/.test(nome)) fora.push(caminho);
  }
  return fora;
}

/* Criar documento novo grava inteiro, e isso está certo: não há nada
   para preservar. O que não pode é EDITAR gravando inteiro. */
const CRIACAO = /new(Sheet|Enemy)\(|quickAdd|const add\s*=/;

test('edição de ficha e de inimigo sempre usa merge', () => {
  const culpados = [];
  for (const arq of todosOsFontes(raiz)) {
    const fonte = readFileSync(arq, 'utf8');
    for (const l of fonte.split('\n')) {
      const m = l.match(/setDoc\(\s*docIn\(\s*'(sheets|enemies)'[^)]*\)\s*,\s*([^,)]+)([^)]*)\)/);
      if (!m) continue;
      const [, colecao, oQue, resto] = m;
      if (resto.includes('merge')) continue;
      if (CRIACAO.test(l)) continue;                 /* criação: pode inteiro */
      culpados.push(`${arq.split('/src/')[1]} → ${colecao}: grava "${oQue.trim()}" sem merge`);
    }
  }
  assert.deepEqual(culpados, [],
    'gravar o documento inteiro apaga o que outra pessoa acabou de escrever');
});

test('quem edita calcula o patch antes de gravar', () => {
  /* Merge sozinho não basta: se o objeto passado contiver TODOS os
     campos, o merge sobrescreve todos eles com valores velhos do mesmo
     jeito. O que salva é mandar só a diferença. */
  const editores = [
    ['features/sheets/SheetsPage.jsx', 'upd'],
    ['features/mapa-batalha/BattleMapPage.jsx', 'updSheet'],
    ['features/mapa-batalha/BattleMapPage.jsx', 'updEnemyFromMap'],
    ['experience/EnemySheetExperience.jsx', 'update'],
  ];
  for (const [arq, fn] of editores) {
    const fonte = readFileSync(join(raiz, arq), 'utf8');
    /* Busca exata: `indexOf('const update')` casava com
       `const updateHabilidade` algumas centenas de linhas antes, e o
       teste reprovava uma funcao correta por ler o trecho errado. */
    const alvo = new RegExp(`const ${fn}\\s*=\\s*\\(`);
    const m = alvo.exec(fonte);
    assert.ok(m, `${arq}: nao achei ${fn}`);
    const i = m.index;
    const trecho = fonte.slice(i, i + 700);
    assert.ok(trecho.includes('camposQueMudaram'),
      `${arq} → ${fn}: grava sem calcular o que mudou`);
  }
});
