/**
 * A BARRA DO MESTRE
 *
 * O que ela conserta: antes, a mesa de som, o vigia do esconderijo, o
 * começo da caçada e o bilhete apareciam TODOS assim que a noite entrava,
 * flutuando sobre o mapa — e o mapa é a coisa que a mesa está olhando.
 *
 * E o que ela não pode quebrar: nenhum painel some, nenhum muda de lugar.
 * A barra decide qual abre; os painéis são os mesmos que já estavam em
 * produção.
 */
const { chromium } = require('playwright');

const CHROME = process.env.CHROME || process.env.CHROMIUM_PATH
  || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const BASE = 'http://127.0.0.1:4179';

const falhas = [];
const confere = (certo, oque) => {
  if (certo) console.log(`  ok   ${oque}`);
  else { console.log(`  FALHA ${oque}`); falhas.push(oque); }
};

/*
  Os painéis do mestre, pela classe raiz de cada um.

  A mesa de som aceita DUAS classes porque ela nasce recolhida: `.msom-abrir`
  é o botão que a abre, `.msom` é o painel aberto. Estar montada é o que
  importa aqui — a barra decide se ela EXISTE, e abrir o conteúdo dela
  continua sendo um segundo gesto, como sempre foi.

  O vigia do esconderijo é o caso oposto: ele devolve `null` quando ninguém
  se escondeu, e isso está certo. Um painel "No escuro" vazio seria uma
  pergunta sem assunto. Por isso ele não pode ser exigido numa bancada em
  que ninguém entrou no armário.
*/
const PAINEIS = { som: '.msom, .msom-abrir', cacada: '.cc', bilhete: '.eb' };
const SO_COM_ASSUNTO = { vigia: '.vig' };

const abertos = () => Object.entries({
  som: '.msom, .msom-abrir', vigia: '.vig', cacada: '.cc', bilhete: '.eb',
}).filter(([, sel]) => document.querySelector(sel)).map(([nome]) => nome);

(async () => {
  const navegador = await chromium.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader'],
  });
  const contexto = await navegador.newContext({ viewport: { width: 1280, height: 860 } });
  const p = await contexto.newPage();
  p.on('pageerror', e => { console.log('  erro de JS:', e.message); falhas.push('erro de JS'); });

  await p.goto(`${BASE}/?noite&map&master`, { waitUntil: 'load' });
  await p.waitForTimeout(3200);

  const tocar = async (nome) => {
    await p.evaluate((n) => [...document.querySelectorAll('.bdm-botao')]
      .find(b => b.textContent.trim() === n)?.click(), nome);
    await p.waitForTimeout(400);
  };

  console.log('\n1. a noite começa com o mapa limpo');
  {
    const nomes = await p.evaluate(() => [...document.querySelectorAll('.bdm-botao')]
      .map(b => b.textContent.trim()));
    confere(nomes.length === 4, `a barra tem os quatro grupos (${nomes.join(', ')})`);
    confere(JSON.stringify(nomes) === JSON.stringify(['Pressão', 'Revelar', 'Ambiente', 'Mais ações']),
      'nos nomes e na ordem do pedido, com "Mais ações" por último');

    const noComeco = await p.evaluate(abertos);
    confere(noComeco.length === 0,
      `nenhum painel aberto no começo (${noComeco.join(', ') || 'nenhum'})`);
  }

  console.log('\n2. um grupo por vez');
  {
    await tocar('Ambiente');
    let agora = await p.evaluate(abertos);
    confere(agora.includes('som'), `Ambiente abre a mesa de som (${agora.join(', ')})`);
    confere(agora.length === 1, 'e só ela');

    await tocar('Pressão');
    agora = await p.evaluate(abertos);
    confere(!agora.includes('som'), 'trocar de grupo fecha o anterior');
    confere(agora.includes('cacada') || agora.includes('vigia'),
      `Pressão abre a condução ao vivo (${agora.join(', ')})`);

    await tocar('Revelar');
    agora = await p.evaluate(abertos);
    confere(agora.includes('bilhete'), `Revelar abre o bilhete (${agora.join(', ')})`);
    confere(!agora.includes('cacada') && !agora.includes('vigia'), 'e fecha a Pressão');

    /* Um segundo toque no grupo aberto devolve o mapa, sem procurar um X. */
    await tocar('Revelar');
    agora = await p.evaluate(abertos);
    confere(agora.length === 0, 'tocar de novo no grupo aberto fecha e devolve o mapa');
  }

  console.log('\n3. a barra diz qual grupo está aberto');
  {
    /* No toque não existe pairar: o mestre precisa saber olhando, não
       tentando. */
    await tocar('Ambiente');
    const marcado = await p.evaluate(() => [...document.querySelectorAll('.bdm-botao')]
      .filter(b => b.dataset.aberto === 'sim').map(b => b.textContent.trim()));
    confere(marcado.length === 1 && marcado[0] === 'Ambiente',
      `só o grupo aberto fica marcado (${marcado.join(', ') || 'nenhum'})`);
    const ariaOk = await p.evaluate(() => [...document.querySelectorAll('.bdm-botao')]
      .every(b => b.getAttribute('aria-expanded') === (b.dataset.aberto === 'sim' ? 'true' : 'false')));
    confere(ariaOk, 'e o aria-expanded acompanha');
  }

  console.log('\n4. a barra não fica em cima de nenhum painel');
  {
    /* Os painéis moram nos cantos de baixo, cada um no seu, com alturas
       combinadas. A barra fica no alto ao centro justamente por isso. */
    for (const [nome, sel] of Object.entries({ ...PAINEIS, ...SO_COM_ASSUNTO })) {
      const grupo = nome === 'som' ? 'Ambiente' : nome === 'bilhete' ? 'Revelar' : 'Pressão';
      await p.evaluate(() => {
        const aberto = [...document.querySelectorAll('.bdm-botao')].find(b => b.dataset.aberto === 'sim');
        if (aberto) aberto.click();
      });
      await p.waitForTimeout(250);
      await tocar(grupo);
      const cruza = await p.evaluate((s) => {
        const a = document.querySelector('.bdm')?.getBoundingClientRect();
        const b = document.querySelector(s)?.getBoundingClientRect();
        if (!a || !b) return null;
        return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      }, sel);
      if (cruza === null) {
        /* Só o vigia tem licença para estar ausente, e só porque ninguém
           se escondeu nesta bancada. */
        confere(nome in SO_COM_ASSUNTO,
          `o painel ${nome} não apareceu, e ele não tem licença para faltar`);
        continue;
      }
      confere(!cruza, `a barra não encosta no painel ${nome}`);
    }
  }

  console.log('\n5. a barra recebe o próprio clique');
  {
    const ok = await p.evaluate(() => [...document.querySelectorAll('.bdm-botao')].every((b) => {
      const c = b.getBoundingClientRect();
      const quem = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2);
      return b === quem || b.contains(quem);
    }));
    confere(ok, 'nenhum botão da barra está atrás de outra coisa');
    const alvo = await p.evaluate(() => Math.min(...[...document.querySelectorAll('.bdm-botao')]
      .map(b => b.getBoundingClientRect().height)));
    confere(alvo >= 40, `o menor alvo da barra tem ${Math.round(alvo)}px`);
  }

  await navegador.close();
  console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\ntudo certo');
  process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
