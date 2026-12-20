/*
  BANCADA DE OLHAR — para a revisão de design.

  Monta UMA página real por vez, com o tema de uma mesa aplicado, para eu
  ver a tela em vez de imaginá-la. `?pagina=investigacao&tema=veneziano`.

  Não entra na suíte: é ferramenta de leitura, não garantia.
*/
import React from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/styles/global.css';
import '../../src/experience/experience.css';
import '../../src/experience/site-polish.css';
import '../../src/experience/mobile-player-polish.css';
import '../../src/styles/identidade-da-mesa.css';
import { CAMPAIGN_THEMES } from '../../src/core/temas.mjs';

const params = new URLSearchParams(location.search);
const mestre = params.has('mestre');
const nomeDoTema = params.get('tema') || 'cosmico';

const PAGINAS = {
  cronicas: () => import('../../src/features/cronicas/CronicasPage.jsx'),
  livro: () => import('../../src/features/livro/LivroPage.jsx'),
  fichas: () => import('../../src/features/sheets/SheetsPage.jsx'),
  classes: () => import('../../src/features/classes/ClassesPage.jsx'),
  investigacao: () => import('../../src/features/investigacao/InvestigacaoPage.jsx'),
  documentos: () => import('../../src/features/documentos/DocumentosPage.jsx'),
  pecados: () => import('../../src/features/pecados/PecadosPage.jsx'),
  blasfemias: () => import('../../src/features/cain/BlasfemiasPage.jsx'),
  manual: () => import('../../src/features/cain/ManualCainPage.jsx'),
  fichascain: () => import('../../src/features/cain/FichasCainPage.jsx'),
  aparicoes: () => import('../../src/features/oneshot/AparicoesPage.jsx'),
  regrasoneshot: () => import('../../src/features/oneshot/RegrasOneShotPage.jsx'),
  talentos: () => import('../../src/features/oneshot/TalentosOneShotPage.jsx'),
  fichasoneshot: () => import('../../src/features/oneshot/FichasOneShotPage.jsx'),
  personagens: () => import('../../src/features/personagens/PersonagensPage.jsx'),
  bestiario: () => import('../../src/features/bestiario/BestiarioPage.jsx'),
  regras: () => import('../../src/features/regras/RegrasPage.jsx'),
  cenas: () => import('../../src/features/cenas/CenasPage.jsx'),
};

/* Aplica o tema da mesa como o App.jsx aplica. */
const t = CAMPAIGN_THEMES[nomeDoTema] || CAMPAIGN_THEMES.cosmico;
const r = document.documentElement;
r.setAttribute('data-tema-mesa', nomeDoTema);
const põe = (k, v) => v && r.style.setProperty(k, v);
põe('--accent', t.accent); põe('--accent-soft', t.accentSoft);
põe('--ink-mesa', t.ink); põe('--contraste-mesa', t.contraste);
põe('--superficie-mesa', t.superficie); põe('--linha-mesa', t.linha);
põe('--fundo-mesa', t.bg); põe('--letra-mesa', t.display);
põe('--letra-corpo-mesa', t.body); põe('--canto-mesa', t.canto);
põe('--regua-mesa', t.regua);
document.body.style.background = t.bg || '#010207';
document.body.style.minHeight = '100vh';
document.body.style.margin = '0';

const qual = params.get('pagina') || 'cronicas';
(async () => {
  const mod = await (PAGINAS[qual] || PAGINAS.cronicas)();
  const Pagina = mod.default;
  createRoot(document.getElementById('root')).render(
    <main style={{ minHeight: '100vh' }}>
      <Pagina masterMode={mestre} access={{ role: mestre ? 'master' : 'player', sheetId: 'necro' }} playerSheetId="necro" />
    </main>,
  );
  window.__prontoParaOlhar = true;
})();
