/* A MARCA DE NOVIDADE DO ARQUIVO
   O ponto que diz "chegou algo para você". Ele só vale enquanto for raro e
   enquanto for verdade: um ponto a mais é uma mentira que ensina o jogador a
   ignorar o aviso, e aí a mesa volta a depender de alguém lembrar sozinho.
   Estes testes seguram as quatro decisões de borda e a degradação. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAVE_BASE, assentarPrimeiraVisita, chaveDaVisita, depositoDoNavegador,
  documentosNovos, fecharVisita, jaVisto, marcarComoVisto, normalizarVisita,
  primeiraVisita, visitaVazia,
} from '../src/features/documentos/marcaDeNovidade.mjs';
import {
  enderecoDaFicha, nomesPorEndereco, quemAbreOArquivo,
} from '../src/features/documentos/quemAbreOArquivo.mjs';
import { SISTEMAS, sistemaTemAba } from '../src/core/sistemas/index.mjs';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const fonte = caminho => readFileSync(join(raiz, caminho), 'utf8');
const semComentarios = texto => texto.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const docs = (...ids) => ids.map(id => ({ id, titulo: id }));

/* ─────────────────── a primeira visita ─────────────────── */

test('primeira visita não marca nada, mesmo com o arquivo cheio', () => {
  // Marcar tudo é o defeito que mata o recurso: lista inteira de pontos não
  // informa nada e ensina o jogador a não olhar.
  const novos = documentosNovos({ documentos: docs('a', 'b', 'c'), visita: visitaVazia() });
  assert.deepEqual(novos, []);
  assert.equal(primeiraVisita(visitaVazia()), true);
});

test('assentar a primeira visita dá por visto o que já estava lá', () => {
  const visita = assentarPrimeiraVisita(docs('a', 'b'), 1000);
  assert.equal(visita.ultimaVisita, 1000);
  assert.deepEqual(visita.vistos, ['a', 'b']);
  assert.equal(primeiraVisita(visita), false);
  // E a partir daí o que chegar DEPOIS é novidade de verdade.
  assert.deepEqual(documentosNovos({ documentos: docs('a', 'b', 'c'), visita }), ['c']);
});

test('gaveta vazia na primeira visita: o primeiro documento ainda ganha ponto', () => {
  // O jogador novo abre o Arquivo antes de o Mestre liberar qualquer coisa.
  // A visita fica carimbada com `vistos` vazio, e é isso que faz o primeiro
  // documento da vida dele aparecer marcado.
  const visita = assentarPrimeiraVisita([], 500);
  assert.equal(primeiraVisita(visita), false);
  assert.deepEqual(documentosNovos({ documentos: docs('a'), visita }), ['a']);
});

/* ─────────────────── o Mestre ─────────────────── */

test('o Mestre nunca vê ponto, nem com o arquivo inteiro por ler', () => {
  // Ele liberou. Avisar quem liberou do que ele mesmo liberou é o jeito mais
  // rápido de o ponto virar enfeite.
  const visita = assentarPrimeiraVisita([], 100);
  assert.deepEqual(documentosNovos({ documentos: docs('a', 'b'), visita, mestre: true }), []);
  assert.deepEqual(documentosNovos({ documentos: docs('a', 'b'), visita, mestre: false }), ['a', 'b']);
});

/* ─────────────────── quando a marca some ─────────────────── */

test('abrir o documento apaga o ponto DELE, e só dele', () => {
  let visita = assentarPrimeiraVisita([], 100);
  const lista = docs('a', 'b', 'c');
  assert.deepEqual(documentosNovos({ documentos: lista, visita }), ['a', 'b', 'c']);
  visita = marcarComoVisto(visita, 'b');
  assert.deepEqual(documentosNovos({ documentos: lista, visita }), ['a', 'c']);
});

test('sair da aba NÃO apaga ponto nenhum', () => {
  // Bater o olho na lista não é ler. Quem abre o Arquivo no ônibus, vê três
  // pontos e fecha sem tempo, perderia os três — justo quando mais precisava.
  let visita = assentarPrimeiraVisita([], 100);
  const lista = docs('a', 'b');
  visita = fecharVisita(visita, lista, 2000);
  assert.equal(visita.ultimaVisita, 2000, 'o carimbo adianta');
  assert.deepEqual(documentosNovos({ documentos: lista, visita }), ['a', 'b'], 'os pontos ficam');
});

test('fechar a visita poda os ids que o Mestre tirou do arquivo', () => {
  // Sem a poda a chave cresce para sempre e depois de dois anos de mesa vira
  // uma lista de fantasmas.
  let visita = assentarPrimeiraVisita(docs('a', 'b', 'c'), 100);
  visita = fecharVisita(visita, docs('a'), 200);
  assert.deepEqual(visita.vistos, ['a']);
});

test('marcar duas vezes o mesmo documento não duplica nem grava à toa', () => {
  let visita = assentarPrimeiraVisita([], 100);
  visita = marcarComoVisto(visita, 'a');
  assert.equal(jaVisto(visita, 'a'), true);
  assert.equal(jaVisto(visita, 'b'), false);
  const antes = visita.vistos.length;
  visita = marcarComoVisto(visita, 'a');
  assert.equal(visita.vistos.length, antes);
});

/* ─────────────────── a chave, por mesa e por pessoa ─────────────────── */

test('a chave separa mesa de mesa e pessoa de pessoa', () => {
  const a = chaveDaVisita('dinastia-e', 'u1');
  const b = chaveDaVisita('arquivo-de-veneza', 'u1');
  const c = chaveDaVisita('dinastia-e', 'u2');
  assert.notEqual(a, b, 'duas mesas, duas gavetas');
  assert.notEqual(a, c, 'o computador da sala atende mais de um jogador');
  for (const k of [a, b, c]) assert.ok(k.startsWith(CHAVE_BASE), 'versionada');
});

/* ─────────────────── lixo na chave e aparelho sem depósito ─────────────────── */

test('lixo no localStorage vira primeira visita, não tela quebrada', () => {
  // A chave é texto que qualquer coisa escreveu: versão velha do site, outra
  // aba, extensão, dedo no console.
  for (const bruto of [null, undefined, 'carta', 42, [], { ultimaVisita: 'ontem' }, { vistos: 'a,b' }]) {
    const v = normalizarVisita(bruto);
    assert.equal(primeiraVisita(v), true, `${JSON.stringify(bruto)} deveria cair em primeira visita`);
    assert.deepEqual(documentosNovos({ documentos: docs('a'), visita: v }), []);
  }
  // Ids repetidos ou vazios não sobrevivem à normalização.
  assert.deepEqual(normalizarVisita({ ultimaVisita: 5, vistos: ['a', 'a', '', 'b'] }).vistos, ['a', 'b']);
});

test('aparelho sem localStorage: nenhum ponto, nenhuma exceção', () => {
  // Navegação anônima e webview com armazenamento bloqueado não devolvem
  // undefined — elas LANÇAM ao serem tocadas, e lançar dentro de um efeito
  // apaga a tela inteira, não só a marca.
  const explosivo = { get localStorage() { throw new Error('acesso negado'); } };
  const d = depositoDoNavegador(explosivo);
  assert.equal(d.duravel, false);
  assert.equal(d.ler('x'), null);
  d.gravar('x', { ultimaVisita: 1 });
  assert.deepEqual(d.ler('x'), { ultimaVisita: 1 }, 'o balde de memória serve a sessão');
  // E sem raiz nenhuma (Node puro) também não quebra.
  assert.equal(depositoDoNavegador(null).duravel, false);
});

test('cota estourada ao gravar não derruba o Arquivo', () => {
  const loja = {
    dados: new Map(),
    getItem(k) { return this.dados.has(k) ? this.dados.get(k) : null; },
    setItem(k, v) {
      if (k.endsWith(':sonda')) { this.dados.set(k, v); return; }
      throw new Error('QuotaExceededError');
    },
    removeItem(k) { this.dados.delete(k); },
  };
  const d = depositoDoNavegador({ localStorage: loja });
  assert.equal(d.duravel, true, 'a sonda passou, então o depósito existe');
  d.gravar('k', { ultimaVisita: 1 });
  assert.equal(d.ler('k'), null, 'não gravou, mas também não lançou');
});

test('o depósito durável guarda e devolve a visita', () => {
  const dados = new Map();
  const loja = {
    getItem: k => (dados.has(k) ? dados.get(k) : null),
    setItem: (k, v) => dados.set(k, v),
    removeItem: k => dados.delete(k),
  };
  const d = depositoDoNavegador({ localStorage: loja });
  assert.equal(d.duravel, true);
  const visita = assentarPrimeiraVisita(docs('a'), 777);
  d.gravar(chaveDaVisita('dinastia-e', 'u1'), visita);
  assert.deepEqual(d.ler(chaveDaVisita('dinastia-e', 'u1')), visita);
  assert.equal(d.ler(chaveDaVisita('dinastia-e', 'u2')), null, 'a chave de outro não vaza');
});

/* ─────────────────── o ciclo inteiro, como na mesa ─────────────────── */

test('a conversa que isto existe para encerrar', () => {
  // Sessão 1: o jogador abre o Arquivo pela primeira vez. Dois documentos
  // antigos. Nenhum ponto.
  const dados = new Map();
  const d = depositoDoNavegador({
    localStorage: {
      getItem: k => (dados.has(k) ? dados.get(k) : null),
      setItem: (k, v) => dados.set(k, v),
      removeItem: k => dados.delete(k),
    },
  });
  const chave = chaveDaVisita('dinastia-e', 'ficha-jansen');
  let lista = docs('carta-velha', 'foto-velha');

  let visita = normalizarVisita(d.ler(chave));
  assert.deepEqual(documentosNovos({ documentos: lista, visita }), []);
  visita = assentarPrimeiraVisita(lista, 1000);
  d.gravar(chave, visita);

  // Entre sessões, o Mestre libera dois.
  lista = docs('carta-velha', 'foto-velha', 'relatorio-novo', 'gravacao-nova');

  // Sessão 2, outro dia, o jogador reabre: dois pontos.
  visita = normalizarVisita(d.ler(chave));
  assert.deepEqual(
    documentosNovos({ documentos: lista, visita }),
    ['relatorio-novo', 'gravacao-nova'],
  );

  // Ele lê um, e sai sem ler o outro.
  visita = marcarComoVisto(visita, 'relatorio-novo');
  d.gravar(chave, visita);
  d.gravar(chave, fecharVisita(visita, lista, 2000));

  // Sessão 3: o que ficou por ler continua marcado.
  visita = normalizarVisita(d.ler(chave));
  assert.deepEqual(documentosNovos({ documentos: lista, visita }), ['gravacao-nova']);
});

/* ─────────────────── quem abre o Arquivo ─────────────────── */

test('fora da campanha principal nada muda: o CAIN segue com o registro de membro', () => {
  const membro = { uid: 'u1', papel: 'mestre', nome: 'Ana' };
  assert.deepEqual(quemAbreOArquivo({ membro, primaria: false, masterMode: false }), membro);
  assert.equal(quemAbreOArquivo({ membro: null, primaria: true }), null);
});

test('na Dinastia E o jogador NÃO herda o papel de Mestre', () => {
  // Com a chave de contas desligada, useMembro devolve papel 'mestre' para
  // todo visitante. Sem esta conversão, a gaveta abriria no modo Mestre para
  // a mesa inteira — com os documentos guardados à vista.
  const cru = { uid: 'dinastia-e', papel: 'mestre', nome: '' };
  const jogador = quemAbreOArquivo({
    membro: cru, primaria: true, masterMode: false,
    access: { role: 'player', sheetId: 'ficha-7', name: 'Jansen' },
  });
  assert.equal(jogador.papel, 'jogador');
  assert.equal(jogador.uid, 'ficha-7', 'o endereço é a ficha, não o uid compartilhado');
  assert.equal(jogador.nome, 'Jansen');
});

test('na Dinastia E só a senha de Mestre abre a gaveta do Mestre', () => {
  const cru = { uid: 'dinastia-e', papel: 'mestre' };
  const comSenha = quemAbreOArquivo({
    membro: cru, primaria: true, masterMode: true, access: { role: 'master' },
  });
  assert.equal(comSenha.papel, 'mestre');
  // `access` velho guardado no navegador, sem a senha digitada nesta sessão.
  const semSenha = quemAbreOArquivo({
    membro: cru, primaria: true, masterMode: false, access: { role: 'master' },
  });
  assert.equal(semSenha.papel, 'jogador');
});

test('dois jogadores da Dinastia E têm endereços diferentes', () => {
  // O uid é a MESMA string para todos nesta mesa. Se o endereço fosse o uid,
  // liberar "só para o Jansen" liberaria para a mesa inteira sem dizer.
  const cru = { uid: 'dinastia-e', papel: 'mestre' };
  const a = quemAbreOArquivo({ membro: cru, primaria: true, access: { role: 'player', sheetId: 's1' } });
  const b = quemAbreOArquivo({ membro: cru, primaria: true, access: { role: 'player', sheetId: 's2' } });
  const v = quemAbreOArquivo({ membro: cru, primaria: true, access: { role: 'visitor', visitorId: 'x' } });
  assert.notEqual(a.uid, b.uid);
  assert.notEqual(a.uid, v.uid);
  assert.equal(v.papel, 'jogador');
});

test('o endereço de entrega muda de campo conforme a mesa', () => {
  // A ficha da Dinastia E (coleção `sheets`) não tem campo `dono`: ele só
  // existe na ficha do CAIN. Usar `dono` nas duas deixaria a lista "quem
  // recebe" vazia na Dinastia E.
  const fichaCain = { id: 'f1', nome: 'Álvaro', dono: 'uid-alvaro' };
  const fichaDinastia = { id: 'f2', nome: 'Jansen' };
  assert.equal(enderecoDaFicha(fichaCain, false), 'uid-alvaro');
  assert.equal(enderecoDaFicha(fichaDinastia, true), 'f2');
  assert.equal(enderecoDaFicha(fichaCain, true), 'f1');
  assert.equal(enderecoDaFicha({ id: 'f3', nome: 'sem conta' }, false), '', 'ficha sem dono não recebe');
  assert.equal(enderecoDaFicha(null, true), '');

  assert.deepEqual(
    nomesPorEndereco([fichaCain, { id: 'f3', nome: 'sem conta' }], false),
    { 'uid-alvaro': 'Álvaro' },
  );
  assert.deepEqual(nomesPorEndereco([fichaDinastia], true), { f2: 'Jansen' });
});

/* ─────────────────── o Arquivo ligado na Dinastia E ─────────────────── */

test('o Arquivo aparece na navegação da Dinastia E', () => {
  // A navegação da mesa principal é a lista NAV_GROUPS do ExperienceKit — é
  // JSX, então não dá para importar aqui; o que importa é a GARANTIA de que a
  // aba está alcançável, e a lista é o único lugar onde isso se decide.
  const kit = semComentarios(fonte('src/experience/ExperienceKit.jsx'));
  const inicio = kit.indexOf('const NAV_GROUPS');
  assert.ok(inicio > 0, 'NAV_GROUPS mudou de nome: este teste precisa acompanhar');
  const bloco = kit.slice(inicio, kit.indexOf('\n];', inicio));
  assert.match(bloco, /id:'documentos'/, 'o Arquivo precisa estar na navegação da Dinastia E');
  // O Mural ficou de fora de propósito: parede de investigação sem
  // investigação é aba vazia esperando alguém inventar para que serve.
  assert.doesNotMatch(bloco, /id:'investigacao'/);
});

test('a página do Arquivo existe para a aba que a navegação promete', () => {
  // Aba na lista e página faltando dá tela em branco em produção, que é o
  // defeito que o eslint deste projeto existe para evitar em outra forma.
  const app = fonte('src/App.jsx');
  assert.match(app, /documentos:\s*\(\)\s*=>\s*import\(/, 'o App precisa saber abrir a aba documentos');
});

test('onde não há Mural, o sistema diz que não há', () => {
  // É deste booleano que a página depende para não abrir uma assinatura viva
  // em `mural_cartoes` numa mesa que nunca terá um cartão.
  //
  // `sistemaTemAba` recebe a CAMPANHA, não o sistema: ela pergunta
  // `campanha.sistema`. Passar o objeto do sistema cai no padrão em silêncio
  // e devolve a resposta da Dinastia E para qualquer mesa — foi o que este
  // teste respondeu na primeira escrita, e é por isso que ele é assim.
  assert.equal(sistemaTemAba({ id: 'arquivo-de-veneza', sistema: 'cain' }, 'investigacao'), true);
  assert.equal(sistemaTemAba({ id: 'dinastia-e', sistema: 'dinastia-e' }, 'investigacao'), false);
  // Mesa sem sistema declarado cai na Dinastia E, que não tem Mural.
  assert.equal(sistemaTemAba({ id: 'dinastia-e' }, 'investigacao'), false);
  assert.ok(SISTEMAS.cain.abas.includes('investigacao'));
});

/* ─────────────────── o que a marca custa ─────────────────── */

test('a marca de novidade não toca no Firestore', () => {
  // A promessa inteira do desenho: zero leitura, zero escrita, zero campo
  // novo em documento nenhum. Um import de firebase aqui seria o primeiro
  // passo para a marca virar documento de banco sem ninguém decidir isso.
  for (const caminho of [
    'src/features/documentos/marcaDeNovidade.mjs',
    'src/features/documentos/useMarcaDeNovidade.js',
  ]) {
    const texto = semComentarios(fonte(caminho));
    assert.doesNotMatch(texto, /from\s+'firebase/, `${caminho} importa firebase`);
    assert.doesNotMatch(texto, /\b(setDoc|updateDoc|onSnapshot|getDocs|runTransaction)\b/,
      `${caminho} fala com o Firestore`);
  }
});

test('o ponto não empurra a linha da lista', () => {
  /* A densidade das fichas é sagrada neste projeto e a lista do Arquivo segue
     a mesma régua. Medido no navegador por tests/browser/medir-ponto-de-
     novidade.cjs: 43,59px com ponto e 43,59px sem. O que garante isso é o
     ponto não ter padding nem borda e a aura ser box-shadow, que não ocupa
     caixa — é isso que este teste cobra. */
  const css = semComentarios(fonte('src/features/documentos/documentos.css'));
  const i = css.indexOf('.arquivo-ponto{');
  assert.ok(i > 0, 'o ponto sumiu do CSS');
  const bloco = css.slice(i, css.indexOf('}', i));
  assert.match(bloco, /box-shadow:/, 'a aura precisa ser sombra, que não ocupa caixa');
  assert.doesNotMatch(bloco, /(^|;)\s*padding:/, 'padding no ponto cresce a linha');
  assert.doesNotMatch(bloco, /(^|;)\s*border:/, 'borda no ponto cresce a linha');
  assert.match(bloco, /width:6px/);
});

test('menos movimento para o ponto e NÃO o apaga', () => {
  /* Toda regra que PARA algo precisa repetir o caminho inteiro da regra que
     LIGA. `.arquivo-ponto` é (0,1,0); `html[data-motion="reduced"]
     .arquivo-ponto` é (0,2,1) e ganha. E `animation:none` sozinho não basta
     se a animação tivesse `both`: a opacidade volta explícita. */
  const css = semComentarios(fonte('src/features/documentos/documentos.css'));
  const i = css.indexOf('html[data-motion="reduced"] .arquivo-ponto{');
  assert.ok(i > 0, 'falta parar o pulso para quem pediu menos movimento');
  const bloco = css.slice(i, css.indexOf('}', i));
  assert.match(bloco, /animation:none/);
  const op = bloco.match(/opacity:([\d.]+)/);
  assert.ok(op && Number(op[1]) >= 0.9, `o ponto parado precisa continuar visível, veio ${op?.[1]}`);
});
