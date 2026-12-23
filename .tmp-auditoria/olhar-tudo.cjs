/* Captura e mede as 18 páginas, cada uma no tema da sua mesa. */
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const CHROME = '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const BASE = 'http://127.0.0.1:4179/olhar.html';
const SAIDA = '/tmp/aud';

// mesa -> tema -> páginas
const MESAS = {
  'dinastia-e': { tema: 'cosmico', paginas: ['cronicas', 'livro', 'fichas', 'classes', 'personagens', 'bestiario', 'regras', 'cenas'] },
  'estrela-absinto': { tema: 'veneziano', paginas: ['investigacao', 'documentos', 'pecados', 'blasfemias', 'manual', 'fichascain'] },
  'meia-noite': { tema: 'mortalha', paginas: ['aparicoes', 'regrasoneshot', 'talentos', 'fichasoneshot'] },
};

const MEDE = () => {
  const vis = el => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0.05;
  };
  const px = v => Math.round(parseFloat(v) * 10) / 10;
  const raiz = document.querySelector('.tela-assenta');
  const todos = [...raiz.querySelectorAll('*')].filter(vis);

  const titulos = [];
  for (const el of raiz.querySelectorAll('h1,h2,h3,h4')) {
    if (!vis(el)) continue;
    const s = getComputedStyle(el);
    titulos.push({
      tag: el.tagName, cls: el.className?.toString().slice(0, 48),
      fs: px(s.fontSize), fw: s.fontWeight, ls: px(s.letterSpacing) || 0,
      tt: s.textTransform, fam: s.fontFamily.split(',')[0].replace(/['"]/g, ''),
      mb: px(s.marginBottom), mt: px(s.marginTop),
      txt: (el.textContent || '').trim().slice(0, 32),
    });
  }

  const botoes = [];
  for (const el of raiz.querySelectorAll('button,a.btn,[role="button"],input[type="submit"]')) {
    if (!vis(el)) continue;
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    botoes.push({
      cls: el.className?.toString().slice(0, 48),
      h: Math.round(r.height), w: Math.round(r.width),
      pad: `${px(s.paddingTop)}/${px(s.paddingRight)}`,
      br: px(s.borderTopLeftRadius), fs: px(s.fontSize), fw: s.fontWeight,
      tt: s.textTransform, ls: px(s.letterSpacing) || 0,
      txt: (el.textContent || '').trim().slice(0, 24),
    });
  }

  // cantos distintos em uso
  const cantos = {};
  const paddings = {};
  const sombras = {};
  let cartoes = 0;
  for (const el of todos) {
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const br = px(s.borderTopLeftRadius);
    if (br > 0 && r.width > 24 && r.height > 16) cantos[br] = (cantos[br] || 0) + 1;
    const temFundo = s.backgroundColor !== 'rgba(0, 0, 0, 0)' && s.backgroundColor !== 'transparent';
    const temBorda = px(s.borderTopWidth) > 0 || px(s.borderLeftWidth) > 0;
    if ((temFundo || temBorda) && r.width > 120 && r.height > 48 && px(s.paddingTop) > 0) {
      cartoes++;
      const k = `p${px(s.paddingTop)}/${px(s.paddingLeft)} r${br} b${px(s.borderTopWidth)}`;
      paddings[k] = (paddings[k] || 0) + 1;
      if (s.boxShadow && s.boxShadow !== 'none') sombras[s.boxShadow.slice(0, 60)] = (sombras[s.boxShadow.slice(0, 60)] || 0) + 1;
    }
  }

  // rótulos em caixa alta com espaçamento largo
  const caixaAlta = [];
  for (const el of todos) {
    const s = getComputedStyle(el);
    const t = (el.textContent || '').trim();
    if (!t || t.length > 40 || el.children.length) continue;
    const letra = px(s.letterSpacing) || 0;
    const ehAlta = s.textTransform === 'uppercase' || (t === t.toUpperCase() && /[A-ZÀ-Ý]{3}/.test(t));
    if (ehAlta && letra >= 0.5 && px(s.fontSize) <= 16) {
      caixaAlta.push({ txt: t.slice(0, 28), ls: letra, fs: px(s.fontSize), cls: el.className?.toString().slice(0, 40) });
    }
  }

  // numeração de seção 01/02/03
  const numeros = [...raiz.querySelectorAll('*')].filter(el => {
    if (el.children.length || !vis(el)) return false;
    return /^0[0-9]$/.test((el.textContent || '').trim());
  }).map(el => (el.textContent || '').trim());

  // trincas de cartões iguais lado a lado
  let trincas = 0;
  for (const el of todos) {
    const s = getComputedStyle(el);
    if (s.display !== 'grid' && s.display !== 'flex') continue;
    const f = [...el.children].filter(vis);
    if (f.length < 3) continue;
    const larguras = f.map(c => Math.round(c.getBoundingClientRect().width));
    const r0 = f.map(c => Math.round(c.getBoundingClientRect().top));
    const mesmaLinha = new Set(r0).size <= 2;
    const mesmaLargura = new Set(larguras).size === 1;
    if (mesmaLinha && mesmaLargura && larguras[0] > 160) trincas++;
  }

  // espaçamento entre blocos de primeiro nível
  const blocos = [...(raiz.firstElementChild?.children || [])].filter(vis).map(el => {
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return { tag: el.tagName, cls: el.className?.toString().slice(0, 40), mt: px(s.marginTop), mb: px(s.marginBottom), pt: px(s.paddingTop), gap: px(s.rowGap) || 0, h: Math.round(r.height) };
  });

  const raizEl = raiz.firstElementChild;
  const casca = raizEl ? (() => { const s = getComputedStyle(raizEl); return { pad: `${px(s.paddingTop)}/${px(s.paddingRight)}/${px(s.paddingBottom)}/${px(s.paddingLeft)}`, maxw: s.maxWidth, gap: px(s.rowGap) || 0, cls: raizEl.className?.toString().slice(0, 60) }; })() : null;

  return {
    casca, titulos, botoes, cantos, paddings, sombras, cartoes,
    caixaAlta, numeros, trincas, blocos,
    alturaTotal: document.documentElement.scrollHeight,
    nos: todos.length,
  };
};

(async () => {
  for (const f of fs.readdirSync(SAIDA)) fs.rmSync(path.join(SAIDA, f), { recursive: true, force: true });
  const nav = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-device-scale-factor=1'] });
  const rel = {};
  for (const [mesa, { tema, paginas }] of Object.entries(MESAS)) {
    for (const pagina of paginas) {
      const p = await nav.newPage({ viewport: { width: 1280, height: 900 } });
      const erros = [];
      p.on('pageerror', e => erros.push(e.message.slice(0, 120)));
      const url = `${BASE}?pagina=${pagina}&tema=${tema}&mestre`;
      await p.goto(url, { waitUntil: 'load' });
      try { await p.waitForFunction('window.__prontoParaOlhar === true', { timeout: 15000 }); } catch { erros.push('nao-montou'); }
      await p.waitForTimeout(1400);
      const nome = `${mesa}--${pagina}`;
      await p.screenshot({ path: `${SAIDA}/${nome}.png`, fullPage: false });
      await p.screenshot({ path: `${SAIDA}/${nome}--inteira.png`, fullPage: true });
      let m = null;
      try { m = await p.evaluate(MEDE); } catch (e) { erros.push('medida: ' + e.message.slice(0, 80)); }
      rel[nome] = { url, tema, erros, ...(m || {}) };
      await p.close();
      process.stdout.write(`${nome} ok\n`);
    }
  }
  await nav.close();
  fs.writeFileSync(`${SAIDA}/relatorio.json`, JSON.stringify(rel, null, 1));
})();
