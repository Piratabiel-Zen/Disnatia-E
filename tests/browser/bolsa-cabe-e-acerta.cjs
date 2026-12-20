/*
  A BOLSA PRECISA CABER E O DEDO PRECISA ACERTAR

  Medido na tela renderizada, porque a leitura do código não pegava nada
  disto: o cartão do Mestre tinha 86px e carregava foto, nome, selo, "quem
  vê" em 9px, três botões de alcance e a lista de fichas. Os botões ficavam
  com 30x19, 36x19 e 44x19 pixels, contra um piso de 44x44, e os cartões
  vazavam para fora do painel — o último de cada linha saía cortado.

  Numa tela onde o erro é mostrar o item para a pessoa errada, e esse erro
  não tem desfazer porque ela já viu, alvo de 19px de altura é o jeito de
  fazer o erro acontecer.
*/
const { chromium } = require('playwright-core');
const fs = require('fs');
(async () => {
  const nav = await chromium.launch({
    executablePath: process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome',
    args: ['--no-sandbox'] });
  const p = await nav.newPage({ viewport: { width: 420, height: 880 } });
  const css = fs.readFileSync('src/features/oneshot/itens-da-noite.css', 'utf8');
  const itens = [
    ['Lanterna do avô', 'mesa', 0], ['Chave de latão', 'alguns', 2],
    ['Diário rasgado', 'ninguem', 0], ['Foto queimada', 'alguns', 0],
    ['Faca de cozinha', 'ninguem', 0], ['Bilhete sob a porta', 'mesa', 0],
  ];
  const simbolo = a => ({ mesa: '●', alguns: '◑', ninguem: '○' }[a]);
  const textoCurto = (a, n) => a === 'alguns' ? `${n} ${n === 1 ? 'pessoa' : 'pessoas'}`
    : a === 'mesa' ? 'a mesa' : 'ninguém';
  const carta = ([nome, al, n], mestre) => {
    const dentro = `<span class="itn-foto itn-foto-vazia">◈</span>
      <b class="itn-nome">${nome}</b>
      ${mestre ? `<span class="itn-marca" data-estado="${al}" ${al === 'alguns' && n === 0 ? 'data-engano="sim"' : ''}>
        <i></i><span class="itn-marca-texto">${textoCurto(al, n)}</span></span>` : ''}`;
    return mestre
      ? `<li class="itn-carta"><button class="itn-carta-botao">${dentro}</button></li>`
      : `<li class="itn-carta">${dentro}</li>`;
  };
  const gaveta = `<div class="itn-gaveta">
    <header class="itn-gaveta-topo"><b>Chave de latão</b><button class="itn-gaveta-pronto">Pronto</button></header>
    <div class="itn-opcoes">
      <button class="itn-opcao" data-ligado="nao" data-alcance="ninguem"><span class="itn-opcao-marca"></span><span class="itn-opcao-nome">Ninguém</span><small class="itn-opcao-resumo">Só você. Nada sai daqui.</small></button>
      <button class="itn-opcao" data-ligado="nao" data-alcance="mesa"><span class="itn-opcao-marca"></span><span class="itn-opcao-nome">A mesa</span><small class="itn-opcao-resumo">Todos veem, agora.</small></button>
      <button class="itn-opcao" data-ligado="sim" data-alcance="alguns"><span class="itn-opcao-marca"></span><span class="itn-opcao-nome">Alguns</span><small class="itn-opcao-resumo">Só quem você apontar.</small></button>
    </div>
    <ul class="itn-quem">
      <li><label data-marcado="sim"><input type="checkbox" checked><span>Kenai</span></label></li>
      <li><label data-marcado="sim"><input type="checkbox" checked><span>Jansen</span></label></li>
      <li><label data-marcado="nao"><input type="checkbox"><span>Ignácio</span></label></li>
    </ul></div>`;
  for (const [modo, mestre, comGaveta] of [['jogador', false, false], ['mestre', true, false], ['gaveta', true, true]]) {
    await p.setContent(`<!doctype html><html><head><style>
      html,body{margin:0;height:100%;background:#15110e}${css}</style></head><body>
      <div class="itn-fundo"><section class="itn" data-mestre="${mestre ? 'sim' : 'nao'}">
        <header class="itn-topo"><div class="itn-titulo"><h3>${mestre ? 'Os itens da noite' : 'O que você tem'}</h3>
        ${mestre ? '<small class="itn-resumo">3 de 6 entregues</small>' : ''}</div>
        ${mestre ? '<button class="itn-recolher">Recolher todos</button>' : ''}
        <button class="itn-fechar">✕</button></header>
        <ul class="itn-grade">${itens.map(i => carta(i, mestre)).join('')}</ul>
        ${comGaveta ? gaveta : ''}
      </section></div></body></html>`);
    await p.waitForTimeout(400);
    await p.screenshot({ path: `/tmp/bolsa-da-noite-${modo}.png` });
  }
  /* Os alvos, medidos. */
  const alvos = await p.evaluate(() => {
    const m = e => { const r = e.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}`; };
    return {
      opcoes: [...document.querySelectorAll('.itn-opcao')].map(m),
      pessoas: [...document.querySelectorAll('.itn-quem label')].map(m),
      pronto: m(document.querySelector('.itn-gaveta-pronto')),
    };
  });
  console.log('opções:', alvos.opcoes.join(' '));
  console.log('pessoas:', alvos.pessoas.join(' '));
  console.log('pronto:', alvos.pronto);
  /* Vazou para fora do painel? */
  const vazou = await p.evaluate(() => {
    const painel = document.querySelector('.itn').getBoundingClientRect();
    return [...document.querySelectorAll('.itn-carta-botao, .itn-carta:not(:has(.itn-carta-botao))')]
      .filter(c => { const r = c.getBoundingClientRect(); return r.right > painel.right + 1 || r.left < painel.left - 1; }).length;
  });
  console.log('cartões vazando para fora do painel:', vazou);
  const diag = await p.evaluate(() => {
    const li = document.querySelector('.itn-carta');
    const bt = li.querySelector('.itn-carta-botao');
    const mk = li.querySelector('.itn-marca');
    const r = e => e ? (x => `${Math.round(x.width)}x${Math.round(x.height)}`)(e.getBoundingClientRect()) : 'ausente';
    return {
      li: r(li), botao: r(bt), marca: r(mk), marcaVisivel: mk ? mk.getBoundingClientRect().bottom <= bt.getBoundingClientRect().bottom + 1 : null,
      suporta_has: CSS.supports('selector(:has(a))'),
      display_botao: bt && getComputedStyle(bt).display,
      overflow_li: getComputedStyle(li).overflow,
      alturaConteudo: bt ? bt.scrollHeight : null,
      alturaLinha: getComputedStyle(li.parentElement).gridTemplateRows,
      alturaLi: getComputedStyle(li).height,
      alignItems: getComputedStyle(li.parentElement).alignItems,
    };
  });
  console.log(JSON.stringify(diag));
  /* Os cartões cabem? A marca aparece? */
  const grade = await p.evaluate(() => {
    const painel = document.querySelector('.itn').getBoundingClientRect();
    const cartoes = [...document.querySelectorAll('.itn-carta-botao')];
    return {
      vazando: cartoes.filter(c => {
        const r = c.getBoundingClientRect();
        return r.right > painel.right + 1 || r.left < painel.left - 1;
      }).length,
      marcaCortada: cartoes.filter(c => {
        const m = c.querySelector('.itn-marca');
        return !m || m.getBoundingClientRect().bottom > c.getBoundingClientRect().bottom + 1;
      }).length,
    };
  });

  await nav.close();

  const falhas = [];
  const pequeno = (lista, piso) => lista.filter(a => {
    const [w, h] = a.split('x').map(Number); return w < piso || h < piso;
  });
  const curtos = [...pequeno(alvos.opcoes, 44), ...pequeno(alvos.pessoas, 44)];
  if (curtos.length) falhas.push(`alvos abaixo de 44px: ${curtos.join(' ')}`);
  if (grade.vazando) falhas.push(`${grade.vazando} cartões vazando do painel`);
  if (grade.marcaCortada) falhas.push(`${grade.marcaCortada} cartões com a marca cortada`);

  console.log(`opções ${alvos.opcoes.join(' ')} | pessoas ${alvos.pessoas.join(' ')} | pronto ${alvos.pronto}`);
  console.log(`vazando ${grade.vazando} | marca cortada ${grade.marcaCortada}`);
  if (falhas.length) { console.log('FALHOU:\n  ' + falhas.join('\n  ')); process.exit(1); }
  console.log('ok: tudo cabe e todo alvo tem 44px.');
})();
