/**
 * TODO NOME DE ÍCONE PEDIDO EXISTE DE VERDADE?
 *
 * `Icone` devolve `null` quando o nome não está na biblioteca. Não avisa,
 * não quebra, não aparece no console: o ícone simplesmente não é
 * desenhado. É o tipo de defeito que vive anos.
 *
 * Foi o que aconteceu com os avisos do site. `pushToast(msg, icone, cor)`
 * desenha `<Icone nome={icone}/>`, e vinte chamadas passavam emoji —
 * '🗡️', '⚠️', '🎵'. Nenhuma delas mostrava ícone nenhum. O emoji estava
 * no código, parecia certo na leitura, e sumia na tela.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const raiz = new URL('../src/', import.meta.url).pathname;
const icone = readFileSync(join(raiz, 'core/Icone.jsx'), 'utf8');
const DISPONIVEIS = new Set([...icone.matchAll(/^ {2}([a-zA-Z]+):/gm)].map(m => m[1]));

function todosOsJsx(dir) {
  const fora = [];
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) fora.push(...todosOsJsx(caminho));
    else if (nome.endsWith('.jsx')) fora.push(caminho);
  }
  return fora;
}
const arquivos = todosOsJsx(raiz);

test('a biblioteca foi lida', () => {
  assert.ok(DISPONIVEIS.size >= 30, `só achei ${DISPONIVEIS.size} ícones`);
  for (const basico of ['fechar', 'aviso', 'verificado', 'marca']) {
    assert.ok(DISPONIVEIS.has(basico), `falta o ícone "${basico}"`);
  }
});

test('todo <Icone nome="..."> literal aponta para um desenho que existe', () => {
  const erros = [];
  for (const arq of arquivos) {
    for (const m of readFileSync(arq, 'utf8').matchAll(/<Icone[^>]*?nome="([^"]+)"/g)) {
      if (!DISPONIVEIS.has(m[1])) erros.push(`${arq.split('/src/')[1]}: "${m[1]}"`);
    }
  }
  assert.deepEqual(erros, [], 'nome de ícone sem desenho — some em silêncio na tela');
});

test('nenhum pushToast passa emoji onde o nome do ícone deveria estar', () => {
  /*
    O segundo argumento é NOME DE ÍCONE, não glifo. Passar emoji ali não
    desenha o emoji: não desenha nada. Vinte chamadas faziam isso.
  */
  const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  const erros = [];

  /*
    Separar argumentos CONTANDO delimitadores, não por regex.

    A primeira versão usava um regex preguiçoso para a mensagem e
    escorregava quando havia apóstrofo dentro dela — capturava o terceiro
    argumento, a cor, e acusava `"#A855F7" não existe` em chamadas
    perfeitamente corretas. Teste que acusa o certo ensina a ignorar
    teste; é a mesma lição que já apareceu em outro arquivo desta suíte.
  */
  const segundoArgumento = (fonte, abre) => {
    let nivel = 0, arg = 0, aspas = null, inicio = abre + 1;
    for (let i = abre; i < fonte.length && i < abre + 400; i++) {
      const c = fonte[i];
      if (aspas) { if (c === aspas && fonte[i-1] !== '\\') aspas = null; continue; }
      if (c === "'" || c === '"' || c === '`') { aspas = c; continue; }
      if (c === '(' || c === '[' || c === '{') nivel++;
      else if (c === ')' || c === ']' || c === '}') { if (!--nivel) return arg === 1 ? fonte.slice(inicio, i).trim() : null; }
      else if (c === ',' && nivel === 1) { if (arg === 1) return fonte.slice(inicio, i).trim(); arg++; inicio = i + 1; }
    }
    return null;
  };

  for (const arq of arquivos) {
    const fonte = readFileSync(arq, 'utf8');
    for (const m of fonte.matchAll(/pushToast\(/g)) {
      const bruto = segundoArgumento(fonte, m.index + 'pushToast'.length);
      if (!bruto) continue;
      const literal = bruto.match(/^(['"])(.*)\1$/);
      if (!literal) continue;              /* variável: não dá para julgar aqui */
      const nome = literal[2];
      if (emoji.test(nome)) erros.push(`${arq.split('/src/')[1]}: emoji ${nome}`);
      else if (!DISPONIVEIS.has(nome)) erros.push(`${arq.split('/src/')[1]}: "${nome}" não existe`);
    }
  }
  assert.deepEqual(erros, [], 'o segundo argumento de pushToast é nome de ícone');
});
