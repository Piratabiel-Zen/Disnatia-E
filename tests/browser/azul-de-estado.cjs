/*
  O AZUL É ESTADO, NAS SEIS TELAS DA ESTRELA DE ABSINTO

  A regra está escrita por extenso no cabeçalho de
  `src/features/cain/ficha-cain.css`, e em resumo é:

    AZUL      o que a interface está fazendo agora — foco, item
              selecionado, seção aberta, chave ligada, ligação em andamento
    CARMESIM  dano e perda — descartar, remover, executar
    AÇO       matéria — moldura, aba, régua, e o que a ficha registra

  Regra de cor é a coisa mais fácil de perder de vista do projeto: ela não
  quebra nada, não aparece em diff e some um seletor por vez. Este arquivo
  existe para a próxima pessoa que pintar uma seleção de latão descobrir
  isso aqui, e não seis meses depois no meio de uma sessão.

  O QUE ELE NÃO FAZ: julgar se a cor é bonita. Ele lê, com
  getComputedStyle e no navegador, qual valor VENCEU a cascata — que é a
  única fonte confiável, porque o arquivo não sabe quem tem !important.

  Não entra no `npm test`: precisa da bancada no ar.
    npx vite --config tests/browser/vite.config.mjs
    node tests/browser/azul-de-estado.cjs
*/
const { chromium } = require('playwright-core');
const BASE = process.env.OLHAR || 'http://127.0.0.1:4179/olhar.html';

/* As cores declaradas pelo tema `veneziano` em src/core/temas.mjs. */
const PAPEIS = {
  AZUL: ['#3E6FC4', '#8FB2E8'],              // contraste e contrasteSoft
  AÇO: ['#8CA0C4'],                          // bronze
  CARMESIM: ['#B51E34', '#8E1F2B', '#E04356', '#C4414F'],
};

/*
  LER COR, INCLUSIVE AS MODERNAS.

  `color-mix()` devolve `color(srgb 0.24 0.43 0.77 / 0.62)`, com os canais
  de 0 a 1 e não de 0 a 255. Ler aqueles 0,24 como 0–255 já aconteceu neste
  projeto e fez um verificador acusar 1,0:1 numa tela correta. Então os dois
  formatos são normalizados antes de qualquer comparação.
*/
const canais = texto => {
  const t = String(texto);
  const v = (t.match(/[\d.]+/g) || []).map(Number);
  if (/^color\(/.test(t)) return v.slice(0, 3).map(x => Math.round(x * 255));
  return v.slice(0, 3);
};
const doHex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/* Tolerância de 3 por canal: o arredondamento de color-mix não é exato. */
const perto = (a, b) => a.length === 3 && a.every((x, i) => Math.abs(x - b[i]) <= 3);
const papelDaCor = valor => {
  const c = canais(valor);
  for (const [papel, cores] of Object.entries(PAPEIS)) {
    if (cores.some(h => perto(c, doHex(h)))) return papel;
  }
  return `outra (${valor})`;
};

/*
  O VERIFICADOR SE PROVA ANTES DE MEDIR.

  Um teste de cor que classifica errado passa a aprovar a tela errada em
  silêncio, que é pior que teste nenhum. Estes casos têm resposta conhecida
  — inclusive o `color()` de 0 a 1, que é exatamente onde o erro mora.
*/
function provarOVerificador() {
  const casos = [
    ['rgb(62, 111, 196)', 'AZUL'],
    ['rgb(143, 178, 232)', 'AZUL'],
    ['rgb(140, 160, 196)', 'AÇO'],
    ['rgba(142, 31, 43, 0.5)', 'CARMESIM'],
    ['color(srgb 0.243137 0.435294 0.768627 / 0.62)', 'AZUL'],
    ['color(srgb 0.54902 0.627451 0.768627)', 'AÇO'],
    ['rgb(169, 128, 69)', 'outra'],
    ['rgb(94, 127, 94)', 'outra'],
  ];
  let erros = 0;
  for (const [valor, esperado] of casos) {
    const achado = papelDaCor(valor);
    const certo = achado.startsWith(esperado);
    if (!certo) erros++;
    console.log(`  ${certo ? 'ok' : 'ERRO'}  ${valor} → ${achado}`);
  }
  if (erros) {
    console.log('\nO VERIFICADOR ESTÁ ERRADO. Nada do que ele medir abaixo vale.');
    process.exit(2);
  }
  console.log('');
}

/*
  Conteúdo de exemplo. Sem Firestore a bancada abre o mural, o arquivo, os
  Pecados e o registro VAZIOS, e tela vazia não tem estado nenhum para
  medir. O dublê guarda tudo em localStorage sob esta chave.
*/
const SEMENTE = [
  ['mural_cartoes/c1', { tipo: 'pista', titulo: 'Luz sobre o canal', texto: 'Três testemunhas.', x: 0.22, y: 0.28, autor: 'u-m', liberadoParaTodos: true }],
  ['mural_cartoes/c2', { tipo: 'suspeito', titulo: 'O pároco', texto: 'Recusou-se a comentar.', x: 0.58, y: 0.3, autor: 'u-m', liberadoParaTodos: true }],
  ['documentos/d1', { tipo: 'jornal', titulo: 'Luz sobre o canal', veiculo: 'A Gazeta', data: '14/10', corpo: 'Corpo.', liberadoParaTodos: true }],
  ['documentos/d2', { tipo: 'carta', titulo: 'Carta de Beatriz', remetente: 'Beatriz', corpo: 'Queime esta carta.', liberadoParaTodos: true }],
  ['pecados/p1', { nome: 'O Afogado da Ponte', categoria: 'II', revelado: {} }],
  ['pecados/p2', { nome: 'A Voz na Sacristia', categoria: 'IV', revelado: {} }],
  ['fichas/x1', { nome: 'Dominic Vasari', categoria: 'II', dono: '' }],
  ['fichas/x2', { nome: 'Beatriz Venier', categoria: 'III', dono: '' }],
];

/* [página, seletor, gesto, propriedade, papel esperado] */
const CASOS = [
  ['manual', '.ref-busca', 'foco', 'borderTopColor', 'AZUL'],
  ['manual', '.ref-secao[open]>summary', null, 'boxShadow', 'AZUL'],
  ['manual', '.ref-nota', null, 'borderLeftColor', 'AÇO'],
  ['blasfemias', '.ref-secao[open]>summary', null, 'backgroundColor', 'AZUL'],
  ['blasfemias', '.ref-cabeca h2', null, 'color', 'AÇO'],
  ['documentos', '.arquivo-item.aberto', null, 'borderTopColor', 'AZUL'],
  ['documentos', '.arquivo-busca', 'foco', 'borderTopColor', 'AZUL'],
  ['documentos', '.arquivo-corpo-texto', 'foco', 'borderTopColor', 'AZUL'],
  ['documentos', '.arquivo-pessoas button[data-ligado="sim"]', null, 'borderTopColor', 'AZUL'],
  ['documentos', '.arquivo-item[data-novo="sim"]', null, 'borderLeftColor', 'AZUL'],
  ['documentos', '.doc-campos span', null, 'color', 'AÇO'],
  ['documentos', '.arquivo-pendurar', null, 'borderTopColor', 'AÇO'],
  ['pecados', '.pecados-item.aberto', null, 'borderTopColor', 'AZUL'],
  ['pecados', '.pecados-campo textarea', 'foco', 'borderTopColor', 'AZUL'],
  ['pecados', '.pecados-revelar[data-ligado="sim"]', null, 'borderTopColor', 'AZUL'],
  ['pecados', '.pecados-executar', null, 'borderTopColor', 'CARMESIM'],
  ['investigacao', '.mural-cartao.ligando', null, 'outlineColor', 'AZUL'],
  ['investigacao', '.mural-busca', 'foco', 'borderTopColor', 'AZUL'],
  ['investigacao', '.mural-acao.perigo', null, 'borderTopColor', 'CARMESIM'],
  ['fichascain', '.registro-cartao.aberto', null, 'borderTopColor', 'AZUL'],
  ['fichascain', '.registro-remover', null, 'borderTopColor', 'CARMESIM'],
  ['fichascain', '.cain-aba', null, 'color', 'AÇO'],
  ['fichascain', '.cain-campo input', 'foco', 'borderBottomColor', 'AZUL'],
  ['fichascain', '.cain-interruptor[data-ligado="sim"]', null, 'borderTopColor', 'AZUL'],
];

(async () => {
  console.log('provando o verificador antes de usá-lo:');
  provarOVerificador();

  const nav = await chromium.launch({
    executablePath: process.env.CHROME || process.env.CHROMIUM_PATH
      || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome',
    args: ['--no-sandbox'],
  });
  const porPagina = new Map();
  for (const caso of CASOS) {
    if (!porPagina.has(caso[0])) porPagina.set(caso[0], []);
    porPagina.get(caso[0]).push(caso);
  }

  const falhas = [];
  let semTela = 0;
  for (const [pagina, casos] of porPagina) {
    const p = await nav.newPage({ viewport: { width: 1440, height: 900 } });
    await p.addInitScript(s => localStorage.setItem('dinastia-isolated-store', JSON.stringify(s)), SEMENTE);
    try {
      await p.goto(`${BASE}?pagina=${pagina}&tema=veneziano&mestre`, { waitUntil: 'networkidle', timeout: 30000 });
      await p.waitForTimeout(1300);
      /* Os estados só existem depois de um gesto. */
      await p.evaluate(() => {
        document.querySelector('.arquivo-item, .pecados-item, .registro-cartao')?.click();
      });
      await p.waitForTimeout(700);
      await p.evaluate(() => {
        for (const s of document.querySelectorAll('.ref-secao')) s.setAttribute('open', '');
        document.querySelector('.mural-cartao')?.classList.add('ligando');
        for (const b of document.querySelectorAll(
          '.arquivo-pessoas button, .pecados-revelar, .cain-interruptor, .mural-plateia-todos',
        )) b.setAttribute('data-ligado', 'sim');
        const novo = document.querySelector('.arquivo-item:not(.aberto)');
        if (novo) novo.setAttribute('data-novo', 'sim');
      });
      await p.waitForTimeout(400);

      console.log(`== ${pagina}`);
      for (const [, sel, gesto, prop, esperado] of casos) {
        const valor = await p.evaluate(async ([sel, gesto, prop]) => {
          const e = document.querySelector(sel);
          if (!e) return null;
          if (gesto === 'foco') e.focus();
          /* A transição de borda é de .18s a .2s: medir antes do fim lê uma
             cor interpolada, que não é cor nenhuma. */
          await new Promise(r => setTimeout(r, 450));
          return getComputedStyle(e)[prop];
        }, [sel, gesto, prop]);

        if (valor === null) {
          semTela++;
          console.log(`   --  ${sel} (não está nesta tela)`);
          continue;
        }
        const papel = papelDaCor(valor);
        const ok = papel === esperado;
        if (!ok) falhas.push(`${pagina} ${sel} ${prop}: ${papel}, esperado ${esperado}`);
        console.log(`  ${ok ? 'ok  ' : 'FALHA'} ${sel.padEnd(42)} ${prop} = ${papel}`);
      }
    } catch (erro) {
      falhas.push(`${pagina}: não abriu — ${String(erro).slice(0, 70)}`);
      console.log(` FALHA ${pagina}: ${String(erro).slice(0, 70)}`);
    }
    await p.close();
  }
  await nav.close();

  if (semTela) console.log(`\n${semTela} ponto(s) não estavam na tela e não foram medidos.`);
  if (falhas.length) {
    console.log(`\n${falhas.length} fora da regra das três cores:`);
    for (const f of falhas) console.log(`  · ${f}`);
    process.exit(1);
  }
  console.log('\nok: nas seis telas, azul é estado, carmesim é dano e aço é matéria.');
})();
