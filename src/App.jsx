import { onSnapshot } from './adventure/sharedSnapshot';
/* A confirmação de exclusão mora na raiz, ao lado do ToastContainer, pelo
   mesmo motivo: é uma só para o site inteiro, e cada tela que apaga alguma
   coisa a chama por `confirmarExclusao(nome)` em vez de montar a sua. */
import Confirmacao from './core/confirmacao.jsx';
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { doc} from "firebase/firestore";
import { db } from "./core/firebase";
import { ATMOSPHERES } from "./data/gameData";

import "./styles/global.css";
/* Depois do global, para encostar nas regras dele e não ser sobrescrita. */
import "./styles/identidade-da-mesa.css";
import "./styles/livro.css";
import "./experience/experience.css";
import "./experience/access.css";
import "./experience/realtime.css";
import "./experience/golpes.css";
import "./experience/cosmic-living-background.css";
import "./experience/site-polish.css";
import "./experience/atmosferas-de-mesa.css";
// Repinta por cima o roxo de Cosmum, e só fora da atmosfera cósmica.
// Precisa vir DEPOIS das folhas que ela corrige.
import "./experience/sem-roxo-fora-da-dinastia.css";

import { ToastContainer } from "./core/toast";
import { auth, migrarSegredosDaMesa } from "./core/auth";
import RealtimeBroadcasts from "./experience/RealtimeBroadcasts";
import EnhancedSoundscape from "./experience/EnhancedSoundscape";
import CosmicLivingBackground from "./experience/CosmicLivingBackground";
import { usePerformance } from './adventure/usePerformance';
import { usePalco } from './adventure/usePalco';
import './adventure/adventure.css';

import {
  PlayerAccessGate,
  loadStoredAccess,
  saveStoredAccess,
  clearStoredAccess,
} from "./experience/PlayerAccess";
import { comandoDeMestreAindaVale, motivoDaQuedaDoComando, senhaDeMestreMudouDepois } from "./experience/comandoDaMesa.mjs";
import { isMobileViewport, blockedOnThisDevice } from "./adventure/viewport.mjs";
import { isUnlocked } from "./core/campaignPassword.mjs";
import { campaignHasTab } from "./core/campaignModules.mjs";
import {
  campaignTheme, clearStoredCampaign, docIn, globalDoc, restoreCampaignFromStorage, setActiveCampaign,
} from "./core/campaign";

const CampaignGate = lazy(() => import('./features/campanhas/CampaignGate'));

const AuthenticatedSession = lazy(() => import('./AuthenticatedSession'));

const TAB_LABELS = {
  session:'Sessão Atual', classes:'Classes', fichas:'Fichas',
  personagens:'Personagens', inimigos:'Inimigos', bestiario:'Bestiário', regras:'Regras',
  visitantes:'Visitantes', livro:'Livro da Mandíbula', cronicas:'Crônicas', mapamundi:'Mapa Múndi', mapabatalha:'Mapa de Batalha',
  manual:'Manual de Campo', agendas:'Agendas e Blasfêmias', tiposdepecado:'Tipos de Inimigo',
  investigacao:'Mural', documentos:'Documentos', pecados:'Pecados',
  aparicoes:'Aparições', talentos:'Talentos Especiais',
};



const pageLoaders = {
  visitantes:  () => import('./experience/VisitorsPage'),
  classes:      () => import("./features/classes/ClassesPage"),
  // A aba Fichas bifurca por sistema: ver features/fichas/FichasPage.
  fichas:       () => import("./features/fichas/FichasPage"),
  personagens:  () => import("./features/personagens/PersonagensPage"),
  inimigos:     () => import("./features/inimigos/InimigosPage"),
  bestiario:    () => import("./features/bestiario/BestiarioPage"),
  // A aba Regras bifurca por sistema: ver features/regras/RegrasPage.
  regras:       () => import("./features/regras/RegrasPage"),
  livro:        () => import("./features/livro/LivroPage"),
  cronicas:     () => import("./features/cronicas/CronicasPage"),
  mapamundi:    () => import("./features/mapa-mundi/MapaMundiPage"),
  mapabatalha:  () => import("./features/mapa-batalha/BattleMapPage"),
  // Abas do sistema CAIN.
  investigacao: () => import("./features/investigacao/InvestigacaoPage"),
  documentos:   () => import("./features/documentos/DocumentosPage"),
  pecados:      () => import("./features/pecados/PecadosPage"),
  manual:       () => import("./features/cain/ManualCainPage"),
  agendas:      () => import("./features/cain/BlasfemiasPage"),
  tiposdepecado:() => import("./features/cain/TiposDePecadoPage"),
  // Aba do sistema One Shot Terror.
  aparicoes:    () => import("./features/oneshot/AparicoesPage"),
  talentos:     () => import("./features/oneshot/TalentosOneShotPage"),
  legal:        () => import("./features/legal/LegalPage"),
};

const LazyPages = Object.fromEntries(
  Object.entries(pageLoaders).map(([key, loader]) => [key, lazy(loader)])
);

export default function App(){
  const [quality,setQuality]=usePerformance();
  /* O Imersivo deixou de ser promessa fixa e virou teto: a tela mede os
     próprios quadros e desce a cenografia quando a máquina não dá conta.
     Ver adventure/palcoAutomatico.mjs. */
  usePalco(quality);
  const [tab,setTab]=useState('session');
  const [atmosphere,setAtmosphere]=useState('neutro');
  // A campanha é resolvida antes de tudo: ela decide quais dados o site lê.
  const [campaign,setCampaign]=useState(()=>restoreCampaignFromStorage());
  const [access,setAccess]=useState(()=>(campaign?loadStoredAccess():null));
  /* O MODO MESTRE VOLTA JUNTO COM O ACESSO.
     Ele nascia `false` em todo carregamento, e como a porta expulsa quem tem
     `role:'master'` sem `masterMode`, um F5 no meio da sessão mandava o Mestre
     digitar a senha de novo. O papel já estava guardado por mesa; o que
     faltava era conferi-lo. Prazo de validade e troca de senha estão em
     experience/comandoDaMesa.mjs — o comando não volta para sempre. */
  const [masterMode,setMasterMode]=useState(()=>comandoDeMestreAindaVale(access,campaign));
  // Por que este aparelho voltou para a porta. Vazio = ninguém foi expulso.
  const [avisoDaPorta,setAvisoDaPorta]=useState(()=>motivoDaQuedaDoComando(access,campaign));

  useEffect(()=>{
    if(!campaign)return;
    const unsub=onSnapshot(docIn('config','atmosphere'),snap=>{
      if(snap.exists()) setAtmosphere(snap.data().key||'neutro');
    });
    return()=>unsub();
  },[campaign?.id]);

  // A senha da mesa vale também para quem já estava dentro: se o Mestre troca
  // a senha (ou a mesa passa a ter uma), este aparelho volta para o portal.
  useEffect(()=>{
    if(!campaign?.id)return;
    const unsub=onSnapshot(globalDoc('campaigns',campaign.id),snap=>{
      const record={...campaign,...(snap.exists()?snap.data():{}),id:campaign.id};
      /* A senha de Mestre trocada em OUTRO aparelho: o registro de mesa que
         este aqui tinha guardado é anterior à troca, então a conferência da
         restauração não teria como saber. Quando o carimbo novo chega, o
         comando GUARDADO vence na hora — e quem está com o comando na mão
         nesta tela segue até o fim da sessão, porque na prática ele é o
         Mestre que acabou de trocar a própria senha. A senha nova é pedida no
         próximo carregamento. Lido do armazenamento, e não do estado, para
         não depender de um `access` preso neste efeito. */
      const guardado=loadStoredAccess();
      if(senhaDeMestreMudouDepois(guardado,record)) saveStoredAccess({...guardado,ts:0});
      if(!isUnlocked(record)){
        clearStoredAccess();clearStoredCampaign();
        // Era mudo: a pessoa aparecia na lista de mesas sem entender por quê.
        setAvisoDaPorta('A senha desta mesa mudou. Peça a nova ao Mestre para entrar de novo.');
        setAccess(null);setMasterMode(false);setTab('session');setCampaign(null);
      }
    },()=>{});
    return()=>unsub();
  },[campaign?.id]);

  // Mesas criadas antes da correção guardaram as senhas só no registro
  // público; as regras leem o documento privado. Enquanto os dois não
  // conversam, a mesa fica sem porta: só o criador entra. Quem conserta é o
  // próprio criador, ao abrir a mesa — ele é o único que as regras deixam
  // escrever ali. Roda uma vez por mesa e falha calado para todo mundo mais.
  useEffect(() => {
    if (!campaign?.id || campaign.primary) return;
    if (!auth.currentUser || campaign.criadoPor !== auth.currentUser.uid) return;
    migrarSegredosDaMesa(campaign).catch(() => {});
  }, [campaign?.id, campaign?.criadoPor]);

  const theme = campaignTheme(campaign);
  // O tema da mesa vira variável de CSS, para alcançar o site inteiro e não
  // só o fundo: a ficha, o mural e a sessão leem --accent e --accent-soft.
  // Só fora da campanha principal — a Dinastia E tem a cor dela no CSS e não
  // vai mudar de cara por causa disto.
  useEffect(() => {
    const raiz = document.documentElement;
    const nomes = ['--accent', '--accent-soft', '--bronze', '--ink-mesa',
                   '--contraste-mesa', '--contraste-claro-mesa',
                   '--superficie-mesa', '--linha-mesa', '--fundo-mesa',
                   /* Os três eixos que sobrevivem à escala de cinza. Cor
                      some em monitor ruim, em projetor e para quem não
                      distingue vermelho de verde; letra e forma não. */
                   '--letra-mesa', '--letra-corpo-mesa', '--canto-mesa', '--regua-mesa'];
    // `primary !== false` era o MESMO engano de sempre, e este foi o último a
    // sobrar: mesa nenhuma guarda o campo `primary`, então `!== false` dava
    // verdadeiro em toda mesa e esta linha APAGAVA o tema em vez de aplicá-lo.
    // Por isso a mesa de uma noite continuava roxa da Dinastia E e o mural
    // continuava sendo o de couro: `data-tema-mesa` nunca chegava na raiz, e
    // é ele que a repintura de ouija inteira escuta.
    if (!campaign || campaign.primary) {
      for (const nome of nomes) raiz.style.removeProperty(nome);
      raiz.removeAttribute('data-tema-mesa');
      return;
    }
    raiz.style.setProperty('--accent', theme.accent);
    raiz.style.setProperty('--accent-soft', theme.accentSoft);
    if (theme.bronze) raiz.style.setProperty('--bronze', theme.bronze);
    raiz.style.setProperty('--ink-mesa', theme.ink);
    // A paleta inteira, não só o acento: sem superfície e linha próprias,
    // trocar de mesa só trocava a cor dos botões e as cinco atmosferas
    // continuavam sendo a mesma tela escura.
    if (theme.contraste) raiz.style.setProperty('--contraste-mesa', theme.contraste);
    if (theme.contrasteSoft) raiz.style.setProperty('--contraste-claro-mesa', theme.contrasteSoft);
    if (theme.superficie) raiz.style.setProperty('--superficie-mesa', theme.superficie);
    if (theme.linha) raiz.style.setProperty('--linha-mesa', theme.linha);
    raiz.style.setProperty('--fundo-mesa', theme.bg);
    if (theme.display) raiz.style.setProperty('--letra-mesa', theme.display);
    if (theme.body) raiz.style.setProperty('--letra-corpo-mesa', theme.body);
    if (theme.canto) raiz.style.setProperty('--canto-mesa', theme.canto);
    if (theme.regua) raiz.style.setProperty('--regua-mesa', theme.regua);
    raiz.dataset.temaMesa = temaDaMesa(campaign);
  }, [campaign?.id, campaign?.primary, campaign?.theme, campaign?.name, theme]);
  const baseAtm = ATMOSPHERES[atmosphere] || ATMOSPHERES.neutro;
  // Fora da campanha principal, o tema da mesa manda na cor de fundo e no acento.
  // Mesmo `=== false` de antes, mesmo engano: as mesas novas não guardam o
  // campo, então a cor da mesa nunca chegava a entrar aqui.
  const atm = campaign && !campaign.primary
    ? { ...baseAtm, bg:theme.bg, accent:theme.accent }
    : baseAtm;
  const lockPageScroll = tab === 'mapabatalha';
  const ActivePage = tab === 'session' ? null : (LazyPages[tab] || LazyPages.livro);
  const playerSheetId = access?.role === 'player' ? String(access.sheetId || '') : '';

  const prefetch = id => {
    const loader = pageLoaders[id];
    if (loader) loader().catch(()=>{});
  };

  const navigate = id => {
    if(id==='visitantes'&&access?.role!=='master'&&access?.role!=='visitor')return;
    // MOBILE MAPS HIDDEN 2026-09-15
    if (blockedOnThisDevice(id, isMobileViewport())) return;
    // Uma aba que esta campanha não tem não abre nem por link nem por foco.
    if (!campaignHasTab(campaign, id)) return;
    prefetch(id);
    setTab(id);
  };

  useEffect(()=>{
    const keepMobileOutOfMaps = () => {
      if (blockedOnThisDevice(tab, isMobileViewport())) setTab('session');
    };
    keepMobileOutOfMaps();
    window.addEventListener('resize', keepMobileOutOfMaps);
    return()=>window.removeEventListener('resize', keepMobileOutOfMaps);
  },[tab]);

  const logout = useCallback(() => {
    clearStoredAccess();
    setAccess(null);
    setMasterMode(false);
    setAvisoDaPorta('');
    setTab('session');
  },[]);

  const chooseCampaign = useCallback(record => {
    const chosen = setActiveCampaign(record);
    // Depois de `setActiveCampaign`: a chave do acesso é por mesa, e antes
    // disso `loadStoredAccess` leria a chave da mesa anterior. Quem era
    // Mestre desta mesa há pouco volta como Mestre dela, e só dela.
    const guardado = loadStoredAccess();
    setMasterMode(comandoDeMestreAindaVale(guardado, chosen));
    setAvisoDaPorta(motivoDaQuedaDoComando(guardado, chosen));
    setTab('session');
    setAccess(guardado);
    setCampaign(chosen);
  },[]);

  /* A identidade visual da mesa é aplicada logo abaixo, junto com o tema:
     `--accent`, `--fundo-mesa`, `--letra-mesa`, `--canto-mesa`. Houve aqui
     um segundo conjunto de variáveis, `--sis-*`, por SISTEMA — duplicata
     do tema, que é por MESA. Saiu: duas fontes pintando as mesmas telas
     terminam com uma delas desatualizada, e `--accent` aparece em 59
     lugares do CSS. Ver o cabeçalho de core/sistemas/identidade.mjs. */

  // Voltar para a lista de mesas: desloga da mesa atual e esquece a escolha.
  const leaveCampaign = useCallback(() => {
    clearStoredAccess();
    clearStoredCampaign();
    setAccess(null);
    setMasterMode(false);
    setAvisoDaPorta('');
    setTab('session');
    setCampaign(null);
  },[]);

  /* Quem voltou para a porta merece saber por quê. Antes isto era mudo: a
     pessoa estava dentro, a senha mudou, e de repente ela estava na lista de
     mesas achando que o site tinha dado pau. Some ao fechar. */
  const aviso = posicao => (avisoDaPorta ? (
    <div role="status" style={{
      maxWidth:420,margin:'14px auto 0',padding:'10px 14px',borderRadius:9,
      border:'1px solid rgba(232,25,60,0.38)',background:'rgba(32,12,16,0.94)',
      color:'#F0B8C2',fontSize:13.5,lineHeight:1.45,textAlign:'center',
      ...posicao,
    }}>
      {avisoDaPorta}
      <button type="button" onClick={()=>setAvisoDaPorta('')} style={{
        display:'block',margin:'7px auto 0',background:'transparent',border:'none',
        color:'rgba(240,184,194,0.6)',font:"11px 'Cinzel',Georgia,serif",
        letterSpacing:'0.12em',cursor:'pointer',
      }}>FECHAR</button>
    </div>
  ) : null);

  if (!campaign) {
    return (
      <div style={{height:'100vh',overflow:'auto',background:'#07050F',color:'#C8B8A0',fontFamily:"'Crimson Text',Georgia,serif"}}>
        <ToastContainer/><Confirmacao/>
        {aviso()}
        <Suspense fallback={<div role="status" className="lazy-page-skeleton">Reunindo as mesas...</div>}>
          <CampaignGate onChoose={chooseCampaign}/>
        </Suspense>
      </div>
    );
  }

  const accessReady = !!access && (access.role === 'player' || access.role === 'visitor' || masterMode);
  if (!accessReady) {
    return (
      <div style={{height:'100vh',overflow:'hidden',background:atm.bg,color:'#C8B8A0',fontFamily:"'Crimson Text',Georgia,serif",position:'relative',transition:'background 1.2s'}}>
        <CosmicLivingBackground variant="gate" quality={quality}/>
        <ToastContainer/><Confirmacao/>
        <RealtimeBroadcasts/>
        <EnhancedSoundscape/>
        {/* Acima da porta: `.access-gate` é fixa com z-index 5000, e um aviso
            desenhado como irmão dela ficaria escondido atrás. */}
        {aviso({position:'fixed',zIndex:5001,top:14,left:'50%',
                transform:'translateX(-50%)',width:'min(420px,92vw)',margin:0})}
        <PlayerAccessGate access={access} onAccess={setAccess} onLogout={logout} masterMode={masterMode} setMasterMode={setMasterMode} campaign={campaign} onLeaveCampaign={leaveCampaign}/>
      </div>
    );
  }

  return <Suspense key={campaign.id} fallback={<div style={{height:'100vh',background:atm.bg,color:'#C8B8A0'}}><CosmicLivingBackground quality={quality}/><div role="status" className="lazy-page-skeleton">Abrindo a mesa...</div></div>}>
    <AuthenticatedSession campaign={campaign} onLeaveCampaign={leaveCampaign} access={access} playerSheetId={playerSheetId} tab={tab} masterMode={masterMode} quality={quality} setQuality={setQuality} atm={atm} logout={logout} navigate={navigate} prefetch={prefetch} lockPageScroll={lockPageScroll} ActivePage={ActivePage} setMasterMode={setMasterMode} TAB_LABELS={TAB_LABELS}/>
  </Suspense>;
}

import './experience/mobile-player-polish.css';
import './experience/mobile-menos-e-mais.css';
import { temaDaMesa } from './core/atmosferaDaMesa.mjs';
