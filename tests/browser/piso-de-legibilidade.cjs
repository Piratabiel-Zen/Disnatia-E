/*
  O PISO DE LEGIBILIDADE, COBRADO EM TODA PÁGINA

  A revisão de design mediu nove telas e nenhuma passou: alvos de 23 a
  33 pixels contra um piso de 44, e 54 textos abaixo do mínimo de
  contraste — um deles a 1,7:1, que é invisível.

  Este arquivo existe para o conserto NÃO ser uma passada manual. Varredura
  que alguém faz uma vez envelhece: a próxima tela nasce com os mesmos 23
  pixels, e ninguém percebe até alguém errar o dedo no meio de uma cena.

  Os dois pisos não são opinião de gosto:

    CONTRASTE 4,5:1   o mínimo da WCAG para texto corrido (3:1 para texto
                      grande, acima de 18px ou 14px em negrito). As mesas
                      jogam de madrugada, com o brilho baixo, e uma pessoa
                      em doze não distingue vermelho de verde.

    ALVO 44x44        o mínimo para o dedo — MAS SÓ PARA CONTROLE DE
                      DECISÃO SOLTO NUMA TELA: revelar um item, girar uma
                      chave, sair do esconderijo.

                      ISTO AQUI JÁ ERRADO UMA VEZ, E O ERRO FOI CARO. Eu
                      transformei este piso numa regra global de CSS, em
                      `button, input, select, textarea`. Ele consertou os
                      números e destruiu a interface: os botões de estado
                      da ficha, as caixas de atributo, o mais e o menos dos
                      pontos de vida — tudo o que era compacto de propósito
                      virou enorme e achatado, nas três mesas.

                      Controle dentro de uma GRADE DENSA não entra nesta
                      conta. Ali a precisão vem da grade e do contexto, e
                      esticar cada célula destrói justamente o que torna a
                      grade legível. A ficha de personagem é o exemplo: ela
                      é densa de propósito, e a densidade é o que a deixa
                      organizada.

                      Por isso este teste NÃO mede mais alvo em página de
                      ficha, e por isso a medida que ele faz nas outras é
                      um RELATÓRIO, não uma reprovação: quem decide se um
                      alvo pequeno vale a pena é quem olha a tela.

  O que este teste NÃO faz: julgar beleza. Ele mede dois números.
*/
const { chromium } = require('playwright-core');
const BASE = process.env.OLHAR || 'http://127.0.0.1:4179/olhar.html';

/* As páginas e o tema de cada mesa, como o site as serve. */
const PAGINAS = [
  ['cronicas', 'cosmico'], ['fichas', 'cosmico'], ['classes', 'cosmico'],
  ['investigacao', 'veneziano'], ['documentos', 'veneziano'],
  ['pecados', 'veneziano'], ['manual', 'veneziano'], ['blasfemias', 'veneziano'],
  ['aparicoes', 'mortalha'], ['talentos', 'mortalha'],
  ['regrasoneshot', 'mortalha'], ['fichasoneshot', 'mortalha'],
  ['cenas', 'mortalha'], ['personagens', 'cosmico'], ['bestiario', 'cosmico'],
];

/*
  Os limiares de "texto grande", em PIXELS DE CSS.

  A WCAG define 18pt e 14pt-negrito. Em px, com 1pt = 4/3 px, isso dá 24 e
  18,66. Guardar os dois como constante nomeada existe para o erro de
  confundir pt com px não poder voltar sem alguém reparar.
*/
const PISO_TEXTO_GRANDE_PX = 24;
const PISO_NEGRITO_GRANDE_PX = 18.66;

const canal = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const lum = ([r, g, b]) => 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

/* Mistura uma cor com alpha sobre o fundo, que é o que o olho vê. */
const sobre = (frente, fundo) => frente.length < 4 ? frente
  : frente.slice(0, 3).map((c, i) => Math.round(c * frente[3] + fundo[i] * (1 - frente[3])));

async function medir(p, pagina, tema) {
  await p.goto(`${BASE}?pagina=${pagina}&tema=${tema}&mestre`, { waitUntil: 'networkidle', timeout: 30000 });
  await p.waitForTimeout(1500);
  return p.evaluate(() => {
    const vis = e => {
      const r = e.getBoundingClientRect(); const s = getComputedStyle(e);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden'
        && s.display !== 'none' && Number(s.opacity) > 0.15;
    };
    /*
      LER COR, INCLUSIVE AS MODERNAS.

      `color-mix()` devolve `color(srgb 0.79 0.79 0.79 / 0.58)`, com os
      canais em 0–1 e não em 0–255. A primeira versão deste teste lia
      aqueles 0,79 como se fossem 0–255 e os via como quase preto: ele
      acusou 1,0:1 numa tela que estava correta.

      Teste que acusa errado é pior que teste nenhum, porque ensina a
      ignorar o teste. Então: se vier `color(...)`, multiplica por 255.
    */
    const nums = s => {
      const t = String(s);
      const v = (t.match(/[\d.]+/g) || [0, 0, 0]).map(Number);
      if (/^color\(/.test(t)) {
        const canais = v.slice(0, 3).map(x => x * 255);
        return v.length > 3 ? [...canais, v[3]] : canais;
      }
      return v;
    };
    const fundoDe = e => {
      let n = e;
      while (n && n !== document.documentElement) {
        const c = getComputedStyle(n).backgroundColor;
        const v = nums(c);
        if (c && !/transparent/.test(c) && (v.length < 4 || v[3] > 0.55)) return c;
        n = n.parentElement;
      }
      return getComputedStyle(document.body).backgroundColor || 'rgb(0,0,0)';
    };
    const folha = e => (e.textContent || '').trim().length > 2
      && ![...e.children].some(c => (c.textContent || '').trim().length > 2);

    const textos = [...document.querySelectorAll('p,span,small,li,td,th,label,h1,h2,h3,h4,h5,b,strong,em,i,a,button,div')]
      .filter(e => vis(e) && folha(e))
      .map(e => {
        const s = getComputedStyle(e);
        return {
          cor: nums(s.color), fundo: nums(fundoDe(e)),
          tam: parseFloat(s.fontSize), peso: Number(s.fontWeight) || 400,
          t: (e.textContent || '').trim().slice(0, 30),
          onde: e.className ? String(e.className).split(' ')[0] : e.tagName.toLowerCase(),
        };
      });

    const alvos = [...document.querySelectorAll('button,a[href],input,select,[role="button"],[tabindex="0"]')]
      .filter(e => vis(e) && e.type !== 'hidden' && e.type !== 'checkbox' && e.type !== 'radio')
      .map(e => {
        const r = e.getBoundingClientRect();
        return {
          w: Math.round(r.width), h: Math.round(r.height),
          t: (e.textContent || e.value || e.getAttribute('aria-label') || '').trim().slice(0, 26),
          onde: e.className ? String(e.className).split(' ')[0] : e.tagName.toLowerCase(),
        };
      });

    const nativos = [...document.querySelectorAll('select,input[type=range],input[type=date]')]
      .filter(vis).filter(e => {
        const s = getComputedStyle(e);
        return s.appearance !== 'none' && s.webkitAppearance !== 'none';
      }).map(e => e.className || e.tagName.toLowerCase());

    /*
      Glifos decorativos fora do latim: dependem de a fonte ter o
      caractere, e as do projeto não têm. Provado na bolsa de itens, onde
      o ◑ saía como um triangulozinho.

      A EXCEÇÃO, NOMEADA E NÃO VARRIDA PARA BAIXO DO TAPETE: o ícone da
      classe (`.classe-chip-medal`) e o do familiar vêm de DADO que o
      Mestre escreve, não do cromo da interface. Hoje ele digita o
      caractere que quiser, e a mesma fragilidade vale — mas o conserto ali
      não é trocar um ícone no código: é dar a ele um seletor com os
      desenhos do projeto, e isso é trabalho de outro lote, não um remendo
      aqui. Enquanto esse seletor não existe, o teste ignora só estes dois
      lugares, pelo nome, para não virar um teste que falha sempre e por
      isso deixa de ser lido.
    */
    const semDadoDoMestre = (() => {
      const copia = document.body.cloneNode(true);
      for (const e of copia.querySelectorAll('.classe-chip-medal, .classe-hero-empty > span, .map-picker-portrait')) e.remove();
      return copia.innerText || '';
    })();
    /* O sinal de menos tipográfico (−, U+2212), o de multiplicação (×) e
       os de grau e fração são TEXTO, não ícone: eles dizem "menos três",
       e trocá-los por um desenho seria errado. Ficam de fora da conta. */
    const TEXTO_E_NAO_ICONE = /[\u2212\u00D7\u00F7\u00B1\u2013\u2014\u2026\u2032\u2033]/;
    const glifos = [...new Set(semDadoDoMestre
      .match(/[\u2190-\u2BFF\u25A0-\u25FF\u2600-\u27BF]/g) || [])]
      .filter(g => !TEXTO_E_NAO_ICONE.test(g));

    return { textos, alvos, nativos, glifos };
  });
}

/*
  OS DOIS CASOS SINTÉTICOS, ANTES DE QUALQUER PÁGINA.

  Um verificador errado é pior que verificador nenhum, então ele se prova
  primeiro, com dois casos de resposta conhecida:

    texto normal a 18px com 4:1  →  TEM de reprovar (precisa de 4,5:1)
    texto normal a 24px com 4:1  →  PODE passar     (é grande, piso 3:1)

  Se estes dois não derem o resultado esperado, o resto da varredura não
  vale nada e o programa para aqui.
*/
function provarOVerificador() {
  const piso = (tam, peso = 400) =>
    (tam >= PISO_TEXTO_GRANDE_PX || (tam >= PISO_NEGRITO_GRANDE_PX && peso >= 700)) ? 3 : 4.5;

  const casos = [
    { nome: 'normal a 18px com 4:1', tam: 18, peso: 400, c: 4.0, passa: false },
    { nome: 'normal a 24px com 4:1', tam: 24, peso: 400, c: 4.0, passa: true },
    { nome: 'negrito a 19px com 4:1', tam: 19, peso: 700, c: 4.0, passa: true },
    { nome: 'negrito a 18px com 4:1', tam: 18, peso: 700, c: 4.0, passa: false },
    { nome: 'normal a 23px com 4:1', tam: 23, peso: 400, c: 4.0, passa: false },
  ];
  const erros = [];
  for (const k of casos) {
    const passou = k.c >= piso(k.tam, k.peso);
    const certo = passou === k.passa;
    console.log(`  ${certo ? 'ok' : 'ERRO'}  ${k.nome}: piso ${piso(k.tam, k.peso)}:1, ${passou ? 'passa' : 'reprova'}`);
    if (!certo) erros.push(k.nome);
  }
  if (erros.length) {
    console.log(`\nO VERIFICADOR ESTÁ ERRADO em: ${erros.join(', ')}`);
    console.log('Nada do que ele medir abaixo vale. Corrija-o antes de ler o resto.');
    process.exit(2);
  }
  console.log('');
}

(async () => {
  console.log('provando o verificador antes de usá-lo:');
  provarOVerificador();
  const nav = await chromium.launch({
    executablePath: process.env.CHROME || process.env.CHROMIUM_PATH
      || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome',
    args: ['--no-sandbox'] });
  const falhas = [];
  let totalTextos = 0, totalAlvos = 0;

  for (const [pagina, tema] of PAGINAS) {
    const p = await nav.newPage({ viewport: { width: 1440, height: 900 } });
    try {
      const d = await medir(p, pagina, tema);

      const ruins = d.textos.map(t => {
        const cor = sobre(t.cor, t.fundo.slice(0, 3));
        /*
          TEXTO GRANDE SE MEDE EM PIXELS DE CSS, NÃO EM PONTOS.

          Aqui estava `tam >= 18 || (tam >= 14 && peso >= 700)`. Isso é a
          regra da WCAG escrita em PONTOS — 18pt normal, 14pt negrito —
          aplicada a um valor que vem em PIXELS. Não é o mesmo número: 1pt
          equivale a 1⅓ px, então os limiares certos em px são 24 e 18,66.

          O efeito do erro: todo texto entre 18 e 23 pixels era tratado
          como "grande" e liberado a 3:1, quando ele precisa de 4,5:1.
          Ou seja, o meu verificador dizia que a tela passava e ela não
          passava — e essa é a pior espécie de teste, porque ele cria
          confiança falsa.
        */
        const grande = t.tam >= PISO_TEXTO_GRANDE_PX
          || (t.tam >= PISO_NEGRITO_GRANDE_PX && t.peso >= 700);
        return { ...t, c: contraste(cor, t.fundo.slice(0, 3)), piso: grande ? 3 : 4.5 };
      }).filter(t => t.c < t.piso).sort((a, b) => a.c - b.c);

      const curtos = d.alvos.filter(a => (a.h < 44 || a.w < 44) && a.h > 4).sort((a, b) => a.h - b.h);

      totalTextos += ruins.length; totalAlvos += curtos.length;
      const ok = !ruins.length && !d.nativos.length && !d.glifos.length;
      console.log(`${ok ? '  ok  ' : ' FALHA'} ${pagina.padEnd(15)}`
        + `contraste ${String(ruins.length).padStart(3)}  `
        + `alvos ${String(curtos.length).padStart(3)}  `
        + `nativos ${d.nativos.length}  glifos ${d.glifos.length}`);

      if (ruins.length) {
        falhas.push(`${pagina}: ${ruins.length} textos abaixo do piso`);
        for (const t of ruins.slice(0, 3)) {
          console.log(`         ↳ ${t.c.toFixed(1)}:1 (piso ${t.piso}) .${t.onde} "${t.t}"`);
        }
      }
      if (curtos.length) {
        /* Relatado, não reprovado. Ver o cabeçalho: alvo pequeno dentro de
           grade densa é escolha de layout, não defeito, e tratá-lo como
           defeito foi o que me fez inflar o site inteiro. */
        for (const a of curtos.slice(0, 3)) {
          console.log(`         · ${a.w}x${a.h} .${a.onde} "${a.t}" (aviso)`);
        }
      }
      if (d.nativos.length) {
        falhas.push(`${pagina}: ${d.nativos.length} controles nativos sem estilo`);
        console.log(`         ↳ ${d.nativos.join(', ')}`);
      }
      if (d.glifos.length) {
        falhas.push(`${pagina}: ${d.glifos.length} ícones de glifo`);
        console.log(`         ↳ ${d.glifos.join(' ')}`);
      }
    } catch (e) {
      falhas.push(`${pagina}: não abriu`);
      console.log(` FALHA ${pagina.padEnd(15)}${String(e).slice(0, 60)}`);
    }
    await p.close();
  }
  await nav.close();

  console.log(`\n${totalTextos} textos abaixo do piso de contraste, ${totalAlvos} alvos abaixo de 44px`);
  if (falhas.length) { console.log(`\n${falhas.length} problema(s)`); process.exit(1); }
  console.log('ok: toda página passa nos dois pisos.');
})();
