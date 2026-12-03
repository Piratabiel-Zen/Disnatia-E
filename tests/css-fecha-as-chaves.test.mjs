import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * CHAVE A MAIS NO CSS DERRUBA O DEPLOY INTEIRO
 *
 * Aconteceu: uma edição deixou um `}` sobrando em cosmico-profundo.css. O
 * site continuou funcionando em desenvolvimento, os 990 testes passaram,
 * e só o empacotador recusou — com a mensagem no meio de uma saída longa
 * que eu li pelo fim. O commit subiu, a Vercel falhou a construção e a
 * mesa ficou na versão ANTERIOR. Uma leva inteira de otimização nunca
 * chegou ao Gabriel, e eu não soube por dois dias.
 *
 * Este teste é barato e pega essa classe de erro antes do commit. Ele não
 * substitui rodar a construção de verdade: substitui confiar na
 * última linha dela.
 */

const RAIZ = new URL('..', import.meta.url).pathname;

const arquivosCss = (pasta, achados = []) => {
  for (const nome of readdirSync(pasta)) {
    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) arquivosCss(caminho, achados);
    else if (nome.endsWith('.css')) achados.push(caminho);
  }
  return achados;
};

/** Conta chaves ignorando comentários, textos e caracteres escapados. */
function saldoDeChaves(css) {
  let saldo = 0, linha = 1, abriuEm = [];
  let emComentario = false, aspas = '';
  for (let i = 0; i < css.length; i += 1) {
    const c = css[i];
    if (c === '\n') linha += 1;
    if (emComentario) { if (c === '*' && css[i + 1] === '/') { emComentario = false; i += 1; } continue; }
    if (aspas) { if (c === '\\') i += 1; else if (c === aspas) aspas = ''; continue; }
    if (c === '/' && css[i + 1] === '*') { emComentario = true; i += 1; continue; }
    if (c === '"' || c === "'") { aspas = c; continue; }
    if (c === '{') { saldo += 1; abriuEm.push(linha); }
    if (c === '}') { saldo -= 1; abriuEm.pop(); if (saldo < 0) return { saldo, linha }; }
  }
  return { saldo, linha: abriuEm[0] || linha };
}

test('nenhuma folha de estilo tem chave sobrando ou faltando', () => {
  const falhas = [];
  for (const caminho of arquivosCss(join(RAIZ, 'src'))) {
    const { saldo, linha } = saldoDeChaves(readFileSync(caminho, 'utf8'));
    if (saldo !== 0) {
      falhas.push(`${caminho.slice(RAIZ.length)}: ${saldo > 0 ? `${saldo} chave(s) sem fechar, a partir da linha ${linha}` : `chave a mais na linha ${linha}`}`);
    }
  }
  assert.deepEqual(falhas, [], `CSS quebrado derruba a construção inteira:\n${falhas.join('\n')}`);
});
