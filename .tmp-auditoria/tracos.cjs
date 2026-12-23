/* Conta os traços de tela genérica, página por página. */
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
  const vis = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > .05; };
  const raiz = document.querySelector('.tela-assenta');
  const todos = [...raiz.querySelectorAll('*')].filter(vis);

  // 1. rótulo em caixa alta com espaçamento largo
  const rotulos = [];
  for (const el of todos) {
    if (el.children.length) continue;
    const t = (el.textContent || '').trim();
    if (!t || t.length > 42) continue;
    const s = getComputedStyle(el);
    const alta = s.textTransform === 'uppercase' || (t === t.toLocaleUpperCase('pt-BR') && /[A-ZÀ-Ý]{3}/.test(t));
    if (alta && (px(s.letterSpacing) || 0) >= 0.5) rotulos.push(t.slice(0, 26));
  }

  // 2. grade de três colunas iguais
  let tresColunas = 0;
  for (const el of todos) {
    const s = getComputedStyle(el);
    if (s.display !== 'grid') continue;
    const cols = s.gridTemplateColumns.split(' ').filter(Boolean);
    if (cols.length === 3 && new Set(cols.map(c => Math.round(parseFloat(c)))).size === 1) tresColunas++;
  }

  // 3. sombra cinza embaixo de cartão
  const sombras = new Set();
  let comSombra = 0;
  for (const el of todos) {
    const s = getComputedStyle(el);
    if (s.boxShadow && s.boxShadow !== 'none' && !s.boxShadow.includes('inset')) {
      const r = el.getBoundingClientRect();
      if (r.width > 100 && r.height > 40) { comSombra++; sombras.add(s.boxShadow.replace(/\s+/g, ' ').slice(0, 44)); }
    }
  }

  // 4. travessão e ponto do meio como enfeite
  let travessao = 0, pontoMeio = 0;
  for (const el of todos) {
    if (el.children.length) continue;
    const t = (el.textContent || '');
    travessao += (t.match(/—/g) || []).length;
    pontoMeio += (t.match(/·/g) || []).length;
  }

  // 5. degradê
  let degrades = 0;
  for (const el of todos) {
    const s = getComputedStyle(el);
    if (/gradient/.test(s.backgroundImage)) degrades++;
  }

  // 6. emoji como ícone
  const emoji = new Set();
  for (const el of todos) {
    if (el.children.length) continue;
    const t = (el.textContent || '').trim();
    for (const m of t.match(/\p{Extended_Pictographic}/gu) || []) emoji.add(m);
  }

  // 7. entrada que sobe com fade
  let animEntrada = 0;
  for (const el of todos) {
    const s = getComputedStyle(el);
    if (s.animationName && s.animationName !== 'none') animEntrada++;
  }

  // 8. medida do parágrafo vs largura do contêiner
  const paras = [];
  for (const el of raiz.querySelectorAll('p')) {
    if (!vis(el)) continue;
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    const ch = Math.round(r.width / (px(s.fontSize) * 0.5));
    paras.push({ larg: Math.round(r.width), ch, fs: px(s.fontSize), lh: px(s.lineHeight) });
  }

  return {
    rotulos: rotulos.length, exemplos: rotulos.slice(0, 6),
    tresColunas, comSombra, sombras: [...sombras].slice(0, 3),
    travessao, pontoMeio, degrades, emoji: [...emoji], animEntrada,
    medidaMin: paras.length ? Math.min(...paras.map(p => p.ch)) : null,
    medidaMax: paras.length ? Math.max(...paras.map(p => p.ch)) : null,
    larguraMaxConteudo: Math.max(0, ...todos.map(el => Math.round(el.getBoundingClientRect().right))),
  };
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
  fs.writeFileSync('/tmp/aud/tracos.json', JSON.stringify(out, null, 1));
  console.log('PAGINA'.padEnd(31), '| CxAlta | 3col | sombra | — | · | degr | emoji | anim | medida p | direita');
  for (const [k, v] of Object.entries(out)) {
    console.log(k.padEnd(31), '|', String(v.rotulos).padStart(6), '|', String(v.tresColunas).padStart(4), '|',
      String(v.comSombra).padStart(6), '|', String(v.travessao).padStart(2), '|', String(v.pontoMeio).padStart(2), '|',
      String(v.degrades).padStart(4), '|', String(v.emoji.length).padStart(5), '|', String(v.animEntrada).padStart(4), '|',
      String(v.medidaMin + '-' + v.medidaMax).padStart(8), '|', v.larguraMaxConteudo);
  }
})();
