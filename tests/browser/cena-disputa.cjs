/**
 * A DISPUTA PELO ITEM
 *
 * O critério do pedido, palavra por palavra: "dois cliques, jogadores
 * concorrentes e reconexão não duplicam o item", e "uma ação indevida não
 * entrega, a aquisição autorizada não duplica, e a tela reflete a resposta
 * depois de atraso e reconexão".
 *
 * Os quatro casos, nesta ordem:
 *   1. dois cliques do MESMO jogador no mesmo instante → uma entrega;
 *   2. dois jogadores autorizados brigando → uma entrega, e o outro vê
 *      que perdeu;
 *   3. quem não tem direito → não entrega, e a área nem chega ao cliente;
 *   4. a rede cai → o item CONTINUA lá e dá para tentar de novo.
 *
 * O QUE ESTA CHECAGEM NÃO PROVA: que a regra publicada no Firestore está
 * escrita certo. Aqui o dublê MODELA a regra (recusa escrita sobre
 * documento existente, exige o uid de quem grava). Provar o texto da regra
 * pede o emulador do Firestore, que não existe nesta bancada; o texto é
 * conferido por tests/cena-no-banco.test.mjs, que é menos do que o
 * emulador e mais do que nada.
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

(async () => {
  const navegador = await chromium.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader'],
  });
  /* UM contexto só: a sincronia entre clientes do dublê passa por
     BroadcastChannel e pelo evento `storage`, que não cruzam contextos. */
  const contexto = await navegador.newContext({ viewport: { width: 1280, height: 860 } });

  const abrir = async (query) => {
    const p = await contexto.newPage();
    p.on('pageerror', e => { console.log('  erro de JS:', e.message); falhas.push('erro de JS'); });
    await p.goto(`${BASE}/?cena&semear&${query}`, { waitUntil: 'load' });
    await p.getByRole('button', { name: /A porta do porão/ }).first().click();
    await p.locator('.cena-quadro').waitFor();
    return p;
  };

  /* ── 1. DOIS CLIQUES DO MESMO JOGADOR ──────────────────────────── */
  console.log('\n1. dois cliques do mesmo jogador, no mesmo instante');
  {
    const p = await abrir('uid=haru');
    const amuleto = p.locator('[aria-label*="amuleto" i]').first();
    await amuleto.waitFor();

    /* Os dois cliques saem juntos, sem esperar o primeiro responder. É
       isso que separa esta checagem de um clique-depois-do-outro, que
       qualquer tela passa. */
    await p.evaluate(() => {
      const botao = [...document.querySelectorAll('.cena-ponto')]
        .find(b => /amuleto/i.test(b.getAttribute('aria-label') || ''));
      botao.click(); botao.click();
    });
    await p.waitForTimeout(700);

    const coletas = await p.evaluate(() => (window.__writes || [])
      .filter(k => k.startsWith('cena_coleta/')));
    const gravado = await p.evaluate(() => window.__testStore.get('cena_coleta/porta__amuleto'));
    confere(coletas.length === 1, `uma escrita de coleta só (foram ${coletas.length})`);
    confere(gravado && gravado.uid === 'haru', 'o registro ficou com quem clicou');
    await p.close();
  }

  /* ── 2. DOIS JOGADORES AUTORIZADOS ─────────────────────────────── */
  console.log('\n2. dois jogadores autorizados na mesma porta');
  {
    const haru = await abrir('uid=haru');
    const sakai = await abrir('uid=sakai');
    await sakai.waitForTimeout(300);

    const clicar = pagina => pagina.evaluate(() => {
      const botao = [...document.querySelectorAll('.cena-ponto')]
        .find(b => /amuleto/i.test(b.getAttribute('aria-label') || ''));
      if (botao) botao.click();
    });
    await Promise.all([clicar(haru), clicar(sakai)]);
    await haru.waitForTimeout(900);

    const registro = await haru.evaluate(() => window.__testStore.get('cena_coleta/porta__amuleto'));
    confere(Boolean(registro), 'alguém pegou');
    confere(['haru', 'sakai'].includes(registro?.uid), `e foi um dos dois (${registro?.uid})`);

    /* O perdedor precisa VER que perdeu — não ficar com um botão que
       parece disponível. */
    const perdedor = registro?.uid === 'haru' ? sakai : haru;
    await perdedor.waitForTimeout(400);
    const recado = await perdedor.locator('.cena-recado').textContent().catch(() => '');
    const marcado = await perdedor.evaluate(() => {
      const botao = [...document.querySelectorAll('.cena-ponto')]
        .find(b => /amuleto/i.test(b.getAttribute('aria-label') || ''));
      return botao ? botao.dataset.pego : null;
    });
    confere(marcado === 'sim' || /primeiro|já/i.test(recado || ''),
      'o outro vê que o item já foi');
    await haru.close(); await sakai.close();
  }

  /* ── 3. QUEM NÃO TEM DIREITO ───────────────────────────────────── */
  console.log('\n3. o amuleto é do Haru; o Sakai tenta');
  {
    const sakai = await abrir('uid=sakai&dono=haru');
    await sakai.waitForTimeout(400);

    /* A prova mais forte: a área nem chegou ao cliente. Não é botão
       escondido — é documento não entregue. */
    const temArea = await sakai.evaluate(() => [...document.querySelectorAll('.cena-ponto')]
      .some(b => /amuleto/i.test(b.getAttribute('aria-label') || '')));
    confere(!temArea, 'o ponto do amuleto não chega a existir na tela dele');

    const vazou = await sakai.evaluate(() => document.body.innerHTML.toLowerCase().includes('bronze'));
    confere(!vazou, 'nem o nome do item aparece em lugar nenhum da página');

    /* E se ele chamar a ação por fora da tela, o servidor recusa. */
    const resposta = await sakai.evaluate(async () => {
      try {
        const { setDoc } = await import('/firestore.mjs');
        await setDoc('cena_coleta/porta__amuleto', { uid: 'sakai', areaId: 'amuleto', cenaId: 'porta' });
        return 'passou';
      } catch (e) { return e.code || 'erro'; }
    });
    confere(resposta === 'permission-denied',
      `a escrita por fora da tela é recusada (resposta: ${resposta})`);

    const haru = await abrir('uid=haru&dono=haru');
    await haru.waitForTimeout(300);
    const temParaODono = await haru.evaluate(() => [...document.querySelectorAll('.cena-ponto')]
      .some(b => /amuleto/i.test(b.getAttribute('aria-label') || '')));
    confere(temParaODono, 'e para o dono o ponto está lá');
    await sakai.close(); await haru.close();
  }

  /* ── 4. A REDE CAI ─────────────────────────────────────────────── */
  console.log('\n4. a rede cai no meio da coleta');
  {
    const p = await abrir('uid=haru');
    await p.evaluate(() => { window.__quedaDeRede = true; });
    await p.evaluate(() => {
      const botao = [...document.querySelectorAll('.cena-ponto')]
        .find(b => /amuleto/i.test(b.getAttribute('aria-label') || ''));
      botao.click();
    });
    await p.waitForTimeout(600);

    const recado = await p.locator('.cena-recado').textContent().catch(() => '');
    confere(/de novo/i.test(recado || ''), 'a tela diz para tentar de novo');

    const aindaLa = await p.evaluate(() => [...document.querySelectorAll('.cena-ponto')]
      .some(b => /amuleto/i.test(b.getAttribute('aria-label') || '') && b.dataset.pego === 'nao'));
    confere(aindaLa, 'o item continua na cena — não sumiu sem entregar');

    /* E a segunda tentativa, com a rede de volta, funciona. */
    await p.evaluate(() => { window.__quedaDeRede = false; });
    await p.evaluate(() => {
      const botao = [...document.querySelectorAll('.cena-ponto')]
        .find(b => /amuleto/i.test(b.getAttribute('aria-label') || ''));
      botao.click();
    });
    await p.waitForTimeout(700);
    const gravado = await p.evaluate(() => window.__testStore.get('cena_coleta/porta__amuleto'));
    confere(gravado?.uid === 'haru', 'na segunda tentativa o item é entregue');
    await p.close();
  }

  await navegador.close();
  console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\ntudo certo');
  process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
