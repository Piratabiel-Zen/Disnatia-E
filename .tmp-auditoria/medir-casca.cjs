/* Mede a margem externa, o cabeçalho e o acento de cada página. */
const { chromium } = require('playwright');
const fs = require('node:fs');
const CHROME = '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const BASE = 'http://127.0.0.1:4179/olhar.html';
const MESAS = {
  'dinastia-e': { tema: 'cosmico', paginas: ['cronicas', 'livro', 'fichas', 'classes', 'personagens', 'bestiario', 'regras', 'cenas'] },
  'estrela-absinto': { tema: 'veneziano', paginas: ['investigacao', 'documentos', 'pecados', 'blasfemias', 'manual', 'fichascain'] },
  'meia-noite': { tema: 'mortalha', paginas: ['aparicoes', 'regrasoneshot', 'talentos', 'fichasoneshot'] },
};

const MEDE = () => {
  const px = v => Math.round(parseFloat(v) * 10) / 10;
  const vis = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden'; };
  const raiz = document.querySelector('.tela-assenta');
  const topo = raiz && raiz.firstElementChild;
  const s = topo ? getComputedStyle(topo) : null;
  const casca = topo ? {
    tag: topo.tagName, cls: topo.className?.toString().slice(0, 44),
    pad: `${px(s.paddingTop)} ${px(s.paddingRight)} ${px(s.paddingBottom)} ${px(s.paddingLeft)}`,
    maxw: s.maxWidth, gap: px(s.rowGap) || 0, disp: s.display,
    esq: Math.round(topo.getBoundingClientRect().left),
    larg: Math.round(topo.getBoundingClientRect().width),
  } : null;

  // o primeiro texto grande da página: o título que o olho deve pegar
  let maior = null;
  for (const el of raiz.querySelectorAll('*')) {
    if (!vis(el) || el.children.length) continue;
    const t = (el.textContent || '').trim();
    if (!t || t.length > 60) continue;
    const cs = getComputedStyle(el);
    const fs = px(cs.fontSize);
    const r = el.getBoundingClientRect();
    if (r.top > 400) continue;
    if (!maior || fs > maior.fs) maior = { txt: t.slice(0, 40), fs, cor: cs.color, fam: cs.fontFamily.split(',')[0].replace(/['"]/g, ''), topo: Math.round(r.top), esq: Math.round(r.left), fw: cs.fontWeight, ls: px(cs.letterSpacing) || 0 };
  }

  // acento realmente pintado: cores de texto/borda mais saturadas no alto
  const vars = getComputedStyle(document.documentElement);
  const acento = vars.getPropertyValue('--accent').trim();
  const canto = vars.getPropertyValue('--canto-mesa').trim();
  const regua = vars.getPropertyValue('--regua-mesa').trim();

  // quanto do acento do tema aparece de fato
  let usaAcento = 0, pintados = 0;
  const alvo = acento.toLowerCase();
  const rgbDoHex = h => { const m = h.replace('#', ''); return `rgb(${parseInt(m.slice(0, 2), 16)}, ${parseInt(m.slice(2, 4), 16)}, ${parseInt(m.slice(4, 6), 16)})`; };
  const alvoRgb = /^#[0-9a-f]{6}$/i.test(alvo) ? rgbDoHex(alvo) : alvo;
  for (const el of raiz.querySelectorAll('*')) {
    if (!vis(el)) continue;
    const cs = getComputedStyle(el);
    const cores = [cs.color, cs.borderTopColor, cs.backgroundColor, cs.borderLeftColor];
    pintados++;
    if (cores.some(c => c === alvoRgb)) usaAcento++;
  }

  // altura dos botões primários x secundários
  const botoes = [...raiz.querySelectorAll('button')].filter(vis).map(el => {
    const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
    return { cls: el.className?.toString().slice(0, 36), h: Math.round(r.height), br: px(cs.borderTopLeftRadius), pad: `${px(cs.paddingTop)}/${px(cs.paddingLeft)}`, fs: px(cs.fontSize), txt: (el.textContent || '').trim().slice(0, 18) };
  });

  return { casca, maior, acento, canto, regua, usaAcento, pintados, botoes };
};

(async () => {
  const nav = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const out = {};
  for (const [mesa, { tema, paginas }] of Object.entries(MESAS)) {
    for (const pagina of paginas) {
      const p = await nav.newPage({ viewport: { width: 1280, height: 900 } });
      await p.goto(`${BASE}?pagina=${pagina}&tema=${tema}&mestre`, { waitUntil: 'load' });
      try { await p.waitForFunction('window.__prontoParaOlhar === true', { timeout: 15000 }); } catch {}
      await p.waitForTimeout(1200);
      out[`${mesa}--${pagina}`] = await p.evaluate(MEDE);
      await p.close();
    }
  }
  await nav.close();
  fs.writeFileSync('/tmp/aud/casca.json', JSON.stringify(out, null, 1));
  for (const [k, v] of Object.entries(out)) {
    const c = v.casca || {};
    const m = v.maior || {};
    console.log(k.padEnd(31), '|', String(c.cls).padEnd(22), '| pad', String(c.pad).padEnd(18), '| esq', String(c.esq).padEnd(4), '| titulo', String(m.fs).padEnd(5), String(m.cor).padEnd(20), String(m.txt).slice(0, 22).padEnd(22), '| acento em', v.usaAcento + '/' + v.pintados);
  }
})();
