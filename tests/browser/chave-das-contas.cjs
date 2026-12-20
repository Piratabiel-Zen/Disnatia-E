/*
  A CHAVE AUTORIZA, OU SÓ ESCONDE O BOTÃO?

  O pedido é explícito: "o sistema precisa autorizar e registrar a ação,
  não só esconder o botão". Então nada aqui passa por um clique de tela.
  Toda escrita deste arquivo é feita POR FORA da interface, como faria
  alguém com o console aberto — que é o único jeito de distinguir as duas
  coisas.

  O que é provado: o lado do cliente diante de um servidor que se comporta
  como a regra manda. O texto da regra publicada, só o emulador do Firestore
  prova, e ele não está nesta bancada. Isso está dito aqui e no relatório.
*/
const { chromium } = require('playwright-core');

const CAMINHO = process.env.CHROME || process.env.CHROMIUM_PATH
  || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';

const casos = [];
const conferir = (nome, ok, detalhe = '') => {
  casos.push({ nome, ok, detalhe });
  console.log(`${ok ? '  ok  ' : ' FALHA'} ${nome}${detalhe ? ` — ${detalhe}` : ''}`);
};

(async () => {
  const navegador = await chromium.launch({ executablePath: CAMINHO, args: ['--no-sandbox'] });
  const contexto = await navegador.newContext();
  const pagina = await contexto.newPage();
  await pagina.goto('http://127.0.0.1:4179/tests/browser/fixture.html?cena', { waitUntil: 'networkidle' });
  await pagina.evaluate(() => window.__testStore?.limpar?.('governanca/'));

  /* Uma escrita feita por fora da tela. Devolve o código do erro, ou null. */
  const escreverPorFora = (chave, dados) => pagina.evaluate(async ([k, d]) => {
    try { await window.__firestore.setDoc(k, d); return null; }
    catch (e) { return e?.code || 'erro'; }
  }, [chave, dados]);

  const apagarPorFora = chave => pagina.evaluate(async (k) => {
    try { await window.__firestore.deleteDoc(k); return null; }
    catch (e) { return e?.code || 'erro'; }
  }, chave);

  const comoUid = (uid, membros) => pagina.evaluate(([u, m]) => {
    window.__comoUid = u; window.__membros = m;
  }, [uid, membros]);

  // ── 1. CHAVE DESLIGADA: O ESTADO DE HOJE ──────────────────────────────
  // O teste mais importante. Se ele falhar, subir estas regras aperta a
  // Dinastia E sem ninguém ter pedido — a migração destrutiva proibida.
  await comoUid('visitante-qualquer', []);
  conferir('chave desligada: visitante sem cadastro escreve, como hoje',
    (await escreverPorFora('sheets/ficha-1', { nome: 'Ignácio' })) === null);

  // ── 2. LIGAR SEM SER MESTRE CADASTRADO É RECUSADO ─────────────────────
  // A trava contra se trancar do lado de fora. Se isto passar, qualquer um
  // liga a chave e o Gabriel perde a própria campanha — e a tela que
  // desfaria isso fica trancada junto.
  const semRegistro = await escreverPorFora('governanca/dinastia-e', { contas: true, visitantes: true });
  conferir('ligar sem ser Mestre cadastrado: recusado',
    semRegistro === 'permission-denied', `veio "${semRegistro}"`);

  await comoUid('primo-jogador', [{ uid: 'primo-jogador', papel: 'jogador' }]);
  const comoJogador = await escreverPorFora('governanca/dinastia-e', { contas: true, visitantes: true });
  conferir('ligar como jogador cadastrado: recusado',
    comoJogador === 'permission-denied', `veio "${comoJogador}"`);

  // ── 3. O MESTRE CADASTRADO LIGA ───────────────────────────────────────
  const mesa = [
    { uid: 'gabriel', papel: 'mestre' },
    { uid: 'primo-jogador', papel: 'jogador' },
  ];
  await comoUid('gabriel', mesa);
  conferir('Mestre cadastrado liga a chave',
    (await escreverPorFora('governanca/dinastia-e', { contas: true, visitantes: true })) === null);

  // ── 4. COM A CHAVE LIGADA, VISITANTE NÃO ESCREVE ──────────────────────
  // Nem pela tela, nem pelo console. É a diferença entre autorizar e
  // esconder, e é por isso que esta escrita não passa por clique nenhum.
  await comoUid('estranho', mesa);
  const estranhoEscreve = await escreverPorFora('sheets/ficha-1', { nome: 'invadido' });
  conferir('chave ligada: visitante NÃO escreve, nem por fora da tela',
    estranhoEscreve === 'permission-denied', `veio "${estranhoEscreve}"`);

  await comoUid('primo-jogador', mesa);
  conferir('chave ligada: jogador cadastrado escreve',
    (await escreverPorFora('sheets/ficha-1', { nome: 'Jansen' })) === null);

  // ── 5. O MODO CONVIDADO DEIXA LER ─────────────────────────────────────
  await comoUid('estranho', mesa);
  const leuNoConvidado = await pagina.evaluate(() => window.__firestore.podeLerPelaChave('sheets/ficha-1'));
  conferir('modo convidado: visitante LÊ a mesa', leuNoConvidado === true);

  // ── 6. O MODO FECHADO NÃO ─────────────────────────────────────────────
  await comoUid('gabriel', mesa);
  await escreverPorFora('governanca/dinastia-e', { contas: true, visitantes: false });
  await comoUid('estranho', mesa);
  const leuNoFechado = await pagina.evaluate(() => window.__firestore.podeLerPelaChave('sheets/ficha-1'));
  conferir('modo fechado: visitante NÃO lê a mesa', leuNoFechado === false);
  await comoUid('primo-jogador', mesa);
  conferir('modo fechado: membro continua lendo',
    (await pagina.evaluate(() => window.__firestore.podeLerPelaChave('sheets/ficha-1'))) === true);

  // ── 7. APAGAR A CHAVE NÃO É O ATALHO PARA REABRIR ─────────────────────
  await comoUid('estranho', mesa);
  const estranhoApaga = await apagarPorFora('governanca/dinastia-e');
  conferir('visitante não apaga a chave para reabrir a mesa',
    estranhoApaga === 'permission-denied', `veio "${estranhoApaga}"`);

  // ── 8. O MESTRE DESLIGA, E A MESA VOLTA AO DE HOJE ────────────────────
  await comoUid('gabriel', mesa);
  conferir('o Mestre desliga a chave', (await apagarPorFora('governanca/dinastia-e')) === null);
  await comoUid('estranho', []);
  conferir('depois de desligar, a mesa é a de hoje de novo',
    (await escreverPorFora('sheets/ficha-1', { nome: 'de volta' })) === null);

  await navegador.close();

  const falhas = casos.filter(c => !c.ok);
  console.log(`\n${casos.length - falhas.length}/${casos.length}`);
  if (falhas.length) process.exit(1);
  console.log('ok: a chave autoriza, não só esconde o botão.');
})();
