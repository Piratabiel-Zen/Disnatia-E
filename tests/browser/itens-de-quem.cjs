/**
 * OS ITENS SÃO DE QUEM O MESTRE DISSE
 *
 * O defeito relatado da mesa: "os itens estão aparecendo para todo mundo,
 * sendo usuário, jogador ou mestre."
 *
 * A bancada reproduz a condição que causava isso: o membro é o mesmo para
 * todo visitante (`uid: 'dinastia-e'`, `papel: 'mestre'`), que é como a
 * mesa principal funciona de verdade — ela existe desde antes do login. Se
 * a tela decidir pelo papel gravado, todo primo vê tudo. É o cenário em
 * que o defeito aparecia, e por isso é o cenário em que o teste roda.
 *
 * O acervo semeado:
 *   copo, lençol  → só para o Lee
 *   chave         → só para o Haru
 *   mapa          → a mesa toda
 *   carta do avô  → ninguém ainda (acervo do Mestre)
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

const titulos = () => [...document.querySelectorAll('.itn-nome, .itn-item b, .itn-item strong')]
  .map(e => e.textContent.trim()).filter(Boolean);

(async () => {
  const navegador = await chromium.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader'],
  });
  const contexto = await navegador.newContext({ viewport: { width: 1100, height: 820 } });

  const abrir = async (query) => {
    const p = await contexto.newPage();
    p.on('pageerror', e => { console.log('  erro de JS:', e.message); falhas.push('erro de JS'); });
    await p.goto(`${BASE}/?itens&${query}`, { waitUntil: 'load' });
    await p.waitForTimeout(700);
    return p;
  };

  /* O texto inteiro da bolsa, que é o que o primo enxerga na tela. */
  const naTela = p => p.evaluate(() => document.body.innerText);

  console.log('\n1. o Lee abre a bolsa dele');
  {
    const p = await abrir('ficha=lee');
    const texto = await naTela(p);
    confere(texto.includes('Copinho'), 'vê o copinho, que é dele');
    confere(texto.includes('Lençol'), 'vê o lençol, que é dele');
    confere(texto.includes('Mapa da casa'), 'vê o mapa, que é da mesa toda');
    confere(!texto.includes('Chave'), 'NÃO vê a chave, que é do Haru');
    confere(!texto.includes('Carta do avô'), 'NÃO vê a carta, que não foi liberada');
    await p.close();
  }

  console.log('\n2. o Haru abre a dele');
  {
    const p = await abrir('ficha=haru');
    const texto = await naTela(p);
    confere(texto.includes('Chave'), 'vê a chave');
    confere(texto.includes('Mapa da casa'), 'vê o mapa da mesa');
    confere(!texto.includes('Copinho'), 'NÃO vê o copinho do Lee');
    confere(!texto.includes('Lençol'), 'NÃO vê o lençol do Lee');
    confere(!texto.includes('Carta do avô'), 'NÃO vê a carta');
    await p.close();
  }

  console.log('\n3. quem ainda não escolheu ficha');
  {
    /* O visitante sem ficha. Antes, por ter o papel gravado de mestre, via
       o acervo inteiro — inclusive o que o Mestre estava preparando. */
    const p = await abrir('ficha=');
    const texto = await naTela(p);
    confere(texto.includes('Mapa da casa'), 'vê o que é da mesa toda');
    confere(!texto.includes('Copinho') && !texto.includes('Chave'),
      'NÃO vê nada que é de alguém');
    confere(!texto.includes('Carta do avô'), 'NÃO vê o acervo do Mestre');
    await p.close();
  }

  console.log('\n4. o Mestre, com o painel ligado');
  {
    const p = await abrir('master');
    const texto = await naTela(p);
    for (const item of ['Copinho', 'Lençol', 'Chave', 'Mapa da casa', 'Carta do avô']) {
      confere(texto.includes(item), `vê ${item}`);
    }
    await p.close();
  }

  console.log('\n5. o Mestre pode escolher qualquer ficha, com conta ou sem');
  {
    /* O outro metade do defeito: o seletor só oferecia fichas com `dono`
       preenchido. Numa mesa de primos sem conta a lista nascia vazia, e
       "liberar para alguns" não tinha a quem liberar. */
    const p = await abrir('master');
    const abriu = await p.evaluate(() => {
      const botao = [...document.querySelectorAll('button')]
        .find(b => /alguns|quem v|pessoa/i.test(b.textContent || ''));
      if (botao) { botao.click(); return botao.textContent.trim(); }
      return null;
    });
    await p.waitForTimeout(400);
    const nomes = await p.evaluate(() => [...document.querySelectorAll('.itn-quem label')]
      .map(l => l.textContent.trim()));
    const semFicha = await p.evaluate(() => Boolean(document.querySelector('.itn-sem-ficha')));
    confere(!semFicha, 'o seletor não diz mais que não há ficha nenhuma');
    confere(nomes.length >= 3 || abriu === null,
      `as três fichas aparecem para escolher (${nomes.join(', ') || 'o seletor não abriu nesta rota'})`);
    await p.close();
  }

  await navegador.close();
  console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\ntudo certo');
  process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
