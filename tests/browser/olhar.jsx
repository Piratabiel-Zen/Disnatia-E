/*
  BANCADA DE OLHAR — para a revisão de design.

  Monta UMA página real por vez, com o tema de uma mesa aplicado, para eu
  ver a tela em vez de imaginá-la. `?pagina=investigacao&tema=veneziano`.

  Não entra na suíte: é ferramenta de leitura, não garantia.
*/
import React from 'react';
import { createRoot } from 'react-dom/client';
/* A MESMA PILHA DE FOLHAS DO App.jsx, NA MESMA ORDEM.
   A bancada carregava cinco das quinze, e isso mentia duas vezes: a
   `livro.css` ficava de fora (a página do Livro media margem 0 e o título
   encostava no canto) e a `sem-roxo-fora-da-dinastia.css` também (o roxo de
   Cosmum aparecia em mesa que não é a dele). Folha que falta não dá erro:
   dá número errado em silêncio. */
import '../../src/styles/global.css';
import '../../src/styles/identidade-da-mesa.css';
import '../../src/styles/livro.css';
import '../../src/experience/experience.css';
import '../../src/experience/access.css';
import '../../src/experience/realtime.css';
import '../../src/experience/golpes.css';
import '../../src/experience/cosmic-living-background.css';
import '../../src/experience/site-polish.css';
import '../../src/experience/atmosferas-de-mesa.css';
import '../../src/experience/sem-roxo-fora-da-dinastia.css';
import '../../src/adventure/adventure.css';
import '../../src/experience/mobile-player-polish.css';
import '../../src/experience/mobile-menos-e-mais.css';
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
/* `--bronze` e `--contraste-claro-mesa` FALTAVAM, e o buraco mentia igual à
   folha que faltava: o App.jsx publica os dois (linhas 188 e 194), a bancada
   não publicava nenhum. Na Estrela de Absinto isso deixava `--bronze-claro`
   cair no latão #D4AC6E de reserva em vez do #8FB2E8 da mesa — ou seja, a
   bancada mostrava e MEDIA uma cor que o site nunca pinta. */
põe('--bronze', t.bronze); põe('--contraste-claro-mesa', t.contrasteSoft);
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
  /* A MESMA CASCA DO AuthenticatedSession, em classes.
     Sem ela, `.adventure-shell` e `.page-stage-<aba>` não existem e toda
     regra de casca por mesa (mortalha-casca.css, adventure.css) fica muda.
     A barra do topo e o trilho da esquerda NÃO entram: são componentes, não
     folha, e o que se mede aqui é a página. */
  createRoot(document.getElementById('root')).render(
    <div className={`adventure-shell access-${mestre ? 'master' : 'player'} realtime-sync-enabled`}>
      <div className="immersive-stage">
        <main className="immersive-content" style={{ minHeight: '100vh' }}>
          <div className={`page-stage page-stage-${qual}`}>
              <Pagina masterMode={mestre} access={{ role: mestre ? 'master' : 'player', sheetId: 'necro' }} playerSheetId="necro" />
          </div>
        </main>
      </div>
    </div>,
  );
  window.__prontoParaOlhar = true;
})();
