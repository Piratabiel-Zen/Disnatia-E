import MapSheetDock from '../../experience/MapSheetDock';
import { hasIndividualHp, enemyTokenVitals, initializeEnemyToken } from '../../adventure/tokenVitals.mjs';
import { createLeaseTracker } from '../../adventure/tokenLease.mjs';
import { canControlToken } from '../../adventure/tokenAccess.mjs';
import { camposQueMudaram, juntarPatches } from '../sheets/camposQueMudaram.mjs';
import { tokenChanges, resolveTokenRoster, tokenOutbox } from '../../adventure/tokenPersistence.mjs';
import { onSnapshot, onSnapshot as liveSnapshot } from '../../adventure/sharedSnapshot';
import { useCallback,useEffect,useMemo,useRef,useState } from "react";
import { addDoc,collection,deleteDoc,doc,getDocFromServer,getDocs,runTransaction,query,serverTimestamp,setDoc,where,writeBatch } from "firebase/firestore";
import { db } from "../../core/firebase";
import './tokens-vivos.css';
import './talisma.css';
import { publishTokenMotion, subscribeTokenMotion, publishPing, subscribePing, liveChannelConnected, onLiveConnection } from "../../core/liveChannel";
import { compressImage,compressImagePNG } from "../../core/media";
import { pushToast } from "../../core/toast";
import { CLASSES,ATTRS,SHEET_COLORS,STATUS_LIST,getSheetMaxHp } from "../../data/gameData";
import { hpColor } from "../../core/ui";
import { resolveEquipIcon,HabilidadesPanel,StatusPanel,VigosWithLocked,newSheet } from "../sheets/SheetComponents";
import BibliotecaDeTokens from "./BibliotecaDeTokens.jsx";
import "./campos-do-mapa.css";
import { FloatingEnemyPanel } from "../../experience/BattleMapEnemySheet.jsx";
import useMapFullscreen from '../../experience/useMapFullscreen';
import { fitMapWithReference } from '../../adventure/mapFit.mjs';
import { tokenIdsInMarquee } from '../../adventure/tokenSelection.mjs';
import '../../experience/map-fullscreen.css';
import { col, docIn } from '../../core/campaign';
import { lotesDeChunks, TAMANHO_DO_CHUNK } from './lotesDeEnvio.mjs';
import CosmicSelectionRing from '../../experience/CosmicSelectionRing';
import MapAtmosphere from './MapAtmosphere';
import { listaDeAtmosferas } from './atmosferas.mjs';
import { mapasProntosDe } from './mapasProntos.mjs';
import AtmosferaDaCasa from '../oneshot/AtmosferaDaCasa.jsx';
import NevoaDeExploracao from '../oneshot/NevoaDeExploracao.jsx';
import VultoNoMapa from '../oneshot/VultoNoMapa.jsx';
import FichaRapida from '../oneshot/FichaRapida.jsx';
import { conferirSenha, temSenha } from '../sheets/senhaDaFicha.mjs';
import BilheteSecreto from '../oneshot/BilheteSecreto.jsx';
import Cacada from '../oneshot/Cacada.jsx';
import Esconderijo from '../oneshot/Esconderijo.jsx';
import { chanceDePassar } from '../oneshot/esconderijo.mjs';
import { direcaoDasTeclas, ehTeclaDeAndar, passoNoMapa } from '../oneshot/movimentoDeToken.mjs';
import { direcaoDoMovimento } from '../oneshot/sprites.mjs';
import '../oneshot/token-esconderijo.css';
import VigiaDoEsconderijo from '../oneshot/VigiaDoEsconderijo.jsx';
import ItensDaNoite from '../oneshot/ItensDaNoite.jsx';
import TokenSprite from '../oneshot/TokenSprite.jsx';
import PainelDoToken from '../oneshot/PainelDoToken.jsx';
import { useCacadaDaMesa } from '../oneshot/useCacadaDaMesa.js';
import MarcasDeEsconderijo from '../oneshot/MarcasDeEsconderijo.jsx';
import { marcaNova, marcasDoMapa, marcasVencidas } from '../oneshot/esconderijosMarcados.mjs';
import CamadaDeAmbientacao from '../oneshot/CamadaDeAmbientacao.jsx';
import { filtroDoMapa } from '../oneshot/ambientacao.mjs';
import { quadradosDeVida } from '../oneshot/pontosDeVida.mjs';
import MesaDeSom from '../oneshot/MesaDeSom.jsx';
import VozDoMestre from '../oneshot/VozDoMestre.jsx';
import { useSomDaMesa } from '../oneshot/useSomDaMesa.js';
import BarraDoMestre from '../oneshot/BarraDoMestre.jsx';
import { GRUPOS, abrirGrupo, controleVisivel } from '../oneshot/controlesDoMestre.mjs';
import { ambientePara, toquePara } from '../oneshot/som.mjs';
import { VISTA, registroDaFicha, vistaDoToken, segundosFechando } from '../oneshot/armarioNoMapa.mjs';
import PainelDeAmbientacao from '../oneshot/PainelDeAmbientacao.jsx';
import { pecaNova, pecaEm, cabeMais } from '../oneshot/ambientacao.mjs';
import { useMembro } from '../acesso/useMembro';
import { bolsaDeItens } from '../oneshot/itens.mjs';
import { aparicoesVisiveis } from '../oneshot/aparicoes.mjs';
import { observarLiberados } from '../acesso/observarLiberados';
import {
  MOMENTOS, entrandoNoArmario, portasAbrem, saiuDoArmario,
} from '../oneshot/vigiaDoEsconderijo.mjs';
import { estadoDaCacada } from '../oneshot/cacada.mjs';
import ComecarCacada from '../oneshot/ComecarCacada.jsx';
import { cacadaParaComecar } from '../oneshot/cacada.mjs';
import EntregarBilhete from '../oneshot/EntregarBilhete.jsx';
import { bilheteParaEntregar } from '../oneshot/bilhete.mjs';
import '../oneshot/token-sem-ficha.css';
import { mapaPorId, FASES, FASE_PADRAO } from '../oneshot/mapasDaCasa.mjs';
import {
  MINUTOS_POR_FASE, faseDoRelogio, minutosAteVirar, pressaoDaMesa,
} from '../oneshot/pressaoDaNoite.mjs';
import {
  DURACOES as DURACOES_DO_VULTO, TAMANHOS as TAMANHOS_DO_VULTO,
  VULTO_DESENHADO, vultoNovo, vultosDisponiveis,
} from '../oneshot/vultoNoMapa.mjs';
import { publicarVulto } from '../../core/liveChannel';
import { activeCampaign } from '../../core/campaign';
import { colecaoDeFichas, sistemaDe } from '../../core/sistemas/index.mjs';
import { caixasDoTalisma, resumoDoTalisma, talismaDoToken } from './talismaDeToken.mjs';
import { storageSuffix } from '../../core/escopo.mjs';
import Icone from '../../core/Icone.jsx';
import { lembrarAlvo } from '../../experience/alvoDoGolpe.mjs';
import React from 'react';
const GolpeNoMapa = React.lazy(() => import('../../experience/GolpeNoMapa.jsx'));

// Os caches do mapa também são por mesa. Sem isso, uma campanha nova abria com
// os mapas e as fichas da Dinastia E guardados no navegador — dados de outra
// mesa aparecendo numa mesa que nunca os teve.
const CACHE_MAPAS = () => 'dinastia_cache_battlemaps' + storageSuffix();
const CACHE_FICHAS = () => 'dinastia_cache_sheets' + storageSuffix();
// ─── 🗡️ MAPA DE BATALHA — tipos e estruturas básicas ───────────────────────
// Estas constantes precisam existir antes de BattleMapSection. A ausência delas
// causava ReferenceError ao abrir a aba e deixava a aplicação totalmente branca.
const TOKEN_TYPES = {
  jogador: { label: 'Jogador', color: '#4ADE80', ring: 'rgba(74,222,128,0.6)' },
  inimigo: { label: 'Inimigo', color: '#E8193C', ring: 'rgba(232,25,60,0.6)' },
};
const newToken = id => ({ id, nome: '', foto: '', tipo: 'jogador', x: 50, y: 50, size: 70, locked: false, hp: 0, maxHp: 0, status: {}, rangeMeters: 0, rotation: 0, flipped: false });
const newBattleMap = id => ({ id, nome: 'Novo Mapa', img: '', atmosfera: '', tokens: [] });

function EquipMiniList({ sheet, color }) {
  const slots = [
    { key: 'equip_mao_esq', label: 'Mão Esq.' },
    { key: 'equip_mao_dir', label: 'Mão Dir.' },
    { key: 'equip_corpo',   label: 'Corpo' },
  ];
  return (
    <div style={{ marginBottom: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
      {slots.map(s => {
        const d = sheet[s.key] || {};
        const icon = resolveEquipIcon(d.tipo || '');
        return (
          <div key={s.key} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '5px 8px', borderRadius: 7, background: `${color}08`, border: `1px solid ${color}20` }}>
            <span style={{ fontSize: 13, flexShrink: 0 }}>{icon}</span>
            <span style={{ fontSize: 9, color: `${color}99`, fontFamily: 'Cinzel,serif', letterSpacing: '0.04em', flexShrink: 0, minWidth: 46 }}>{s.label}</span>
            <span style={{ fontSize: 11, color: '#C8B8A0', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.nome || '—'}</span>
            {d.dano && <span style={{ fontSize: 10, color: 'rgba(255,200,80,0.85)', fontFamily: 'Cinzel,serif', background: 'rgba(255,200,80,0.08)', border: '1px solid rgba(255,200,80,0.22)', borderRadius: 4, padding: '1px 6px', flexShrink: 0 }}>⚔ {d.dano}</span>}
          </div>
        );
      })}
    </div>
  );
}

function BattleMapCharPanel({ sheet, customAbilities, onSaveCustomAbilities, onChangeSheet }) {
  const cls = CLASSES.find(c => c.id === sheet.classe) || CLASSES[0];
  const sheetColor = SHEET_COLORS[sheet.classe] || cls.color;
  const f = (k, v) => onChangeSheet({ ...sheet, [k]: v });
  const hp = sheet.hp || 0;
  const hpBonus = sheet.hp_bonus || 0;
  const maxHp = getSheetMaxHp(sheet);
  const attrPoints = sheet.attrPoints || 0;
  const sheetCooldowns = sheet.cooldowns || {};
  const handleUpdateCooldown = (abilityId, turns) => f('cooldowns', { ...sheetCooldowns, [abilityId]: turns });
  const handleSpendPoint = (attrKey, newVal) => {
    if (attrPoints <= 0) return;
    onChangeSheet({ ...sheet, [attrKey]: newVal, attrPoints: attrPoints - 1 });
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 14 }}>
        {sheet.foto
          ? <img src={sheet.foto} alt="" style={{ width: 36, height: 36, borderRadius: 8, objectFit: 'cover', border: `1.5px solid ${sheetColor}55`, flexShrink: 0 }} loading="lazy" decoding="async" />
          : <div style={{ width: 36, height: 36, borderRadius: 8, background: `${sheetColor}15`, border: `1.5px dashed ${sheetColor}33`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0 }}>{cls.icon}</div>}
        <div style={{ minWidth: 0 }}>
          <div style={{ fontFamily: 'Cinzel,serif', fontSize: 13, fontWeight: 700, color: sheetColor, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sheet.nome || 'Sem nome'}</div>
          <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.3)', fontFamily: 'Cinzel,serif' }}>{cls.icon} {cls.name} · Nv {sheet.nivel || 1}</div>
        </div>
      </div>

      <EquipMiniList sheet={sheet} color={sheetColor} />

      <div style={{ background: 'rgba(232,25,60,0.06)', border: '1px solid rgba(232,25,60,0.18)', borderRadius: 12, padding: '11px 12px', marginBottom: 12 }}>
        <div style={{ fontSize: 9, letterSpacing: '0.25em', color: '#E8193C', fontFamily: 'Cinzel,serif', marginBottom: 8, textTransform: 'uppercase', textAlign: 'center' }}>❤️ Vida</div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, marginBottom: 8 }}>
          <button onClick={() => f('hp', Math.max(0, hp - 1))} style={{ width: 30, height: 30, borderRadius: 8, border: '1px solid rgba(232,25,60,0.4)', background: 'rgba(232,25,60,0.15)', color: '#E8193C', cursor: 'pointer', fontSize: 17, lineHeight: 1, padding: 0 }}>−</button>
          <div style={{ fontFamily: 'Cinzel,serif', fontSize: 27, fontWeight: 900, color: hpColor(hp, maxHp || 1), minWidth: 44, textAlign: 'center' }}>{hp}</div>
          <button onClick={() => f('hp', Math.min(maxHp, hp + 1))} style={{ width: 30, height: 30, borderRadius: 8, border: '1px solid rgba(74,222,128,0.4)', background: 'rgba(74,222,128,0.15)', color: '#4ADE80', cursor: 'pointer', fontSize: 17, lineHeight: 1, padding: 0 }}>+</button>
        </div>
        <div style={{ display: 'flex', gap: 4, justifyContent: 'center', flexWrap: 'wrap' }}>
          {[-10, -5].map(v => <button key={v} onClick={() => f('hp', Math.max(0, hp + v))} style={{ padding: '3px 8px', borderRadius: 6, border: '1px solid rgba(232,25,60,0.3)', background: 'rgba(232,25,60,0.1)', color: '#E8193C', cursor: 'pointer', fontSize: 10 }}>{v}</button>)}
          {[5, 10].map(v => <button key={v} onClick={() => f('hp', Math.min(maxHp, hp + v))} style={{ padding: '3px 8px', borderRadius: 6, border: '1px solid rgba(74,222,128,0.3)', background: 'rgba(74,222,128,0.1)', color: '#4ADE80', cursor: 'pointer', fontSize: 10 }}>+{v}</button>)}
        </div>
      </div>

      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 9, letterSpacing: '0.25em', color: sheetColor, fontFamily: 'Cinzel,serif', marginBottom: 6, textTransform: 'uppercase' }}>Vigor Cósmico</div>
        <VigosWithLocked value={sheet.vigos || 0} nivel={sheet.nivel || 1} color={sheetColor} onChange={v => f('vigos', v)} />
      </div>

      <StatusPanel sheet={sheet} onChange={onChangeSheet} />

      {attrPoints > 0 && (
        <div style={{ marginBottom: 12, padding: '9px 10px', border: '1px solid rgba(168,85,247,0.5)', borderRadius: 9, background: 'rgba(168,85,247,0.08)', animation: 'bannerGlow 2s ease-in-out infinite', fontSize: 11, color: '#C8A8E8', fontFamily: 'Cinzel,serif', lineHeight: 1.5 }}>
          ✨ {attrPoints} ponto{attrPoints > 1 ? 's' : ''} de atributo disponíve{attrPoints > 1 ? 'is' : 'l'}! Use na aba "Fichas" para distribuir.
        </div>
      )}

      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 9, letterSpacing: '0.25em', color: '#5A5070', fontFamily: 'Cinzel,serif', marginBottom: 7, textTransform: 'uppercase' }}>Bônus de Atributos</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 6 }}>
          {ATTRS.map(a => {
            const bonus = Math.floor((sheet[a.key] || 0) / 2);
            return (
              <div key={a.key} style={{ textAlign: 'center', padding: '7px 4px', borderRadius: 8, background: `${a.color}0D`, border: `1px solid ${a.color}28` }}>
                <div style={{ fontSize: 8, fontFamily: 'Cinzel,serif', color: a.color, letterSpacing: '0.03em', marginBottom: 3, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.label}</div>
                <div style={{ fontSize: 15, fontFamily: 'Cinzel,serif', fontWeight: 700, color: bonus > 0 ? a.color : 'rgba(255,255,255,0.15)' }}>{bonus > 0 ? `+${bonus}` : '—'}</div>
              </div>
            );
          })}
        </div>
      </div>

      {cls.id !== 'personalizado' && (
        <div style={{ marginBottom: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {cls.specials.map((sp, i) => {
            const key = i === 0 ? 'especial1' : 'especial2';
            const unlocked = sheet[key];
            const canUnlock = i === 0 ? sheet.nivel >= 3 : sheet.nivel >= 7;
            return (
              <button key={i} onClick={() => f(key, !unlocked)} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '6px 10px', borderRadius: 7, border: `1px solid ${unlocked ? sheetColor + '55' : 'rgba(255,255,255,0.09)'}`, background: unlocked ? `${sheetColor}14` : 'rgba(255,255,255,0.02)', cursor: canUnlock ? 'pointer' : 'not-allowed', opacity: canUnlock ? 1 : 0.5, transition: 'all 0.2s', textAlign: 'left' }}>
                <span style={{ fontSize: 11 }}>{unlocked ? '✦' : '○'}</span>
                <div>
                  <div style={{ fontSize: 10.5, color: unlocked ? sheetColor : '#6A5A6A', fontFamily: 'Cinzel,serif' }}>{sp.name}</div>
                  <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.18)' }}>Nível {sp.req}+</div>
                </div>
              </button>
            );
          })}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 10px', borderRadius: 7, border: `1px solid ${sheetColor}33`, background: `${sheetColor}0A` }}>
            <span style={{ fontSize: 9, color: 'rgba(255,255,255,0.25)', fontFamily: 'Cinzel,serif', letterSpacing: '0.1em', textTransform: 'uppercase' }}>Alcance</span>
            <span style={{ fontSize: 13, fontFamily: 'Cinzel,serif', color: sheetColor, fontWeight: 700 }}>{cls.alcance}</span>
          </div>
        </div>
      )}

      <HabilidadesPanel
        cls={cls}
        sheet={sheet}
        customAbilities={customAbilities || []}
        masterMode={false}
        onSaveCustomAbilities={onSaveCustomAbilities}
        sheetCooldowns={sheetCooldowns}
        onUpdateCooldown={handleUpdateCooldown}
        currentVigos={sheet.vigos ?? 0}
        onSpendVC={(cost, abilityId, turns) => onChangeSheet({ ...sheet, vigos: Math.max(0, (sheet.vigos ?? 0) - cost), cooldowns: { ...(sheet.cooldowns || {}), ...(turns > 0 ? { [abilityId]: turns } : {}) } })}
        characterName={sheet.nome || 'Personagem'}
      />

      </div>
  );
}

function BattleMapSection({ masterMode, playerSheetId, access }) {
  const [maps, setMaps] = useState([]);
  // BATTLEMAP ORIGINAL QUALITY 2026-09-12
  const [originalMapImages, setOriginalMapImages] = useState({});
  const sortBattleMaps = rows => [...(rows || [])].sort((a,b) => {
    const ao=Number(a?.order), bo=Number(b?.order);
    const ah=Number.isFinite(ao)&&ao>0, bh=Number.isFinite(bo)&&bo>0;
    if(ah&&bh&&ao!==bo)return ao-bo;
    if(ah!==bh)return ah?-1:1;
    return String(a?.id||'').localeCompare(String(b?.id||''),'pt-BR',{numeric:true});
  });
  const [loaded, setLoaded] = useState(false);
  const [activeId, setActiveId] = useState('');
  const [editingId, setEditingId] = useState('');
  const [draggingId, setDraggingId] = useState(null);
  const [keyboardWalkingId, setKeyboardWalkingId] = useState(null);
  const keyboardMoveTimerRef = useRef(null);
  const [selectedId, setSelectedId] = useState(null);
  const [selectedTokenIds,setSelectedTokenIds]=useState([]);
  const [multiSelectMode,setMultiSelectMode]=useState(false);
  const [marquee,setMarquee]=useState(null);
  const marqueeStartRef=useRef(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showReadyMaps, setShowReadyMaps] = useState(false);
  const prontos = mapasProntosDe(activeCampaign());
  const [formNome, setFormNome] = useState('');
  const [formTipo, setFormTipo] = useState('jogador');
  const [formFoto, setFormFoto] = useState('');
  const [formSheetId, setFormSheetId] = useState('');
  const [formControllerSheetId, setFormControllerSheetId] = useState('');
  const [formEnemyId, setFormEnemyId] = useState('');
  const [showMapNameEdit, setShowMapNameEdit] = useState(false);
  const [zoom, setZoom] = useState(1);
  const mapScreen=useMapFullscreen();
  const [baseSize, setBaseSize] = useState({ w: 0, h: 0 });
  const frameRef = useRef(null);
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef({ x: 0, y: 0, scrollLeft: 0, scrollTop: 0, pointerId: null });
  const naturalSizeRef = useRef({ w: 0, h: 0 });
  const normalFrameRef = useRef(null);
  const recomputeFit = () => {
    const frame = frameRef.current;
    const nat = naturalSizeRef.current;
    if (!frame || !nat.w || !nat.h) return;
    const frameW = frame.clientWidth;
    const frameH = frame.clientHeight;
    if (!frameW || !frameH) return;
    // Ajusta a imagem inteira dentro da área disponível, sem cortar as bordas.
    if (!document.documentElement.classList.contains('dinastia-map-fullscreen')) {
      normalFrameRef.current = { w: frameW, h: frameH };
    }
    setBaseSize(fitMapWithReference(nat, { w: frameW, h: frameH }, normalFrameRef.current));
  };
  const handleMapImgLoad = (e) => {
    naturalSizeRef.current = { w: e.target.naturalWidth, h: e.target.naturalHeight };
    recomputeFit();
  };
  const mapRef = useRef(null);

  /*
    A REAÇÃO DO ALVO AO GOLPE.

    Quem decide QUANDO e PARA ONDE é o `GolpeNoMapa`; quem sabe EM QUEM é
    esta tela, porque é ela que desenha os tokens. O token tem transform
    inline, então o recuo precisa ser somado lá — por isso o estado mora
    aqui e não no componente do golpe.

    Sai sozinho depois da animação: estado preso faria o token ficar com a
    classe para sempre e o próximo golpe não reanimar.
  */
  const [tokenAtingido, setTokenAtingido] = useState(null);
  const [molduraDoMapa, setMolduraDoMapa] = useState(null);

  const reagirAoGolpe = useCallback(({ id, acertou }) => {
    setTokenAtingido({ id: String(id), como: acertou ? 'atingido' : 'esquivou' });
    window.setTimeout(() => setTokenAtingido(null), 560);
  }, []);

  /* A moldura em pixels, para o golpe converter a porcentagem dos tokens.
     Observada em vez de medida uma vez: a tela cheia e o zoom mudam o
     tamanho, e um golpe calculado com a moldura velha sai fora do lugar. */
  useEffect(() => {
    const el = mapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const medir = () => {
      const r = el.getBoundingClientRect();
      setMolduraDoMapa({ largura: r.width, altura: r.height });
    };
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => observador.disconnect();
  }, []);
  const fileRef = useRef(null);
  const tokenFileRef = useRef(null);
  const moved = useRef(false);
  // REMOTE TOKEN LEASE 2026-09-19
  const draggingIdRef = useRef(null);
  const tokenInteractionRef = useRef({ id: null, pointerId: null });
  const addingLibraryTokenRef = useRef(false);
  const remoteTokenLeaseRef = useRef({});
  useEffect(()=>{ draggingIdRef.current = draggingId; },[draggingId]);
  const mapsRef = useRef([]);
  const saveTimeout = useRef({});
  const lastTokenWriteRef = useRef({});

  const [sheets, setSheets] = useState([]);
  // De qual coleção vêm as fichas desta mesa. A Dinastia E guarda em
  // 'sheets'; o CAIN, em 'fichas'. Lendo a errada, o mapa não acha ficha
  // nenhuma para anexar aos tokens.
  const mesaAtual = activeCampaign();
  const colecaoDasFichas = colecaoDeFichas(mesaAtual);
  const ehCain = sistemaDe(mesaAtual).id === 'cain';
  const visitorSheetIds = new Set(access?.role === 'visitor'
    ? sheets.filter(sheet => String(sheet.visitorId || '') === String(access.visitorId || '')).map(sheet => String(sheet.id))
    : []);
  const canControlMapToken = token => canControlToken(token, { masterMode, sheetId: playerSheetId, sheetIds: visitorSheetIds });
  const [sheetVitals, setSheetVitals] = useState({});
  const [customAbilities, setCustomAbilities] = useState({});
  const [floatingSheets, setFloatingSheets] = useState([]); // {sheetId, x, y, z}
  const [enemies, setEnemies] = useState([]);
  // No CAIN os corpos não têm ponto de vida: têm talismã de execução. O
  // exorcista guarda o dele na ficha; o Pecado, no registro da aba Pecados.
  // Então o mapa precisa das duas listas para saber o que desenhar sobre a
  // cabeça de cada token.
  const [pecadosDaMesa, setPecadosDaMesa] = useState([]);
  const [floatingEnemies, setFloatingEnemies] = useState([]); // {enemyId, x, y, z}
  const zTopRef = useRef(60);
  const [unlockedIds, setUnlockedIds] = useState({});
  const [pwTarget, setPwTarget] = useState(null);
  const [pwInput, setPwInput] = useState('');
  const [pwError, setPwError] = useState(false);
  const [mapTokens, setMapTokens] = useState({});
  const [, setTokenSyncRevision] = useState(0);
  useEffect(() => tokenOutbox.subscribe(() => setTokenSyncRevision(value => value + 1)), []); // { [mapId]: tokens[] }
  /* A MESA DE UMA NOITE INVERTE O SENTIDO DA NÉVOA.
     No mapa de batalha o Mestre PINTA escuridão por cima do mapa. Numa noite
     de terror é o contrário: a casa inteira nasce escura e o que ele pinta é
     o que a mesa já descobriu. O armazenamento, o pincel e a sincronização
     são os mesmos — muda só o que a tinta significa na tela, e é por isso
     que isto é uma leitura diferente e não um segundo sistema de névoa. */
  const ehNoite = sistemaDe(activeCampaign())?.id === 'oneshot';
  const [faseDaNoite, setFaseDaNoite] = useState(FASE_PADRAO);
  const [modoVulto, setModoVulto] = useState(false);
  const [duracaoDoVulto, setDuracaoDoVulto] = useState('instante');
  const [tamanhoDoVulto, setTamanhoDoVulto] = useState('pessoa');
  // Qual silhueta. As opções são as aparições que o Mestre já preparou —
  // reusá-las evita um segundo acervo de imagens dizendo a mesma coisa.
  const [imagemDoVulto, setImagemDoVulto] = useState(VULTO_DESENHADO);

  /* OS BILHETES DA MESA.
     Ficam numa coleção da mesa e não na ficha de cada um porque o Mestre
     precisa ver o conjunto — quem já recebeu o quê — e porque a ficha é
     do jogador: escrever nela por fora seria atravessar o dono dela. */
  const [bilhetesDaMesa, setBilhetesDaMesa] = useState([]);
  useEffect(() => {
    if (!ehNoite) { setBilhetesDaMesa([]); return undefined; }
    const un = onSnapshot(col('bilhetes'),
      snap => setBilhetesDaMesa(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
      () => setBilhetesDaMesa([]));
    return () => un();
  }, [ehNoite]);

  const entregarBilhete = (para, texto, efemero = false) => {
    const novo = bilheteParaEntregar({ para, texto, efemero });
    if (!novo) return;
    // `addDoc` e não `setDoc` com id fixo: o mesmo primo pode receber
    // vários bilhetes na noite, e o segundo não substitui o primeiro.
    addDoc(col('bilhetes'), novo)
      .catch(e => console.error('Erro ao entregar o bilhete:', e));
  };
  /* A CAÇADA.
     Documento único da mesa, e não um por jogador: todos têm de estar no
     MESMO relógio, senão cada tela conta um tempo e a decisão de correr
     deixa de ser a mesma decisão para todo mundo. */
  /* O mesmo gancho que alimenta a faixa do alto. Duas assinaturas do
     mesmo documento custariam duas leituras por mudança e poderiam
     divergir por um quadro — a faixa marcando um segundo e o contador do
     mapa outro, com a mesa olhando para os dois. */
  const { cacada: cacadaDaMesa, desvio: desvioDaCacada } = useCacadaDaMesa(ehNoite);

  /* O ESCONDERIJO.
     Quem se esconde é o jogador, na tela dele, e o resultado é sorteado
     uma vez só, na hora. A mesa fica sabendo depois — o Mestre precisa
     disso para narrar, e os outros primos precisam ouvir dele, não da
     interface. */
  const [escondido, setEscondido] = useState(null);
  const [idTokenEscondido, setIdTokenEscondido] = useState('');

  /* O registro nasce NO CLIQUE, não no fim dos 3,4 segundos. É a diferença
     entre o Mestre ver a porta se fechando — que é a cena — e receber um
     aviso de que ela já fechou, que não é cena nenhuma. O documento é um
     por ficha, e não um por tentativa: o que o Mestre precisa é do estado
     de agora, e um histórico que ninguém lê só engorda a coleção. */
  const marcarEsconderijo = registro => {
    if (!registro || !playerSheetId) return;
    setDoc(docIn('esconderijos', String(playerSheetId)), registro, { merge: true })
      .catch(e => console.error('Erro ao registrar o esconderijo:', e));
  };

  const esconderMe = (tokenEscolhido = null) => {
    if (escondido) return;
    const cacada = estadoDaCacada(cacadaDaMesa, {
      agora: Date.now(), mapaAtual: currentMap ? String(currentMap.id) : '',
    });
    const fichaAtiva = String(playerSheetId || access?.sheetId || '');
    const tokens = mapTokensRef.current[String(currentMap?.id || '')] || currentMap?.tokens || [];
    const token = tokenEscolhido || tokens.find(t =>
      !t.hidden && (String(t.sheetId || '') === fichaAtiva
        || String(t.controllerSheetId || '') === fichaAtiva)
        && canControlMapToken(t));
    if (token && canControlMapToken(token)) {
      const agora = Date.now();
      updateToken(token.id, { hidden: true, hiddenAt: agora, hiddenBy: fichaAtiva });
      setIdTokenEscondido(String(token.id));
    } else {
      /* Falhava em silêncio: a tela do armário abria igual e o boneco
         continuava plantado no mapa para todo mundo. A pessoa achava que
         estava escondida e não estava — o pior erro possível neste jogo.
         O registro ainda nasce (o Mestre vê no vigia), mas quem está
         jogando precisa saber que o mapa não a acompanhou. */
      pushToast('Nenhum token seu no mapa: o Mestre precisa ligar um token à sua ficha.');
    }
    setEscondido(cacada);
    marcarEsconderijo(entrandoNoArmario({
      quem: fichaAtiva || playerSheetId,
      nome: minhaFichaDaNoite?.nome || '',
      cacada,
      chance: chanceDePassar(cacada, minhaFichaDaNoite?.atributos?.sorte),
    }));
  };

  const alternarEsconderToken = token => {
    if (!ehNoite || !token || !currentMap) return;
    if (masterMode) {
      const agora = Date.now();
      const oculto = !token.hidden;
      updateToken(token.id, {
        hidden: oculto,
        hiddenAt: oculto ? agora : 0,
        hiddenBy: oculto ? 'master' : '',
        unhiddenAt: oculto ? 0 : agora,
      });
      setSelectedId(token.id);
      return;
    }
    if (canControlMapToken(token)) esconderMe(token);
  };


  /* Sair do armário limpa a linha. Sem isto o painel do Mestre viraria um
     mural de tudo que já aconteceu na noite, e a linha que importa — a de
     quem está entrando AGORA — ficaria no meio do resto. */
  /* O desfecho do MEU armário, lido do meu próprio token. Enquanto o
     Mestre não decide, não há campo nenhum e a tela fica esperando — que
     é o certo: a espera acaba quando ele diz, em dois segundos ou em
     cem. */
  const desfechoDoMeuArmario = (() => {
    if (!escondido) return null;
    const fichaAtiva = String(playerSheetId || access?.sheetId || '');
    const tokens = mapTokensRef.current[String(currentMap?.id || '')] || currentMap?.tokens || [];
    const meu = tokens.find(t => String(t.id) === String(idTokenEscondido))
      || tokens.find(t => t.hidden && (String(t.hiddenBy || '') === fichaAtiva
        || String(t.sheetId || '') === fichaAtiva));
    const fim = String(meu?.armarioFim || '');
    return {
      quem: fichaAtiva,
      em: Number(meu?.hiddenAt) || Date.now(),
      estado: fim === 'pego' ? MOMENTOS.PEGO
        : fim === 'guardado' ? MOMENTOS.ESCONDIDO
        : MOMENTOS.ENTRANDO,
    };
  })();

  /* O SOM E A VOZ DA MESA
     Um documento só, em `config`, que todo mundo lê: o Mestre escreve o
     fundo, o toque e a frase; cada tela toca e desenha. Não vai pelo
     canal vivo porque quem chega atrasado precisa pegar o AMBIENTE que
     está valendo — o toque, esse sim, é descartado se for velho (ver
     useSomDaMesa). */
  const [somDaMesa, setSomDaMesa] = useState({});
  useEffect(() => {
    if (!ehNoite) { setSomDaMesa({}); return undefined; }
    const un = onSnapshot(docIn('config', 'som'),
      d => setSomDaMesa(d.exists() ? (d.data() || {}) : {}),
      () => setSomDaMesa({}));
    return () => un();
  }, [ehNoite]);

  const tensaoAgora = estadoDaCacada(cacadaDaMesa, {
    agora: Date.now(), desvio: desvioDaCacada,
  }).tensao || 0;
  const { esperandoToque: somEsperando } = useSomDaMesa({
    ligado: ehNoite,
    ambiente: somDaMesa.ambiente,
    toque: somDaMesa.toque,
    tocadoEm: somDaMesa.tocadoEm,
    tensao: tensaoAgora,
  });

  const escreverSom = dados => setDoc(docIn('config', 'som'), dados, { merge: true })
    .catch(e => console.error('Erro no som da mesa:', e));

  /* A frase vai no mesmo documento quando é para a mesa, e no bilhete
     quando é para uma pessoa só — os bilhetes já existem, já são por
     ficha, e criar uma coleção nova só para isto seria mais uma regra
     para manter. */
  const sussurrar = (frase, fichaId) => {
    if (fichaId) { entregarBilhete(fichaId, frase, true); return; }
    escreverSom({ frase, fraseEm: Date.now() });
  };

  const sairDoEsconderijo = () => {
    setEscondido(null);
    const fichaAtiva = String(playerSheetId || access?.sheetId || '');
    const mapaId = String(currentMap?.id || '');
    const tokens = mapTokensRef.current[mapaId] || currentMap?.tokens || [];
    const oculto = tokens.find(t => String(t.id) === String(idTokenEscondido))
      || tokens.find(t => t.hidden && (String(t.hiddenBy || '') === fichaAtiva
        || String(t.sheetId || '') === fichaAtiva
        || String(t.controllerSheetId || '') === fichaAtiva));
    if (oculto) updateToken(oculto.id, {
      hidden: false, hiddenAt: 0, hiddenBy: '', unhiddenAt: Date.now(),
      // Sem limpar, o próximo esconderijo nasceria já decidido.
      armarioFim: '',
    });
    setIdTokenEscondido('');
    if (!fichaAtiva) return;
    setDoc(docIn('esconderijos', fichaAtiva),
      saiuDoArmario({ quem: fichaAtiva }), { merge: true })
      .catch(() => {});
  };

  /* A BOLSA. A contagem no botão vem da mesma consulta que a gaveta usa,
     para o número no canto e a lista dentro nunca discordarem. */
  const { membro } = useMembro();
  const [bolsaAberta, setBolsaAberta] = useState(false);
  /* QUAL GRUPO DE CONTROLES ESTÁ ABERTO.
     Nasce fechado: a noite começa com o mapa limpo, e o mestre abre o que
     precisar. Antes, os cinco painéis apareciam juntos assim que a noite
     entrava — sobre o mapa, que é a coisa que a mesa está olhando. */
  const [grupoAberto, setGrupoAberto] = useState('');

  const [itensDaMesa, setItensDaMesa] = useState([]);
  useEffect(() => {
    if (!ehNoite || !membro) { setItensDaMesa([]); return undefined; }
    return observarLiberados('aparicoes', membro,
      lista => setItensDaMesa(bolsaDeItens(lista)), () => setItensDaMesa([]));
  }, [ehNoite, membro?.uid, membro?.papel]);

  /* O NÚMERO NO BOTÃO conta a MINHA bolsa, não o acervo da mesa.
     Ele vinha da consulta crua, e na mesa principal a consulta devolve
     tudo para todo mundo (lá todo visitante nasce com papel de mestre,
     porque a mesa existe desde antes do login). O jogador via "◈ Itens 12"
     e abria para encontrar dois — ou, pior, encontrava os doze.
     É a mesma conta que a bolsa usa, de propósito: o número no canto e a
     lista lá dentro não podem discordar. */
  const meusItens = useMemo(() => aparicoesVisiveis(itensDaMesa, {
    mestre: masterMode,
    uid: String(membro?.uid || ''),
    fichaId: String(playerSheetId || access?.sheetId || ''),
  }), [itensDaMesa, masterMode, membro?.uid, playerSheetId, access?.sheetId]);

  /* AS ESTRELAS. Diferente do painel do esconderijo, estas a mesa VÊ: é
     o recado visual do Mestre, e um recado que só ele enxerga não é
     recado. Por isso a coleção fica entre as comuns da mesa. */
  const [marcando, setMarcando] = useState(false);
  const [marcasDaMesa, setMarcasDaMesa] = useState([]);

  /* A AMBIENTAÇÃO. Também é da mesa: a lâmpada que o Mestre acende tem de
     acender na tela de todo mundo, senão ligar o gerador não muda nada
     para quem está jogando. */
  const [ambientando, setAmbientando] = useState(false);
  const [tipoEscolhido, setTipoEscolhido] = useState('');
  const [pecaEscolhida, setPecaEscolhida] = useState('');
  const [pecasDaMesa, setPecasDaMesa] = useState([]);
  const [ajustesDaMesa, setAjustesDaMesa] = useState({});
  useEffect(() => {
    if (!ehNoite) { setPecasDaMesa([]); return undefined; }
    const un = onSnapshot(col('ambientacao'),
      snap => setPecasDaMesa(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
      () => setPecasDaMesa([]));
    return () => un();
  }, [ehNoite]);
  useEffect(() => {
    if (!ehNoite) { setAjustesDaMesa({}); return undefined; }
    const un = onSnapshot(docIn('config', 'ambientacao'),
      d => setAjustesDaMesa(d.exists() ? (d.data() || {}) : {}),
      () => setAjustesDaMesa({}));
    return () => un();
  }, [ehNoite]);
  useEffect(() => {
    if (!ehNoite) { setMarcasDaMesa([]); return undefined; }
    const un = onSnapshot(col('marcas_esconderijo'),
      snap => setMarcasDaMesa(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
      () => setMarcasDaMesa([]));
    return () => un();
  }, [ehNoite]);

  /* A VARREDURA. A estrela some da tela sozinha quando vence, mas o
     documento ficaria no banco para sempre — e numa noite de sessão isso
     é um monte de lixo que todo mundo baixa a cada vez que abre o mapa.
     Só o Mestre apaga: se os cinco navegadores da mesa fizessem isso,
     seriam cinco deletes para cada estrela. */
  useEffect(() => {
    if (!ehNoite || !masterMode) return undefined;
    const vencidas = marcasVencidas(marcasDaMesa);
    if (!vencidas.length) return undefined;
    const t = window.setTimeout(() => {
      for (const m of vencidas) {
        deleteDoc(docIn('marcas_esconderijo', String(m.id))).catch(() => {});
      }
    }, 400);
    return () => window.clearTimeout(t);
  }, [ehNoite, masterMode, marcasDaMesa]);


  /* E a vista do Mestre. Só ele assina: é material de condução — a linha
     traz a CHANCE de cada um, e saber a própria chance muda a decisão de
     esperar mais um pouco. */
  const [esconderijosDaMesa, setEsconderijosDaMesa] = useState([]);
  useEffect(() => {
    if (!ehNoite || !masterMode) { setEsconderijosDaMesa([]); return undefined; }
    const un = onSnapshot(col('esconderijos'),
      snap => setEsconderijosDaMesa(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
      () => setEsconderijosDaMesa([]));
    return () => un();
  }, [ehNoite, masterMode]);


  const comecarCacada = ({ oQue, segundos, modo }) => {
    setDoc(docIn('config', 'cacada'), cacadaParaComecar({
      oQue, segundos, modo, mapa: currentMap ? String(currentMap.id) : '',
    })).catch(e => console.error('Erro ao soltar a caçada:', e));
  };
  const encerrarCacada = () => {
    setDoc(docIn('config', 'cacada'), { ativa: false }, { merge: true })
      .catch(e => console.error('Erro ao encerrar a caçada:', e));
  };

  const reescreverBilhete = (id, texto) => {
    const limpo = String(texto || '').trim();
    if (!limpo) return;
    /* `aberto: false` de novo: o papel reescrito é outro papel. Se ficasse
       aberto, o jogador que já tinha lido não veria nada mudar — o texto
       trocaria calado no bolso dele. */
    setDoc(docIn('bilhetes', String(id)),
      { texto: limpo, aberto: false, em: Date.now() }, { merge: true })
      .catch(e => console.error('Erro ao reescrever o bilhete:', e));
  };
  const apagarBilhete = id => {
    deleteDoc(docIn('bilhetes', String(id)))
      .catch(e => console.error('Erro ao apagar o bilhete:', e));
  };

  const marcarBilheteAberto = id => {
    setDoc(docIn('bilhetes', String(id)), { aberto: true }, { merge: true })
      .catch(e => console.error('Erro ao marcar o bilhete:', e));
  };
  // Espiar por baixo da névoa: do Mestre, e momentâneo.
  const [espiandoNevoa, setEspiandoNevoa] = useState(false);
  const [aparicoesDaMesa, setAparicoesDaMesa] = useState([]);
  // O relógio da noite: ligado, a hora anda sozinha. O Mestre conduz a cena
  // e virar a hora no meio de uma perseguição é o que mais se esquece de
  // fazer — justamente quando mais importa.
  const [noiteComecouEm, setNoiteComecouEm] = useState(0);
  const [agoraDaNoite, setAgoraDaNoite] = useState(Date.now());
  /* A FICHA RÁPIDA é a do PRÓPRIO jogador, e só dele: na cena, cada um
     precisa saber quanto lhe resta e quanto soma na competência que vai
     usar. Abrir outra aba para isso custa a vez dele. O Mestre não ganha
     este painel — ele já tem o do token, e dois painéis no mesmo mapa
     disputam o mesmo canto. */
  const minhaFichaDaNoite = ehNoite && playerSheetId
    ? sheets.find(f => String(f.id) === String(playerSheetId)) || null
    : null;
  /* A HORA QUE VALE: a do relógio quando ele está ligado, senão a que o
     Mestre marcou na mão. Virar na mão reinicia a contagem a partir dali —
     automatismo que tira o controle de quem narra é automatismo errado. */
  const horaDaNoite = ehNoite && noiteComecouEm
    ? faseDoRelogio(noiteComecouEm, agoraDaNoite, MINUTOS_POR_FASE)
    : faseDaNoite;

  /* A PRESSÃO vem do Pavor acumulado das crianças, e ninguém a opera:
     quanto mais a mesa se assusta, mais a casa responde. É o que faz o
     cenário parecer vivo em vez de cenário. */
  const pressaoDaNoite = ehNoite ? pressaoDaMesa(sheets) : 0;

  /* Um ponto a mais ou a menos, da própria ficha do jogador.
     `merge` e um campo só: a ficha está aberta em outras telas ao mesmo
     tempo, e gravar o objeto inteiro daqui atropelaria o que ele estiver
     escrevendo na aba de Fichas. */
  const mudarPontoDaFicha = (campo, valor) => {
    if (!minhaFichaDaNoite?.id) return;
    setDoc(docIn(colecaoDasFichas, String(minhaFichaDaNoite.id)),
      { [String(campo)]: Number(valor) || 0 }, { merge: true })
      .catch(e => console.error('Erro ao mudar o ponto:', e));
  };

  const guardarCorDaFicha = (cor) => {
    if (!minhaFichaDaNoite) return;
    setDoc(
      docIn(colecaoDasFichas, String(minhaFichaDaNoite.id)),
      { corDaFichaRapida: String(cor) },
      { merge: true },
    ).catch(e => console.error('Erro ao guardar a cor da ficha:', e));
  };

  /* A LISTA DE APARIÇÕES É DO MESTRE.
     Isto lia a coleção inteira, sem filtro: é a lista de onde ele escolhe
     a imagem do vulto e o que vem na caçada. Para um jogador, a mesma
     leitura entregava TODAS as aparições — inclusive as de alcance
     "ninguém", que o Mestre ainda está montando.

     A correção de verdade está nas regras, que agora tratam `aparicoes`
     como material liberado por pessoa. Esta guarda existe para que a tela
     também não peça o que não é dela: sem ela, o jogador passaria a
     receber um erro de permissão a cada abertura do mapa. */
  useEffect(() => {
    if (!ehNoite || !masterMode) { setAparicoesDaMesa([]); return undefined; }
    const un = onSnapshot(col('aparicoes'),
      snap => setAparicoesDaMesa(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
      () => setAparicoesDaMesa([]));
    return () => un();
  }, [ehNoite, masterMode]);

  useEffect(() => {
    if (!ehNoite || !noiteComecouEm) return undefined;
    // De meio em meio minuto: a hora vira a cada 45, e um tique por segundo
    // só gastaria quadro numa tela que já tem mapa, tokens e névoa.
    const t = window.setInterval(() => setAgoraDaNoite(Date.now()), 30000);
    return () => window.clearInterval(t);
  }, [ehNoite, noiteComecouEm]);

  const [fogByMap, setFogByMap] = useState({});
  const [fogMode, setFogMode] = useState('off'); // off | add | erase
  const [fogBrush, setFogBrush] = useState(12);
  const fogDrawingRef = useRef(false);
  const fogSaveTimerRef = useRef(null);
  const [tokenLibrary, setTokenLibrary] = useState([]);
  const [showTokenLibrary, setShowTokenLibrary] = useState(false);
  const [rulerMode, setRulerMode] = useState(false);
  const [pingMode, setPingMode] = useState(false);
  const [tokenControllers,setTokenControllers]=useState({});
  const [claimingToken,setClaimingToken]=useState('');
  const leaseTrackerRef=useRef(createLeaseTracker());
  const leaseTimersRef=useRef(new Map());
  const localLeaseRef=useRef(null);
  const groupLeaseRef=useRef([]);
  const groupDragIdsRef=useRef([]);
  const groupDragStartRef=useRef({});
  const claimRef=useRef(false);
  const mountedMapRef=useRef(true);
  const mapIdentityRef=useRef('');
  const PING_META = {
    look:{label:'Olhe aqui',icon:'◎',color:'#b99ad9'},
    danger:{label:'Perigo',icon:'⚠',color:'#ef5872'},
    attack:{label:'Atacar',icon:'⚔',color:'#ff8a62'},
    move:{label:'Mover',icon:'➜',color:'#68d5ff'},
  };
  const [pingType, setPingType] = useState('look');
  const [battlePing, setBattlePing] = useState(null);
  const pingTimerRef = useRef(null);
  const [ruler, setRuler] = useState(null);
  const [pixelsPerMeter, setPixelsPerMeter] = useState(70);
  const [floatingEffects, setFloatingEffects] = useState([]);
  const rulerDrawingRef = useRef(false);

  useEffect(() => {
    const onPingType = event => {
      const type = String(event?.detail?.type || 'look');
      if (['look','danger','attack','move'].includes(type)) setPingType(type);
    };
    window.addEventListener('dinastia:ping-type', onPingType);
    return () => window.removeEventListener('dinastia:ping-type', onPingType);
  }, []);

  useEffect(() => {
    const subscribedAt = Date.now();
    let configPrimed = false;
    let feedPrimed = false;
    const seenPingIds = new Set();

    const remember = id => {
      if (!id) return;
      seenPingIds.add(id);
      if (seenPingIds.size > 80) {
        const recent = Array.from(seenPingIds).slice(-40);
        seenPingIds.clear();
        recent.forEach(value => seenPingIds.add(value));
      }
    };

    const isFreshAtSubscribe = row => {
      const createdAt = Number(row?.publishedAt || row?.createdAt || 0);
      if (!createdAt) return false;
      const age = subscribedAt - createdAt;
      return age >= -30000 && age <= 6500;
    };

    const receivePing = row => {
      const id = String(row?.id || '');
      if (!id || seenPingIds.has(id)) return;
      remember(id);
      setBattlePing(row);
      clearTimeout(pingTimerRef.current);
      pingTimerRef.current = setTimeout(() => setBattlePing(null), 5200);
    };

    // Assinaturas diretas: ações efêmeras nunca reutilizam um snapshot guardado
    // por outra montagem da tela.
    const uConfig = liveSnapshot(docIn('config','battlemap_ping'), snap => {
      if (!snap.exists()) return;
      const row = snap.data() || {};
      if (!configPrimed) {
        configPrimed = true;
        if (isFreshAtSubscribe(row)) receivePing(row);
        else remember(String(row.id || ''));
        return;
      }
      receivePing(row);
    }, error => console.error('Erro no canal direto do ping:', error));

    const uFeed = liveSnapshot(col('battlemap_ping_live'), snap => {
      if (!feedPrimed) {
        feedPrimed = true;
        const initialRows = snap.docs.map(entry => entry.data() || {});
        const freshest = initialRows
          .filter(isFreshAtSubscribe)
          .sort((a, b) => Number(b.publishedAt || b.createdAt || 0) - Number(a.publishedAt || a.createdAt || 0))[0];
        initialRows.forEach(row => {
          if (!freshest || String(row.id || '') !== String(freshest.id || '')) remember(String(row.id || ''));
        });
        if (freshest) receivePing(freshest);
        return;
      }
      snap.docChanges().forEach(change => {
        if (change.type !== 'removed') receivePing(change.doc.data() || {});
      });
    }, error => console.error('Erro no canal direto rápido do ping:', error));

    // Canal vivo (Realtime Database): chega antes dos documentos do Firestore;
    // o id do ping evita exibir o mesmo aviso duas vezes.
    const uLive = subscribePing(row => receivePing(row || {}));

    return () => {
      uConfig();
      uFeed();
      uLive();
      clearTimeout(pingTimerRef.current);
    };
  }, []);

  useEffect(() => { mapsRef.current = maps; }, [maps]);
  const mapTokensRef = useRef({});
  const canonicalRosterReadyRef = useRef(false);
  const liveTokenVersionRef = useRef({});
  // Canal ultraleve por token: transmite somente x/y durante o arraste.
  // Isso evita regravar o array completo de tokens a cada movimento do mouse.
  const livePositionVersionRef = useRef({});
  const liveClientIdRef = useRef(`client_${Date.now()}_${Math.random().toString(36).slice(2)}`);
  // Abre o canal vivo assim que o mapa monta, para que o primeiro arraste já saia por ele.
  useEffect(() => onLiveConnection(() => {}), []);
  const liveSequenceRef = useRef(0);
  const livePositionWriteStateRef = useRef({});
  const remotePositionQueueRef = useRef(new Map());
  const remotePositionFrameRef = useRef(0);
  const authoritativePositionRef = useRef({});
  const authoritativeRotationRef = useRef({});
  const authoritativeFlipRef = useRef({});
  const [flippingId, setFlippingId] = useState('');
  const flipTimerRef = useRef(null);
  const remoteMotionVersionRef = useRef({});
  const rotationLastWriteRef = useRef({});
  const rotationPointerRef = useRef({ tokenId: null, element: null });
  const [rotatingId, setRotatingId] = useState(null);
  const activeMapRevisionRef = useRef(0);

  const mergeIncomingTokenState = (mapId, incomingTokens, previousTokens = []) => {
    const id = String(mapId);
    const prevById = new Map((previousTokens || []).map(token => [String(token.id), token]));
    return (incomingTokens || []).map(token => {
      const tid = String(token.id);
      const live = authoritativePositionRef.current[`${id}:${tid}`];
      const previous = prevById.get(tid);
      const liveRotation = authoritativeRotationRef.current[`${id}:${tid}`];
      const rotationPatch = Number.isFinite(liveRotation) ? { rotation: liveRotation } : {};
      if (live && Number.isFinite(live.x) && Number.isFinite(live.y)) {
        return { ...token, x: live.x, y: live.y, ...rotationPatch };
      }
      if (previous && Number.isFinite(Number(previous.x)) && Number.isFinite(Number(previous.y))) {
        return { ...token, x: Number(previous.x), y: Number(previous.y), ...rotationPatch };
      }
      return Number.isFinite(liveRotation) ? { ...token, rotation: liveRotation } : token;
    });
  };

  useEffect(() => { mapTokensRef.current = mapTokens; }, [mapTokens]);

  useEffect(() => {
    setZoom(1);
    recomputeFit();
    const t = setTimeout(recomputeFit, 150);
    window.addEventListener('resize', recomputeFit);
    return () => { clearTimeout(t); window.removeEventListener('resize', recomputeFit); };
  }, [editingId, activeId, masterMode]);

  useEffect(() => {
    const u1 = onSnapshot(col('battlemaps'), snap => {
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setMaps(sortBattleMaps(data)); setLoaded(true);
    });
    const u1b = liveSnapshot(col('battlemap_tokens'), { includeMetadataChanges: true }, snap => {
      if (snap.metadata?.fromCache && canonicalRosterReadyRef.current) return;
      if (!snap.metadata?.fromCache) canonicalRosterReadyRef.current = true;
      const incoming = {};
      const records = {};
      const deletedByMap = {};
      snap.docs.forEach(entry => {
        const data = entry.data() || {};
        if (data.recordType === 'token-v2' && data.mapId != null && data.tokenId != null) {
          (records[String(data.mapId)] ||= []).push(data);
          if (!entry.metadata.hasPendingWrites && !entry.metadata.fromCache) tokenOutbox.acknowledge(data);
        } else if (Array.isArray(data.tokens)) {
          deletedByMap[String(entry.id)] = (data.deletedTokenIds || []).map(String);
          incoming[String(entry.id)] = data.tokens.filter(token => !(data.deletedTokenIds || []).map(String).includes(String(token.id)));
        }
      });
      setMapTokens(prev => {
        const next = { ...prev };
        for (const mapId of new Set([...Object.keys(prev), ...Object.keys(incoming), ...Object.keys(records)])) {
          // Previous render/boot data supplies positions only, never roster membership.
          // The complete canonical snapshot and explicit pending edits own the count.
          const legacy = (incoming[mapId] || []).filter(token => !(deletedByMap[mapId] || []).includes(String(token.id)));
          const tokens = resolveTokenRoster(legacy, records[mapId] || [], tokenOutbox.operations(mapId));
          next[mapId] = mergeIncomingTokenState(mapId, tokens, prev[mapId] || []);
        }
        mapTokensRef.current = next;
        return next;
      });
    }, error => console.error('Erro no realtime canônico dos tokens:', error));
    // Canal leve de sincronização ao vivo. O documento contém apenas o mapa ativo
    // e as posições dos tokens, sem carregar novamente a imagem do mapa.
    // Historical battlemap_live_tokens is not a roster authority. Movement stays
    // on battlemap_live_positions; archived boot arrays can contain removed copies.

    const activeMapRef = docIn('config', 'battlemap_active');
    const applyActiveMap = (data) => {
      // A ordem de snapshots do Firestore é a autoridade. Nunca rejeitar uma
      // troca de mapa por revision/updatedAt produzidos em outro computador.
      setActiveId(data?.activeId || '');
    };
    const u2 = onSnapshot(activeMapRef, snap => {
      if (snap.exists()) applyActiveMap(snap.data());
    }, err => console.error('Erro ao sincronizar mapa ativo:', err));
    const u3 = onSnapshot(access?.role==='visitor'?query(col(colecaoDasFichas),where('visitorId','==',String(access.visitorId||'invalid'))):col(colecaoDasFichas), snap => {
      const all = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      const vitals = {};
      all.forEach(s => { vitals[String(s.id)] = { id:String(s.id), nome:s.nome||'', foto:s.foto||'', classe:s.classe||'', hp:Number(s.hp||0), maxHp:getSheetMaxHp(s) }; });
      setSheetVitals(vitals);
      setSheets(access?.role === 'visitor'
        ? all.filter(s => String(s.visitorId || '') === String(access.visitorId || ''))
        : (!masterMode && playerSheetId ? all.filter(s => String(s.id) === String(playerSheetId)) : all));
    });
    const u4 = onSnapshot(docIn('config', 'customAbilities'), snap => {
      if (snap.exists()) setCustomAbilities(snap.data() || {});
    });
    const uPecados = ehCain
      ? onSnapshot(col('pecados'), snap => setPecadosDaMesa(snap.docs.map(d => ({ id: d.id, ...d.data() }))), () => {})
      : null;
    const uEnemies = onSnapshot(col('enemies'), snap => {
      setEnemies(snap.docs.map(d => ({ id:d.id, ...d.data() })));
    });
    const uFog = onSnapshot(col('battlemap_fog'), snap => {
      const next = {};
      snap.docs.forEach(d => { next[String(d.id)] = Array.isArray(d.data()?.patches) ? d.data().patches : []; });
      setFogByMap(next);
    });
    const uLibrary = onSnapshot(col('battlemap_token_library'), snap => {
      setTokenLibrary(snap.docs.map(d => ({ id:d.id, ...d.data() })));
    });
    const uFx = onSnapshot(docIn('config','battlemap_effect'), snap => {
      if(!snap.exists()) return; const fx=snap.data();
      if(!fx?.id || Date.now()-(fx.ts||0)>5000) return;
      setFloatingEffects(prev=>[...prev.filter(x=>x.id!==fx.id),fx]);
      setTimeout(()=>setFloatingEffects(prev=>prev.filter(x=>x.id!==fx.id)),2800);
    });
    return () => { u1(); u1b(); u2(); u3(); u4(); uEnemies(); uPecados?.(); uFog(); uLibrary(); uFx(); };
  }, []);


  useEffect(()=>{
    if(maps.length) try{localStorage.setItem(CACHE_MAPAS(),JSON.stringify(maps));}catch(_){}
  },[maps]);
  useEffect(()=>{
    if(sheets.length) try{localStorage.setItem(CACHE_FICHAS(),JSON.stringify(sheets));}catch(_){}
  },[sheets]);
  useEffect(()=>{
    if(loaded || maps.length) return;
    try{const cached=JSON.parse(localStorage.getItem(CACHE_MAPAS())||'[]');if(cached.length){setMaps(cached);setLoaded(true);}}catch(_){}
  },[loaded,maps.length]);

  useEffect(() => {
    if (!masterMode) return;
    if (!editingId && activeId) setEditingId(activeId);
    if (!editingId && !activeId && maps.length > 0) setEditingId(maps[0].id);
  }, [masterMode, activeId, maps, editingId]);

  const currentMapId = masterMode ? (editingId || activeId) : activeId;
  /* O ajuste de luz do Mestre virou filtro da IMAGEM do mapa, que fica
     parada: o navegador filtra uma vez e guarda. Pendurado no container
     das peças animadas, como era antes, ele refazia uma camada do tamanho
     do mapa a cada quadro — metade do travamento. Ver ambientacao.mjs. */
  const filtroDoMapaAtual = useMemo(
    () => filtroDoMapa(ajustesDaMesa[currentMapId]),
    [ajustesDaMesa, currentMapId],
  );
  mapIdentityRef.current=String(currentMapId);
  const currentMapRaw = maps.find(m => String(m.id) === String(currentMapId));
  const currentOriginalImage = currentMapRaw ? originalMapImages[String(currentMapRaw.id)] : '';
  const currentMap = currentMapRaw ? { ...currentMapRaw, img: currentOriginalImage || currentMapRaw.img || '', tokens: resolveTokenRoster(mapTokens[String(currentMapRaw.id)] || [], [], tokenOutbox.operations(currentMapRaw.id)) } : null;

  // Se a ficha controla um único token nesta mesa, ele já fica pronto para as setas.
  useEffect(() => {
    if (!ehNoite || masterMode || selectedId || !currentMap) return;
    const controlaveis = (currentMap.tokens || []).filter(t => !t.hidden && canControlMapToken(t));
    if (controlaveis.length === 1) setSelectedId(controlaveis[0].id);
  }, [ehNoite, masterMode, selectedId, currentMap?.id, currentMap?.tokens, playerSheetId, access]);

  // A prévia acompanha o mapa normalmente. A imagem original, que pode ocupar
  // dezenas de megabytes já decodificada, só é buscada ao aproximar; ao afastar
  // ou trocar de mapa, liberamos a cópia antiga para não acumular RAM/GPU.
  const precisaImagemOriginal = zoom > 1.25;
  useEffect(() => {
    const mapId = String(currentMapId || '');
    const uploadId = String(currentMapRaw?.imgUploadId || '');
    const chunkCount = Number(currentMapRaw?.imgChunkCount || 0);
    setOriginalMapImages(prev => {
      const current = prev[mapId];
      if (!precisaImagemOriginal) return Object.keys(prev).length ? {} : prev;
      const keys = Object.keys(prev);
      if (current && keys.length === 1 && keys[0] === mapId) return prev;
      return current ? { [mapId]: current } : {};
    });
    if (!precisaImagemOriginal || !mapId || !uploadId || !chunkCount) return;
    const chunksQuery = query(col('battlemap_media_chunks'), where('mapId', '==', mapId));
    return onSnapshot(chunksQuery, snap => {
      const chunks = [];
      snap.docs.forEach(d => {
        const row = d.data() || {};
        if (String(row.uploadId || '') !== uploadId) return;
        const index = Number(row.index);
        if (!Number.isInteger(index) || index < 0 || index >= chunkCount || typeof row.data !== 'string') return;
        chunks[index] = row.data;
      });
      if (chunks.length < chunkCount) return;
      const ordered = Array.from({ length: chunkCount }, (_, index) => chunks[index] || '');
      if (ordered.some(chunk => !chunk)) return;
      const original = ordered.join('');
      setOriginalMapImages(prev => {
        if (prev[mapId] === original && Object.keys(prev).length === 1) return prev;
        return { [mapId]: original };
      });
    }, err => console.error('Erro ao carregar imagem original do mapa:', err));
  }, [currentMapId, currentMapRaw?.imgUploadId, currentMapRaw?.imgChunkCount, precisaImagemOriginal]);

  // Escuta somente as posições do mapa aberto. Canal low-latency em slots por token.
  useEffect(() => {
    if (!currentMapId) return;
    remotePositionQueueRef.current.clear();
    if (remotePositionFrameRef.current) cancelAnimationFrame(remotePositionFrameRef.current);
    remotePositionFrameRef.current = 0;

    const flushRemotePositions = () => {
      remotePositionFrameRef.current = 0;
      if (!remotePositionQueueRef.current.size) return;
      const patchMap = new Map(remotePositionQueueRef.current);
      remotePositionQueueRef.current.clear();

      setMapTokens(prev => {
        const currentTokens = prev[String(currentMapId)] || [];
        let changed = false;
        const nextTokens = currentTokens.map(token => {
          const patch = patchMap.get(String(token.id));
          if (!patch) return token;
          const hasPosition = Number.isFinite(patch.x) && Number.isFinite(patch.y);
          const hasRotation = Number.isFinite(patch.rotation);
          const hasFlip = typeof patch.flipped === 'boolean';
          const sameX = !hasPosition || Math.abs(Number(token.x || 0) - patch.x) < 0.00001;
          const sameY = !hasPosition || Math.abs(Number(token.y || 0) - patch.y) < 0.00001;
          const sameRotation = !hasRotation || Math.abs(Number(token.rotation || 0) - patch.rotation) < 0.01;
          const sameFlip = !hasFlip || Boolean(token.flipped) === patch.flipped;
          if (sameX && sameY && sameRotation && sameFlip) return token;
          changed = true;
          return {
            ...token,
            ...(hasPosition ? { x: patch.x, y: patch.y } : {}),
            ...(hasRotation ? { rotation: patch.rotation } : {}),
            ...(hasFlip ? { flipped: patch.flipped } : {}),
          };
        });
        if (!changed) return prev;
        const next = { ...prev, [String(currentMapId)]: nextTokens };
        mapTokensRef.current = next;
        return next;
      });
    };

    const scheduleRemoteFlush = () => {
      if (remotePositionFrameRef.current) return;
      remotePositionFrameRef.current = requestAnimationFrame(flushRemotePositions);
    };

    const acceptPositionVersion = (tokenId, data) => {
      const key = String(currentMapId) + ':' + String(tokenId);
      const source = String(data.motionSession || data.clientId || 'legacy');
      const seq = Number(data.seq || 0);
      const updatedAt = Number(data.updatedAt || 0);
      const previous = remoteMotionVersionRef.current[key];

      if (previous && source === previous.source && seq && previous.seq && seq <= previous.seq) return false;
      remoteMotionVersionRef.current[key] = { source, seq, updatedAt, receivedAt: performance.now() };
      return true;
    };

    const applyRemoteRow = data => {
        if (String(data.mapId) !== String(currentMapId) || data.tokenId === undefined) return;

        // O token local já acompanha o ponteiro imediatamente. Ignorar o próprio
        // eco impede o ACK remoto de disputar com a posição da mão do jogador.
        const tokenId = String(data.tokenId);
        if(data.channel==='control-lease-v1'){
          const leaseKey=String(currentMapId)+':'+tokenId;
          leaseTrackerRef.current.observe(leaseKey,data);
          clearTimeout(leaseTimersRef.current.get(leaseKey));
          const owner=leaseTrackerRef.current.owner(leaseKey,String(liveClientIdRef.current));
          setTokenControllers(previous=>({...previous,[tokenId]:owner?owner.name||'Outro participante':''}));
          if(owner)leaseTimersRef.current.set(leaseKey,setTimeout(()=>setTokenControllers(previous=>({...previous,[tokenId]:''})),6500));
          return;
        }
        const remoteClientId = String(data.clientId || '');
        const ownClientId = String(liveClientIdRef.current);
        if (remoteClientId && remoteClientId !== ownClientId && String(data.channel || '') === 'motion-v2') {
          remoteTokenLeaseRef.current[String(currentMapId) + ':' + tokenId] = { clientId: remoteClientId, until: Date.now() + 1200 };
        }
        if (remoteClientId === ownClientId) return;
        // Enquanto este cliente arrasta o token, snapshots de outro cliente nunca
        // disputam o mesmo estado React. Após o pointerup o próximo snapshot remoto
        // volta a ser aceito normalmente.
        if (String(draggingIdRef.current || '') === tokenId) return;
        const currentPatch = remotePositionQueueRef.current.get(tokenId) || {};
        const nextPatch = { ...currentPatch };
        let changed = false;

        const x = Number(data.x);
        const y = Number(data.y);
        if (Number.isFinite(x) && Number.isFinite(y) && acceptPositionVersion(tokenId, data)) {
          authoritativePositionRef.current[String(currentMapId) + ':' + tokenId] = { x, y };
          nextPatch.x = x;
          nextPatch.y = y;
          changed = true;
        }

        const rotation = Number(data.rotation);
        if (Number.isFinite(rotation)) {
          const normalizedRotation = ((rotation % 360) + 360) % 360;
          authoritativeRotationRef.current[String(currentMapId) + ':' + tokenId] = normalizedRotation;
          nextPatch.rotation = normalizedRotation;
          changed = true;
        }

        // Espelhamento: o personagem "se vira" para quem olha o mapa de outro aparelho.
        if (typeof data.flipped === 'boolean') {
          authoritativeFlipRef.current[String(currentMapId) + ':' + tokenId] = data.flipped;
          nextPatch.flipped = data.flipped;
          changed = true;
        }

        if (changed) remotePositionQueueRef.current.set(tokenId, nextPatch);
    };

    const positionsQuery = query(col('battlemap_live_positions'), where('mapId', '==', String(currentMapId)));
    // Movimento usa transporte direto, como o dado 3D compartilhado.
    const unsub = liveSnapshot(positionsQuery, snap => {
      const orderedPositionChanges = snap.docChanges()
        .filter(change => change.type !== 'removed')
        .filter(change => {
          const row = change.doc.data() || {};
          const channel = String(row.channel || '');
          if (channel !== 'motion-v2' && channel !== 'position-final-v1' && channel !== 'control-lease-v1') return false;
          if (/_p[3-5]$/.test(change.doc.id)) return false;
          return true;
        })
        .sort((a, b) => {
          const aFinal = String((a.doc.data() || {}).channel || '') === 'position-final-v1' ? 1 : 0;
          const bFinal = String((b.doc.data() || {}).channel || '') === 'position-final-v1' ? 1 : 0;
          return aFinal - bFinal;
        });
      orderedPositionChanges.forEach(change => {
        if (change.type === 'removed') return;
        applyRemoteRow(change.doc.data() || {});
      });
      if (remotePositionQueueRef.current.size) scheduleRemoteFlush();
    }, err => console.error('Erro no canal low-latency do mapa atual:', err));

    // Canal vivo (Realtime Database): mesma validação, latência de dezenas de ms.
    const unsubLive = subscribeTokenMotion(currentMapId, (tokenId, data) => {
      applyRemoteRow({ ...data, tokenId, mapId: String(currentMapId), channel: 'motion-v2' });
      if (remotePositionQueueRef.current.size) scheduleRemoteFlush();
    });

    return () => {
      unsub();
      unsubLive();
      if (remotePositionFrameRef.current) cancelAnimationFrame(remotePositionFrameRef.current);
      remotePositionFrameRef.current = 0;
      remotePositionQueueRef.current.clear();
    };
  }, [currentMapId]);

  // Ao recuperar a internet, retornar à aba ou trocar de mapa, busca uma cópia
  // diretamente do servidor para impedir que algum jogador permaneça em estado antigo.
  useEffect(() => {
    if (!activeId) return;
    const refreshActiveState = async () => {
      try {
        const [mapSnap, activeSnap] = await Promise.all([
          getDocFromServer(docIn('battlemaps', String(activeId))),
          getDocFromServer(docIn('config', 'battlemap_active')),
        ]);
        if (activeSnap.exists()) {
          const d = activeSnap.data();
          setActiveId(d.activeId || '');
        }
        if (mapSnap.exists()) setMaps(prev => {
          const map = { id: mapSnap.id, ...mapSnap.data() };
          return prev.some(m => String(m.id) === String(map.id)) ? prev.map(m => String(m.id) === String(map.id) ? map : m) : [...prev, map];
        });

      } catch (_) {}
    };
    refreshActiveState();
    const onVisible = () => { if (document.visibilityState === 'visible') refreshActiveState(); };
    window.addEventListener('online', refreshActiveState);
    window.addEventListener('focus', refreshActiveState);
    document.addEventListener('visibilitychange', onVisible);
    // As assinaturas onSnapshot já mantêm mapa e mapa ativo sincronizados.
    // Evita reler documentos completos (incluindo imagem do mapa) em intervalo fixo
    // em cada dispositivo conectado; faz a reconciliação ao retornar/reconectar.
    return () => { window.removeEventListener('online', refreshActiveState); window.removeEventListener('focus', refreshActiveState); document.removeEventListener('visibilitychange', onVisible); };
  }, [activeId]);

  // Referências estáveis evitam que o listener da roda seja recriado a cada mudança de zoom.
  const zoomRef = useRef(1);
  const currentMapRef = useRef(null);
  useEffect(() => { zoomRef.current = zoom; }, [zoom]);
  useEffect(() => { currentMapRef.current = currentMap; }, [currentMap]);

  // Listener nativo e explicitamente não passivo. Isso evita erros de preventDefault
  // em alguns navegadores e impede que a aba do mapa derrube toda a aplicação.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || !currentMap?.img) return;

    const onWheel = (e) => {
      e.preventDefault();
      const map = currentMapRef.current;
      if (!map?.img) return;

      const oldZoom = zoomRef.current;
      const direction = e.deltaY < 0 ? 1 : -1;
      const step = 0.18;
      const nextZoom = Math.max(1, Math.min(4, Number((oldZoom + direction * step).toFixed(2))));
      if (nextZoom === oldZoom) return;

      const rect = frame.getBoundingClientRect();
      const cursorX = e.clientX - rect.left;
      const cursorY = e.clientY - rect.top;
      const contentX = frame.scrollLeft + cursorX;
      const contentY = frame.scrollTop + cursorY;
      const ratio = nextZoom / oldZoom;

      zoomRef.current = nextZoom;
      setZoom(nextZoom);

      requestAnimationFrame(() => {
        const updatedFrame = frameRef.current;
        if (!updatedFrame) return;
        if (nextZoom <= 1) {
          updatedFrame.scrollLeft = 0;
          updatedFrame.scrollTop = 0;
          return;
        }
        updatedFrame.scrollLeft = contentX * ratio - cursorX;
        updatedFrame.scrollTop = contentY * ratio - cursorY;
      });
    };

    frame.addEventListener('wheel', onWheel, { passive: false });
    return () => frame.removeEventListener('wheel', onWheel);
  }, [currentMapId, currentMap?.img]);

  // Arraste do mapa ampliado: clique em uma área vazia e puxe em qualquer direção.
  // Os tokens usam stopPropagation, portanto continuam sendo arrastados normalmente.
  const onMapPanStart = (e) => {
    if (multiSelectMode) return;
    const frame = frameRef.current;
    if (!frame || zoomRef.current <= 1 || e.button > 1) return;
    e.preventDefault();
    panStartRef.current = {
      x: e.clientX, y: e.clientY,
      scrollLeft: frame.scrollLeft, scrollTop: frame.scrollTop,
      pointerId: e.pointerId,
    };
    setIsPanning(true);
    try { frame.setPointerCapture(e.pointerId); } catch (_) {}
  };

  const mapPercentAtPointer = e => {
    const map = mapRef.current;
    if (!map) return null;
    const rect = map.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)),
    };
  };
  const startTokenMarquee = e => {
    if (!multiSelectMode || pingMode || rulerMode || e.button !== 0) return false;
    const point = mapPercentAtPointer(e);
    if (!point) return false;
    e.preventDefault();
    e.stopPropagation();
    marqueeStartRef.current = { ...point, clientX: e.clientX, clientY: e.clientY, pointerId: e.pointerId };
    setMarquee({ left: point.x, right: point.x, top: point.y, bottom: point.y });
    try { frameRef.current?.setPointerCapture(e.pointerId); } catch (_) {}
    return true;
  };
  const moveTokenMarquee = e => {
    if (!marqueeStartRef.current) return false;
    const point = mapPercentAtPointer(e);
    if (!point) return true;
    e.preventDefault();
    setMarquee({ left: marqueeStartRef.current.x, top: marqueeStartRef.current.y, right: point.x, bottom: point.y });
    return true;
  };
  const endTokenMarquee = e => {
    const start = marqueeStartRef.current;
    if (!start) return false;
    const point = mapPercentAtPointer(e) || start;
    const movedEnough = Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) >= 8;
    if (movedEnough) {
      const ids = tokenIdsInMarquee(mapTokensRef.current[String(currentMap?.id)] || currentMap?.tokens || [], { left: start.x, top: start.y, right: point.x, bottom: point.y }, canControlMapToken);
      setSelectedTokenIds(ids);
      setSelectedId(ids[0] || null);
    }
    marqueeStartRef.current = null;
    setMarquee(null);
    try { frameRef.current?.releasePointerCapture(start.pointerId); } catch (_) {}
    return true;
  };

  const onMapPanMove = (e) => {
    if (moveTokenMarquee(e)) return;
    if (!isPanning) return;
    const frame = frameRef.current;
    if (!frame) return;
    e.preventDefault();
    const start = panStartRef.current;
    frame.scrollLeft = start.scrollLeft - (e.clientX - start.x);
    frame.scrollTop = start.scrollTop - (e.clientY - start.y);
  };

  const endMapPan = (e) => {
    if (endTokenMarquee(e)) return;
    if (!isPanning) return;
    const frame = frameRef.current;
    setIsPanning(false);
    if (frame && e?.pointerId != null) {
      try { frame.releasePointerCapture(e.pointerId); } catch (_) {}
    }
  };

  const rulerPoint = e => {
    const el=mapRef.current;if(!el)return null;const r=el.getBoundingClientRect();return {x:Math.max(0,Math.min(100,((e.clientX-r.left)/r.width)*100)),y:Math.max(0,Math.min(100,((e.clientY-r.top)/r.height)*100))};
  };
  const startRuler = e => { if(!rulerMode)return; e.stopPropagation(); e.preventDefault(); const p=rulerPoint(e); if(!p)return; rulerDrawingRef.current=true; setRuler({start:p,end:p}); };
  const moveRuler = e => { if(!rulerMode||!rulerDrawingRef.current)return; const p=rulerPoint(e); if(p)setRuler(r=>r?{...r,end:p}:r); };
  const endRuler = () => { rulerDrawingRef.current=false; };

  /* Pôr uma estrela. Não há como tirar, e não falta nada: ela vive dois
     segundos e some sozinha. A primeira versão tinha o toque duplo para
     apagar, e virou código morto no instante em que a marca passou a ter
     prazo. */
  const porEstrela = e => {
    if (!marcando || !masterMode) return false;
    const mapaId = currentMap ? String(currentMap.id) : '';
    const ponto = rulerPoint(e);
    if (!ponto || !mapaId) return false;
    e.stopPropagation(); e.preventDefault();

    const nova = marcaNova({ ...ponto, mapa: mapaId, por: membro?.uid || '' });
    if (nova) addDoc(col('marcas_esconderijo'), nova).catch(() => {});
    return true;
  };

  /* O MESMO TOQUE FAZ DUAS COISAS, e qual delas depende de haver um tipo
     escolhido na paleta. Com tipo: põe. Sem tipo: pega a peça de baixo
     para ajustar. Foi a única forma de caber num dedo só — um modo "pôr"
     e um modo "ajustar" separados obrigariam o Mestre a trocar de modo
     toda vez que errasse a posição de uma luz. */
  const porOuPegarPeca = e => {
    if (!ambientando || !masterMode) return false;
    const mapaId = currentMap ? String(currentMap.id) : '';
    const ponto = rulerPoint(e);
    if (!ponto || !mapaId) return false;
    e.stopPropagation(); e.preventDefault();

    if (tipoEscolhido) {
      if (!cabeMais(pecasDaMesa, mapaId)) return true;
      const nova = pecaNova({ tipo: tipoEscolhido, ...ponto, mapa: mapaId });
      if (nova) {
        addDoc(col('ambientacao'), nova)
          .then(ref => setPecaEscolhida(ref.id))
          .catch(e2 => console.error('Erro ao pôr a peça:', e2));
      }
      return true;
    }

    const achada = pecaEm(pecasDaMesa, ponto, mapaId);
    setPecaEscolhida(achada?.id || '');
    return true;
  };

  const guardarPeca = peca => {
    if (!peca?.id) return;
    setDoc(docIn('ambientacao', String(peca.id)), peca, { merge: true })
      .catch(e => console.error('Erro ao guardar a peça:', e));
  };
  const apagarPeca = peca => {
    if (!peca?.id) return;
    setPecaEscolhida('');
    deleteDoc(docIn('ambientacao', String(peca.id))).catch(() => {});
  };
  const guardarAjuste = ajuste => {
    const mapaId = currentMap ? String(currentMap.id) : '';
    if (!mapaId) return;
    /* Um documento com o ajuste de cada mapa dentro, e não um por mapa:
       são três números por mapa, e sete documentos para isso dariam sete
       assinaturas abertas durante a noite inteira. */
    setDoc(docIn('config', 'ambientacao'), { [mapaId]: ajuste }, { merge: true })
      .catch(e => console.error('Erro ao guardar o ajuste:', e));
  };
  const ownPingSheet = !masterMode && playerSheetId ? sheetVitals[String(playerSheetId)] : null;
  const ownPingClass = ownPingSheet?.classe || '';
  const ownPingClassDef = CLASSES.find(c => c.id === ownPingClass);
  const ownPingColor = masterMode ? '#D6A7FF' : (SHEET_COLORS[ownPingClass] || ownPingClassDef?.color || '#A855F7');
  const ownPingName = masterMode ? 'Mestre' : (ownPingSheet?.nome || 'Jogador');
  const sendMapPing = async e => {
    const pingMeta = PING_META[pingType] || PING_META.look;
    if (!pingMode || !currentMap) return;
    e.preventDefault(); e.stopPropagation();
    const point = rulerPoint(e);
    if (!point) return;
    const ping = {
      id: `ping_${Date.now()}_${Math.random().toString(36).slice(2,7)}`,
      mapId: String(currentMap.id), x: point.x, y: point.y,
      color: ownPingColor, name: ownPingName, sheetId: String(playerSheetId || ''),
      role: masterMode ? 'master' : 'player', type: pingType, pingLabel: pingMeta.label, icon: pingMeta.icon, createdAt: Date.now(),
    };
    setBattlePing(ping);
    setPingMode(false);
    clearTimeout(pingTimerRef.current);
    pingTimerRef.current = setTimeout(() => setBattlePing(null), 5200);
    const pingSlot = Math.floor(Math.random() * 8);
    const liveFirst = liveChannelConnected();
    if (liveFirst) publishPing(ping).catch(e => console.warn('Ping pelo canal vivo falhou; o Firestore ainda entrega.', e));
    Promise.allSettled([
      setDoc(docIn('config','battlemap_ping'), ping),
      ...(liveFirst ? [] : [setDoc(docIn('battlemap_ping_live','slot_' + pingSlot), { ...ping, publishedAt: Date.now() }, { merge: true })]),
    ]).then(results => {
      if (results.every(result => result.status === 'rejected')) console.error('Erro ao enviar ping no mapa pelos canais realtime.');
    });
  };

  const persistMap = (mapId, data) => {
    const { tokens, ...meta } = data;
    clearTimeout(saveTimeout.current[mapId]);
    saveTimeout.current[mapId] = setTimeout(async () => {
      try { await setDoc(docIn('battlemaps', String(mapId)), meta); } catch (e) { console.error(e); }
    }, 450);
  };

  // Tokens ficam em documento à parte (leve) — grava quase instantaneamente, sem carregar a imagem junto
  // BATTLEMAP DURABLE POSITION COMMIT 2026-09-14
  const writeLiveTokens = async (mapId, tokens, persistArchive = false, removedIds = []) => {
    if (!persistArchive) return true;
    const write = (key, record) => {
      const controlsPosition=['x','y','rotation'].some(field=>record.token[field]!==undefined)&&!!localLeaseRef.current;
      const positionOwner=String(liveClientIdRef.current);
      const baseline = (mapTokensRef.current[record.mapId] || []).find(token => String(token.id) === record.tokenId) || {};
      const ref=docIn('battlemap_tokens', key);
      // Adds, removals and non-position edits don't need a read/transaction.
      // Using a merge write avoids transaction contention when several players
      // add tokens or update their sheets at the same time. Movement still uses
      // the lease-checked transaction below.
      if(!controlsPosition){
        return setDoc(ref,record,{merge:true});
      }
      return runTransaction(db, async transaction => {
        const snapshot = await transaction.get(ref);
        if(controlsPosition){
          const lease=await transaction.get(docIn('battlemap_live_positions',String(record.mapId)+'_'+String(record.tokenId)+'_lease'));
          if(lease.exists()&&lease.data().clientId!==positionOwner){const error=new Error('Outro participante assumiu este token. A posição anterior não foi reaplicada.');error.code='token-control-lost';throw error;}
        }
        // First touch copies the legacy token once; later writes carry only the
        // changed fields, so movement never resends all other tokens or photos.
        const token = !snapshot.exists() && !record.deleted ? { ...baseline, ...record.token } : record.token;
        transaction.set(ref, { ...record, token }, { merge: true });
      });
    };
    try {
      await Promise.all([
        ...tokens.map(token => tokenOutbox.enqueue(mapId, token.id, token, false, write)),
        ...removedIds.map(id => tokenOutbox.enqueue(mapId, id, { id }, true, write)),
      ]);
    } catch (error) {
      console.error('battlemap-token-write-failed', { mapId: String(mapId), code: error?.code, message: error?.message });
      throw error;
    }
    return true;
  };

  const writeLivePosition = (mapId, tokenId, x, y) => {
    const id = String(mapId);
    const tid = String(tokenId);
    const key = id + ':' + tid;
    const px = Math.round(Number(x) * 1000) / 1000;
    const py = Math.round(Number(y) * 1000) / 1000;
    if (!Number.isFinite(px) || !Number.isFinite(py)) return;

    authoritativePositionRef.current[key] = { x: px, y: py };
    const state = livePositionWriteStateRef.current[key] || {
      inFlight: 0,
      pending: null,
      motionSession: String(liveClientIdRef.current) + '_' + Date.now().toString(36),
    };
    livePositionWriteStateRef.current[key] = state;
    state.pending = { x: px, y: py };

    const flushLatest = () => {
      if (!state.pending || state.inFlight >= 2) return;
      const point = state.pending;
      state.pending = null;
      state.inFlight += 1;
      liveSequenceRef.current += 1;
      const seq = liveSequenceRef.current;
      const slot = seq % 3;

      const motion = {
        mapId: id,
        tokenId: tid,
        x: point.x,
        y: point.y,
        seq,
        motionSession: state.motionSession,
        channel: 'motion-v2',
        clientId: liveClientIdRef.current,
        actorName:masterMode?'Mestre':ownPingName||'Jogador',
        updatedAt: Date.now(),
      };
      const transport = liveChannelConnected()
        ? publishTokenMotion(id, tid, motion)
        : setDoc(docIn('battlemap_live_positions', id + '_' + tid + '_p' + slot), motion, { merge: true });
      transport
        .catch(e => console.error('Erro ao transmitir posição low-latency:', e))
        .finally(() => {
          state.inFlight = Math.max(0, state.inFlight - 1);
          if (state.pending) queueMicrotask(flushLatest);
        });
    };

    flushLatest();
  };

  const commitCanonicalTokenPosition = async (mapId, token) => {
    const id = String(mapId);
    const tid = String(token?.id ?? '');
    const x = Math.round(Number(token?.x) * 1000) / 1000;
    const y = Math.round(Number(token?.y) * 1000) / 1000;
    if (!tid || !Number.isFinite(x) || !Number.isFinite(y)) throw new Error('Posição final inválida');

    const key = id + ':' + tid;
    authoritativePositionRef.current[key] = { x, y };
    const writerState = livePositionWriteStateRef.current[key];
    const motionSession = String(writerState?.motionSession || (String(liveClientIdRef.current) + '_final'));
    const rotation = Number.isFinite(Number(token?.rotation)) ? ((Number(token.rotation) % 360) + 360) % 360 : undefined;

    let commitError = null;
    for (const delay of [0, 90, 260]) {
      if (delay) await new Promise(resolve => setTimeout(resolve, delay));
      liveSequenceRef.current += 1;
      const seq = liveSequenceRef.current;
      try {
        await setDoc(docIn('battlemap_live_positions', id + '_' + tid + '_final'), {
          mapId: id,
          tokenId: tid,
          x,
          y,
          ...(rotation === undefined ? {} : { rotation }),
          seq,
          motionSession,
          channel: 'position-final-v1',
          clientId: liveClientIdRef.current,
          updatedAt: Date.now(),
        }, { merge: true });
        commitError = null;
        break;
      } catch (error) {
        commitError = error;
      }
    }
    if (commitError) throw commitError;

    // Limpa apenas formatos que a versão atual NUNCA mais escreve. p0..p2 continuam
    // disponíveis para um novo drag imediatamente, evitando corrida com o próximo gesto.
    const obsoleteIds = [
      id + '_' + tid,
      id + '_' + tid + '_p3',
      id + '_' + tid + '_p4',
      id + '_' + tid + '_p5',
    ];
    await Promise.allSettled(obsoleteIds.map(docId => deleteDoc(docIn('battlemap_live_positions', docId))));
    return true;
  };

  const normalizeTokenRotation = value => ((Math.round(Number(value) || 0) % 360) + 360) % 360;

  const writeLiveRotation = (mapId, tokenId, rotation) => {
    const id = String(mapId);
    const tid = String(tokenId);
    const normalized = normalizeTokenRotation(rotation);
    authoritativeRotationRef.current[`${id}:${tid}`] = normalized;
    setDoc(docIn('battlemap_live_positions', `${id}_${tid}`), {
      mapId: id,
      tokenId: tid,
      rotation: normalized,
      clientId: liveClientIdRef.current,
      rotationUpdatedAt: Date.now(),
    }, { merge: true }).catch(e => console.error('Erro ao transmitir rotação:', e));
  };

  // Espelhamento do token. Vai pelo mesmo canal da rotação para chegar na mesma
  // velocidade, e também pelo documento do mapa para sobreviver a um recarregamento.
  const writeLiveFlip = (mapId, tokenId, flipped) => {
    const id = String(mapId);
    const tid = String(tokenId);
    authoritativeFlipRef.current[`${id}:${tid}`] = Boolean(flipped);
    setDoc(docIn('battlemap_live_positions', `${id}_${tid}`), {
      mapId: id,
      tokenId: tid,
      flipped: Boolean(flipped),
      clientId: liveClientIdRef.current,
      flipUpdatedAt: Date.now(),
    }, { merge: true }).catch(e => console.error('Erro ao transmitir espelhamento:', e));
  };

  /**
   * Girar o token num passo fixo, no clique.
   *
   * O punho de rotação só respondia a ARRASTAR, e de propósito: clicar nele
   * não mexia no ângulo. Para quem usa, isso é um botão quebrado — aperta e
   * não acontece nada. Agora o clique vira um passo de 45°, oito cliques dão
   * a volta completa, e o arrasto continua existindo para mirar fino.
   *
   * Sem pedir controle da mesa antes, igual ao espelhar: um passo é uma
   * escrita só, e esperar a concessão de um comando que leva um instante era
   * metade do motivo de o botão parecer morto.
   */
  const girarToken = (token, passo) => {
    if (!currentMap || !token || !canControlMapToken(token)) return;
    const mapId = String(currentMap.id);
    const tid = String(token.id);
    const atual = Number(token.rotation) || 0;
    const alvo = normalizeTokenRotation(atual + passo);
    authoritativeRotationRef.current[`${mapId}:${tid}`] = alvo;
    updateToken(token.id, { rotation: alvo });
    writeLiveRotation(mapId, tid, alvo);
  };

  const toggleTokenFlip = token => {
    if (!currentMap || !token) return;
    const tokenId = String(token.id);
    const next = !token.flipped;
    clearTimeout(flipTimerRef.current);
    setFlippingId(tokenId);
    flipTimerRef.current = setTimeout(() => setFlippingId(''), 520);
    updateToken(token.id, { flipped: next });
    writeLiveFlip(currentMap.id, tokenId, next);
  };

  const persistTokens = (mapId, tokens) => {
    writeLiveTokens(mapId, tokens, true).catch(() => {});
  };

  const updCurrentMap = (patch) => {
    if (!currentMap) return;
    const updated = { ...currentMap, ...patch };
    if ('tokens' in patch) {
      const changes = tokenChanges(currentMap.tokens || [], updated.tokens);
      mapTokensRef.current = { ...mapTokensRef.current, [String(currentMap.id)]: updated.tokens };
      setMapTokens(prev => ({ ...prev, [String(currentMap.id)]: updated.tokens }));
      persistTokens(currentMap.id, changes);
    }
    const { tokens, ...metaPatch } = patch;
    if (Object.keys(metaPatch).length > 0) {
      setMaps(prev => prev.map(m => m.id === currentMap.id ? { ...m, ...metaPatch } : m));
      persistMap(currentMap.id, { ...currentMap, ...metaPatch });
    }
  };

  const moveMapToPosition = async (mapId,targetIndex) => {
    const ordered=sortBattleMaps(maps);
    const from=ordered.findIndex(m=>String(m.id)===String(mapId));
    if(from<0)return;
    const to=Math.max(0,Math.min(ordered.length-1,Number(targetIndex)||0));
    if(from===to)return;
    const next=[...ordered];const [movedMap]=next.splice(from,1);next.splice(to,0,movedMap);
    const normalized=next.map((map,index)=>({...map,order:index+1}));
    setMaps(normalized);
    try{await Promise.all(normalized.map(map=>setDoc(docIn('battlemaps',String(map.id)),{order:map.order},{merge:true})));}
    catch(error){console.error('Erro ao reordenar mapas:',error);pushToast('Não foi possível salvar a nova ordem dos mapas.','aviso','#E8A020');}
  };

  const splitBattleMapOriginal = (dataUrl, chunkSize = TAMANHO_DO_CHUNK) => {
    const value = String(dataUrl || '');
    const chunks = [];
    for (let offset = 0; offset < value.length; offset += chunkSize) chunks.push(value.slice(offset, offset + chunkSize));
    return chunks;
  };

  // Limpeza dos pedaços de uma arte substituída, em lotes pelo mesmo motivo
  // do envio: eram até 50 idas e voltas em série, uma por pedaço. Apagar não
  // carrega dado, então aqui o teto que vale é o de escritas por lote, não o
  // de tamanho da requisição — manter o mesmo tamanho de lote do envio deixa
  // uma regra só para entender. Falha de lote continua ignorada: esta
  // limpeza nunca pode travar quem chamou, e apagar o que já não existe não
  // dá erro no Firestore.
  const deleteBattleMapChunks = async (uploadId, chunkCount) => {
    if (!uploadId || !chunkCount) return;
    const total = Number(chunkCount || 0);
    for (const lote of lotesDeChunks(total)) {
      const batch = writeBatch(db);
      for (let index = lote.inicio; index < lote.fim; index++) {
        batch.delete(docIn('battlemap_media_chunks', `${uploadId}_${String(index).padStart(4, '0')}`));
      }
      await batch.commit().catch(() => {});
    }
  };

  const makeBattleMapPreview = async original => {
    const presets = [[1800,1800,.90],[1600,1600,.86],[1400,1400,.82],[1200,1200,.78],[1000,1000,.72]];
    let preview = '';
    for (const [w,h,q] of presets) {
      preview = await compressImage(original, w, h, q);
      if (String(preview || '').length < 760000) return preview;
    }
    return preview;
  };

  const addMap = () => {
    const m = { ...newBattleMap(Date.now()), order: maps.length + 1 };
    const { tokens, ...meta } = m;
    setDoc(docIn('battlemaps', String(m.id)), meta);
    setDoc(docIn('battlemap_tokens', String(m.id)), { tokens: tokens || [] });
    setEditingId(String(m.id));
  };
  // Mapa pronto: grava só o caminho da arte, que o site já serve. O
  // documento fica minúsculo e a mesa inteira carrega o mapa na hora.
  const addReadyMap = async pronto => {
    const existente = mapsRef.current.find(m => String(m.id) === String(pronto.id));
    const id = String(pronto.id);
    const meta = {
      nome: pronto.nome, img: pronto.img, atmosfera: pronto.atmosfera,
      order: existente?.order ?? mapsRef.current.length + 1,
    };
    await setDoc(docIn('battlemaps', id), meta, { merge: true });
    // Os tokens de um mapa que já existia continuam onde estavam.
    if (!existente) await setDoc(docIn('battlemap_tokens', id), { tokens: [] });
    setEditingId(id);
    setShowReadyMaps(false);
    pushToast(`${pronto.nome} ${existente ? 'atualizado' : 'adicionado'} aos mapas.`, 'local', '#4ADE80');
  };

  const deleteMap = async (id) => {
    const doomed = mapsRef.current.find(m => String(m.id) === String(id));
    if (doomed?.imgUploadId && doomed?.imgChunkCount) {
      await deleteBattleMapChunks(String(doomed.imgUploadId), Number(doomed.imgChunkCount)).catch(() => {});
    }
    setOriginalMapImages(prev => { const next = { ...prev }; delete next[String(id)]; return next; });
    await deleteDoc(docIn('battlemaps', String(id)));
    await deleteDoc(docIn('battlemap_tokens', String(id))).catch(() => {});
    const rows = await getDocs(query(col('battlemap_tokens'), where('mapId', '==', String(id))));
    await Promise.all(rows.docs.map(row => deleteDoc(row.ref)));

    if (activeId === String(id)) {
      const revision = Date.now() * 1000 + Math.floor(Math.random() * 1000);
      activeMapRevisionRef.current = revision;
      await setDoc(docIn('config', 'battlemap_active'), {
        activeId: '',
        revision,
        updatedAt: Date.now()
      });
    }

    if (editingId === String(id)) setEditingId('');
  };
  
  const activateMap = async (id) => {
    const revision = Date.now() * 1000 + Math.floor(Math.random() * 1000);
    const activeWrite = setDoc(docIn('config', 'battlemap_active'), { activeId: String(id), revision, updatedAt: Date.now() });
    /*
      A ESCRITA QUE NINGUEM LIA, REMOVIDA.

      `config/battlemap_live_tokens` recebia o elenco inteiro do mapa, e
      cada token carrega a propria foto em base64. Procurado em src,
      tests, scripts, docs e nas regras: os unicos acertos eram esta
      escrita e um comentario logo acima dizendo que o documento nao e
      autoridade de elenco. Nenhum leitor, em lugar nenhum.

      Custava caro e podia custar mais: dois tokens com foto pesada ja
      passam de 1 MiB, o Firestore recusa, o Promise.all rejeita, e a
      ativacao do mapa parava no meio com a escrita de `battlemap_active`
      possivelmente ja feita. Quem guarda o elenco de verdade e
      `battlemap_tokens`, um documento por token.

      O documento ja gravado continua no banco. Nada sai do Firebase.
    */
    try { await activeWrite; } catch (error) { console.error('Erro ao ativar mapa:', error); return; }
    pushToast('Mapa liberado para os jogadores!', 'combate', '#E8193C');
  };
  const deactivateMap = async () => {
    try {
      await setDoc(docIn('config', 'battlemap_active'), { activeId: '', revision: Date.now() * 1000 + Math.floor(Math.random() * 1000), updatedAt: Date.now() });
    } catch (error) { console.error('Erro ao ocultar mapa:', error); }
  };

  const handleMapUpload = e => {
    const file = e.target.files[0]; if (!file || !currentMap) return;
    const mapId = String(currentMap.id);
    const oldUploadId = String(currentMapRaw?.imgUploadId || '');
    const oldChunkCount = Number(currentMapRaw?.imgChunkCount || 0);
    const reader = new FileReader();
    reader.onload = async ev => {
      const original = String(ev.target.result || '');
      if (!original) return;
      // Aproximadamente 18 MB de arquivo binário em Data URL. Acima disso, o custo de
      // memória e sincronização no navegador fica alto demais para uma mesa ao vivo.
      if (original.length > 24000000) {
        pushToast('Imagem acima de 18 MB. Use um arquivo menor para preservar 100% da qualidade.', 'aviso', '#EAB308');
        return;
      }
      const uploadId = `bm_${mapId}_${Date.now()}_${Math.random().toString(36).slice(2,7)}`;
      const chunks = splitBattleMapOriginal(original);
      setOriginalMapImages(prev => {
        const next = { ...prev };
        delete next[mapId];
        return next;
      });
      pushToast('Salvando mapa na qualidade original…', 'marca', '#A855F7');
      try {
        const preview = await makeBattleMapPreview(original);
        // Lotes pequenos, um commit por lote: um `setDoc` por pedaço eram até
        // 50 idas e voltas em série, e um `writeBatch` único com os 50 pedaços
        // (~24 MB) estouraria o teto de tamanho de requisição do Firestore. É o
        // mesmo meio-termo que CronicasPage usa para as imagens de crônica. Os
        // metadados só são publicados depois que todos os lotes passam.
        for (const lote of lotesDeChunks(chunks.length)) {
          const batch = writeBatch(db);
          for (let index = lote.inicio; index < lote.fim; index++) {
            batch.set(docIn('battlemap_media_chunks', `${uploadId}_${String(index).padStart(4, '0')}`), {
              mapId, uploadId, index, data: chunks[index], updatedAt: Date.now(),
            });
          }
          await batch.commit();
        }
        const patch = {
          img: preview,
          imgUploadId: uploadId,
          imgChunkCount: chunks.length,
          imgOriginalChars: original.length,
          imgOriginalName: file?.name || '',
          imgOriginalType: file?.type || '',
          imgOriginalQuality: true,
          imgUpdatedAt: Date.now(),
        };
        setMaps(prev => prev.map(m => String(m.id) === mapId ? { ...m, ...patch } : m));
        await setDoc(docIn('battlemaps', mapId), patch, { merge: true });
        if (oldUploadId && oldUploadId !== uploadId && oldChunkCount) {
          await deleteBattleMapChunks(oldUploadId, oldChunkCount);
        }
        pushToast('Mapa salvo sem perda da qualidade original.', 'marca', '#4ADE80');
      } catch (err) {
        console.error('Erro ao preservar imagem original do mapa:', err);
        await deleteBattleMapChunks(uploadId, chunks.length).catch(() => {});
        setOriginalMapImages(prev => { const next = { ...prev }; delete next[mapId]; return next; });
        pushToast('Não foi possível salvar a imagem original. Tente novamente.', 'aviso', '#E8193C');
      }
    };
    reader.readAsDataURL(file); e.target.value = '';
  };

  const handleTokenPhoto = e => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = async ev => {
      const compressed = await compressImagePNG(ev.target.result, 320, 320);
      setFormFoto(compressed);
    };
    reader.readAsDataURL(file); e.target.value = '';
  };

  const saveTokenToLibrary = async () => {
    if (!formNome.trim() || !formFoto) return;
    const id=String(Date.now());
    await setDoc(docIn('battlemap_token_library',id),{nome:formNome.trim(),foto:formFoto,tipo:formTipo,size:70,sheetId:formSheetId||'',controllerSheetId:formControllerSheetId||formSheetId||'',enemyId:formEnemyId||'',createdAt:Date.now()});
    pushToast('Token salvo na biblioteca','pergaminho','#A855F7');
  };
  const addLibraryToken = async (tpl) => {
    if (!currentMap) return;
    const lockKey=String(tpl.sheetId||tpl.enemyId||tpl.id||tpl.nome||'token');
    const locks=addingLibraryTokenRef.current instanceof Set?addingLibraryTokenRef.current:new Set();
    addingLibraryTokenRef.current=locks;
    if(locks.has(lockKey))return;
    locks.add(lockKey);
    const mapId = String(currentMap.id);
    const token=initializeEnemyToken({...newToken(crypto.randomUUID()),nome:tpl.nome||'Token',foto:tpl.foto||'',tipo:tpl.tipo||'jogador',size:tpl.size||70,x:50,y:50,hp:tpl.hp||0,maxHp:tpl.maxHp||tpl.hp||0,status:tpl.status||{},rangeMeters:0,sheetId:tpl.sheetId||'',controllerSheetId:tpl.controllerSheetId||tpl.ownerSheetId||tpl.sheetId||'',enemyId:tpl.enemyId||''},enemyTemplateForToken(tpl));
    const tokens=[...(mapTokensRef.current[mapId] || currentMap.tokens || []),token];
    mapTokensRef.current = {...mapTokensRef.current,[mapId]:tokens};
    setMapTokens(prev=>({...prev,[mapId]:tokens}));
    setSelectedId(token.id); setShowTokenLibrary(false);
    try { await writeLiveTokens(mapId,[token],true); }
    catch { /* The outbox keeps this exact token visible and retryable. */ }
    finally { locks.delete(lockKey); }
  };

  /**
   * Põe vários tokens no mapa de uma vez.
   *
   * Cinco tokens no mesmo ponto viram um só visualmente, e o Mestre perde
   * mais tempo desempilhando do que ganhou escolhendo em lote. Então eles
   * caem numa grade curta em volta do centro, perto o bastante para serem
   * lidos como um grupo e separados o bastante para pegar um e arrastar.
   *
   * Uma gravação só para todos: cada token gravado em separado é uma ida ao
   * servidor, e eles iam aparecendo aos poucos na tela da mesa.
   */
  const addLibraryTokens = async (lista) => {
    if (!currentMap || !lista?.length) return;
    const mapId = String(currentMap.id);
    const porLinha = Math.min(lista.length, 4);
    const novos = lista.map((tpl, i) => {
      const coluna = i % porLinha;
      const linha = Math.floor(i / porLinha);
      const recuo = (porLinha - 1) / 2;
      return initializeEnemyToken({
        ...newToken(crypto.randomUUID()),
        nome: tpl.nome || 'Token', foto: tpl.foto || '', tipo: tpl.tipo || 'jogador',
        size: tpl.size || 70,
        x: Math.min(93, Math.max(7, 50 + (coluna - recuo) * 9)),
        y: Math.min(93, Math.max(7, 50 + linha * 11)),
        hp: tpl.hp || 0, maxHp: tpl.maxHp || tpl.hp || 0,
        sheetId: tpl.sheetId || '', enemyId: tpl.enemyId || '',
        controllerSheetId: tpl.controllerSheetId || tpl.sheetId || '',
        // A folha de caminhada, quando o token vem dos personagens 8 bits.
        sprite: tpl.sprite || '', spriteEspelhado: Boolean(tpl.spriteEspelhado),
      });
    });
    const tokens = [...(mapTokensRef.current[mapId] || currentMap.tokens || []), ...novos];
    mapTokensRef.current = { ...mapTokensRef.current, [mapId]: tokens };
    setMapTokens(prev => ({ ...prev, [mapId]: tokens }));
    setSelectedId(novos[novos.length - 1].id);
    setShowTokenLibrary(false);
    try { await writeLiveTokens(mapId, novos, true); }
    catch { /* A fila de saída guarda estes tokens e tenta de novo. */ }
  };

  const deleteLibraryToken = async id => { if(confirm('Remover este token salvo?')) await deleteDoc(docIn('battlemap_token_library',String(id))); };


  const addToken = () => {
    if (!formNome.trim() || (!formFoto&&!formSheetId&&!formEnemyId) || !currentMap) return;
    const linkedSheet=sheets.find(sheet=>String(sheet.id)===String(formSheetId));
    const linkedEnemy=enemies.find(enemy=>String(enemy.id)===String(formEnemyId));
    const nt = initializeEnemyToken({ ...newToken(crypto.randomUUID()), nome: formNome.trim(), tipo: formTipo, foto: formFoto||linkedSheet?.foto||linkedEnemy?.foto||'', sheetId: formSheetId || '', controllerSheetId:formControllerSheetId||formSheetId||'', enemyId: formEnemyId || '' },enemyTemplateForToken({enemyId:formEnemyId,sheetId:formSheetId}));
    updCurrentMap({ tokens: [...(currentMap.tokens || []), nt] });
    setFormNome(''); setFormFoto(''); setFormSheetId(''); setFormControllerSheetId(''); setFormEnemyId(''); setShowAddForm(false);
  };

  const updateToken = (id, data) => {
    if (!currentMap) return;
    const current = mapTokensRef.current[String(currentMap.id)] || currentMap.tokens || [];
    const previous = current.find(token => String(token.id) === String(id));
    if (!previous) return;
    updCurrentMap({ tokens: current.map(t => String(t.id) === String(id) ? { ...t, ...data } : t) });
  };
  const rotationFromPointer = (e, element) => {
    const rect = element.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const degrees = Math.atan2(e.clientY - cy, e.clientX - cx) * 180 / Math.PI + 90;
    return normalizeTokenRotation(Math.round(degrees / 5) * 5);
  };

  const applyTokenRotation = (tokenId, rotation, broadcast = true) => {
    if (!currentMap) return;
    const mapId = String(currentMap.id);
    const tid = String(tokenId);
    const normalized = normalizeTokenRotation(rotation);
    authoritativeRotationRef.current[`${mapId}:${tid}`] = normalized;
    const prev = mapTokensRef.current;
    const tokens = (prev[mapId] || []).map(t => String(t.id) === tid ? { ...t, rotation: normalized } : t);
    const next = { ...prev, [mapId]: tokens };
    mapTokensRef.current = next;
    setMapTokens(next);
    if (!broadcast) return;
    const key = `${mapId}:${tid}`;
    const now = performance.now();
    const last = rotationLastWriteRef.current[key] || 0;
    clearTimeout(saveTimeout.current['rot_' + key]);
    if (now - last >= 45) {
      rotationLastWriteRef.current[key] = now;
      writeLiveRotation(mapId, tid, normalized);
    } else {
      saveTimeout.current['rot_' + key] = setTimeout(() => {
        rotationLastWriteRef.current[key] = performance.now();
        writeLiveRotation(mapId, tid, normalized);
      }, 45 - (now - last));
    }
  };

  const startTokenRotation = async (e, token) => {
    if (!canControlMapToken(token)) return;
    e.preventDefault();
    e.stopPropagation();
    if(claimRef.current||draggingIdRef.current!=null)return;
    const mapId=currentMap.id;
    const element=e.currentTarget,parent=element.parentElement||element,pointerId=e.pointerId;
    let down=true;const ended=()=>{down=false};window.addEventListener('pointerup',ended,{once:true});window.addEventListener('pointercancel',ended,{once:true});
    claimRef.current=true;
    try{if(!await acquireControl(currentMap.id,token.id))return;if(!down||!mountedMapRef.current||String(mapId)!==mapIdentityRef.current){await releaseControl();return;}}catch(error){pushToast('Não foi possível controlar o token.','aviso','#E8A020');return;}finally{claimRef.current=false;window.removeEventListener('pointerup',ended);window.removeEventListener('pointercancel',ended);}
    rotationPointerRef.current = {
      tokenId: token.id,
      element: parent,
      handle: element,
    };
    setRotatingId(token.id);
    try { element.setPointerCapture(pointerId); } catch (_) {}
    // Não altera o ângulo no clique: a rotação começa apenas quando o ponteiro se move.
  };

  const moveTokenRotation = (e) => {
    const state = rotationPointerRef.current;
    if (state.tokenId == null || !state.element) return;
    e.preventDefault();
    e.stopPropagation();
    applyTokenRotation(state.tokenId, rotationFromPointer(e, state.element));
  };

  const endTokenRotation = (e) => {
    const state = rotationPointerRef.current;
    if (state.tokenId == null || !currentMap) return;
    e?.preventDefault?.();
    e?.stopPropagation?.();
    const mapId = String(currentMap.id);
    const tokenId = state.tokenId;
    clearTimeout(saveTimeout.current['rot_' + `${mapId}:${String(tokenId)}`]);
    const latestTokens = mapTokensRef.current[mapId] || [];
    const token = latestTokens.find(t => String(t.id) === String(tokenId));
    if (token) writeLiveRotation(mapId, tokenId, token.rotation || 0);
    writeLiveTokens(mapId, token ? [{ id: token.id, rotation: token.rotation || 0 }] : [], true).catch(err => console.error('Erro ao persistir direção do token:', err)).finally(()=>releaseControl());
    try { state.handle?.releasePointerCapture?.(e.pointerId); } catch (_) {}
    rotationPointerRef.current = { tokenId: null, element: null };
    setRotatingId(null);
  };

  const deleteToken = id => {
    if (!currentMap || !masterMode) return;
    const mapId = String(currentMap.id);
    const tokens = (mapTokensRef.current[mapId] || currentMap.tokens || []).filter(token => String(token.id) !== String(id));
    mapTokensRef.current = { ...mapTokensRef.current, [mapId]: tokens };
    setMapTokens(prev => ({ ...prev, [mapId]: tokens }));
    writeLiveTokens(mapId, [], true, [String(id)]).catch(error => {
      console.error('Erro ao excluir token:', error);
      pushToast('Não foi possível excluir o token. Tente novamente.', 'aviso', '#E8193C');
    });
    if (String(selectedId) === String(id)) setSelectedId(null);
    setSelectedTokenIds(previous=>previous.filter(tokenId=>String(tokenId)!==String(id)));
  };

  const acquireControl=async(mapId,tokenId,append=false)=>{
    const record=docIn('battlemap_live_positions',String(mapId)+'_'+String(tokenId)+'_lease');
    const key=String(mapId)+':'+String(tokenId);
    const clientId=String(liveClientIdRef.current);
    const version=clientId+'_'+Math.random().toString(36).slice(2);
    let acquired=false,lastError=null;
    for(let attempt=0;attempt<3;attempt++){
      try{
        acquired=await runTransaction(db,async transaction=>{
          const snapshot=await transaction.get(record);
          const row=snapshot.exists()?snapshot.data():null;
          leaseTrackerRef.current.observe(key,row);
          if(leaseTrackerRef.current.owner(key,clientId))return false;
          transaction.set(record,{mapId:String(mapId),tokenId:String(tokenId),channel:'control-lease-v1',clientId,name:masterMode?'Mestre':ownPingName||'Jogador',active:true,version,publishedAt:serverTimestamp()});
          return true;
        });
        break;
      }catch(error){
        lastError=error;
        const code=String(error?.code||'').split('/').pop();
        if(!['aborted','unavailable','deadline-exceeded','resource-exhausted','unknown','internal'].includes(code)||attempt===2)throw error;
        await new Promise(resolve=>setTimeout(resolve,100+attempt*180+Math.random()*120));
      }
    }
    if(acquired){const lease={record,version,clientId,mapId:String(mapId),tokenId:String(tokenId)};localLeaseRef.current=lease;groupLeaseRef.current=append?[...groupLeaseRef.current,lease]:[lease];}
    if(!acquired&&lastError)throw lastError;
    return acquired;
  };
  const releaseControl=async()=>{
    const leases=[...groupLeaseRef.current,...(localLeaseRef.current?[localLeaseRef.current]:[])];
    const unique=[...new Map(leases.map(lease=>[lease.record.path,lease])).values()];
    if(!unique.length)return;
    localLeaseRef.current=null;
    groupLeaseRef.current=[];groupDragIdsRef.current=[];groupDragStartRef.current={};
    await Promise.allSettled(unique.map(lease=>runTransaction(db,async transaction=>{
      const snapshot=await transaction.get(lease.record);
      if(snapshot.data()?.version===lease.version)transaction.set(lease.record,{active:false,publishedAt:serverTimestamp()},{merge:true});
    })));
  };
  useEffect(()=>{
    if(!draggingId&&!rotatingId)return;
    document.documentElement.dataset.tokenDragging='true';
    let inFlight=false;
    const renew=async()=>{
      const leases=groupLeaseRef.current.length?groupLeaseRef.current:(localLeaseRef.current?[localLeaseRef.current]:[]);if(!leases.length||inFlight)return;inFlight=true;
      try{
        const renewed=await Promise.all(leases.map(lease=>runTransaction(db,async transaction=>{
          const snapshot=await transaction.get(lease.record);
          if(snapshot.data()?.version!==lease.version)return false;
          const version=lease.clientId+'_'+Math.random().toString(36).slice(2);
          transaction.set(lease.record,{version,publishedAt:serverTimestamp()},{merge:true});
          return version;
        })));
        if(renewed.every(Boolean)){renewed.forEach((version,index)=>{leases[index].version=version;});if(groupLeaseRef.current.length)groupLeaseRef.current=[...leases];if(localLeaseRef.current)localLeaseRef.current=groupLeaseRef.current.find(row=>row.tokenId===localLeaseRef.current.tokenId)||localLeaseRef.current;}
        else {window.dispatchEvent(new Event('pointercancel'));setDraggingId(null);setRotatingId(null);}
      }catch(error){console.warn('Controle sem confirmação:',error);window.dispatchEvent(new Event('pointercancel'));}
      finally{inFlight=false;}
    };
    const timer=setInterval(renew,3000);
    return()=>{clearInterval(timer);delete document.documentElement.dataset.tokenDragging;};
  },[draggingId,rotatingId]);
  useEffect(()=>{mountedMapRef.current=true;return()=>{mountedMapRef.current=false;claimRef.current=false;leaseTimersRef.current.forEach(clearTimeout);releaseControl();}},[]);
  useEffect(()=>{setTokenControllers({});setSelectedTokenIds([]);setMultiSelectMode(false);leaseTrackerRef.current.clear();},[currentMapId]);
  const onTokenPointerDown = (e, token) => {
    if(!canControlMapToken(token)||claimRef.current||draggingIdRef.current!=null)return;
    e.stopPropagation();e.preventDefault();
    if(multiSelectMode){
      const key=String(token.id);
      if (!selectedTokenIds.includes(key)) {
        setSelectedTokenIds([key]);
        setSelectedId(token.id);
        return;
      }
    } else if(e.shiftKey||e.ctrlKey||e.metaKey){
      const key=String(token.id);
      setSelectedTokenIds(previous=>previous.includes(key)?previous.filter(id=>id!==key):[...previous,key]);
      setSelectedId(token.id);
      return;
    }
    const mapId=currentMap.id;
    const element=e.currentTarget,pointerId=e.pointerId;
    try{element.setPointerCapture(pointerId);}catch(_){}
    setSelectedId(token.id);
    const selectedGroup=selectedTokenIds.includes(String(token.id))&&selectedTokenIds.length>1?selectedTokenIds:[String(token.id)];
    const tokensNow=mapTokensRef.current[String(mapId)]||currentMap.tokens||[];
    const startById=Object.fromEntries(tokensNow.filter(row=>selectedGroup.includes(String(row.id))&&canControlMapToken(row)).map(row=>[String(row.id),{x:Number(row.x)||0,y:Number(row.y)||0}]));
    const draggableGroup=Object.keys(startById);
    if(!draggableGroup.includes(String(token.id)))return;
    // A ficha vinculada já define o controlador. Começa localmente sem aguardar
    // uma transação de reserva; as posições seguem para o Firestore em paralelo.
    groupLeaseRef.current=[];localLeaseRef.current=null;
    groupDragIdsRef.current=draggableGroup;groupDragStartRef.current=startById;
    moved.current=false;
    tokenInteractionRef.current={id:token.id,pointerId};
    setDraggingId(token.id);
  };

 useEffect(() => {
    if (!draggingId || !currentMap) return;
    const mapIdAtDragStart = currentMap.id;
    // TABLETOP REALTIME FAST PATH 2026-09-14
// OWLBEAR-STYLE INTERACTION PIPELINE 2026-09-13
const TOKEN_THROTTLE_MS = 100;
const LIVE_TOKEN_THROTTLE_MS = 33;
const dragIds=groupDragIdsRef.current.length?groupDragIdsRef.current:[String(draggingId)];
const dragIdSet=new Set(dragIds.map(String));
const groupStarts=groupDragStartRef.current;
const liveFast=liveChannelConnected();
const writeInterval=dragIds.length>1?(liveFast?80:280):(liveFast?LIVE_TOKEN_THROTTLE_MS:TOKEN_THROTTLE_MS);

    const throttledTokenWrite = (tokensArr) => {
      const now = Date.now();
      const last = lastTokenWriteRef.current[mapIdAtDragStart] || 0;
      clearTimeout(saveTimeout.current['tok_' + mapIdAtDragStart]);
      const sendPositions=()=>tokensArr.filter(token=>dragIdSet.has(String(token.id))).forEach(token=>writeLivePosition(mapIdAtDragStart,token.id,token.x,token.y));
      if (now - last >= writeInterval) {
        lastTokenWriteRef.current[mapIdAtDragStart] = now;
        sendPositions();
      } else {
        saveTimeout.current['tok_' + mapIdAtDragStart] = setTimeout(() => {
          lastTokenWriteRef.current[mapIdAtDragStart] = Date.now();
          sendPositions();
        }, writeInterval - (now - last));
      }
    };

    let localFrame = 0;
    let latestPoint = null;
    let dragCommitted = false;

    const applyLocalPoint = () => {
      localFrame = 0;
      if (!latestPoint) return;
      const { x, y } = latestPoint;
      latestPoint = null;
      const prev = mapTokensRef.current;
      const currentTokens = prev[String(mapIdAtDragStart)] || [];
      const origin=groupStarts[String(draggingId)]||{x,y};
      const dx=x-origin.x,dy=y-origin.y;
      const updatedTokens = currentTokens.map(t => {
        if(!dragIdSet.has(String(t.id)))return t;
        const start=groupStarts[String(t.id)]||{x:Number(t.x)||0,y:Number(t.y)||0};
        return {...t,x:Math.max(0,Math.min(100,start.x+dx)),y:Math.max(0,Math.min(100,start.y+dy))};
      });
      const next = { ...prev, [String(mapIdAtDragStart)]: updatedTokens };
      mapTokensRef.current = next;
      setMapTokens(next);
      throttledTokenWrite(updatedTokens);
    };

    const move = (e) => {
      if (!mapRef.current) return;
      moved.current = true;
      const rect = mapRef.current.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      let x = ((clientX - rect.left) / rect.width) * 100;
      let y = ((clientY - rect.top) / rect.height) * 100;
      x = Math.min(100, Math.max(0, x));
      y = Math.min(100, Math.max(0, y));
      latestPoint = { x, y };
      if (!localFrame) localFrame = requestAnimationFrame(applyLocalPoint);
    };
    const up = () => {
      if (dragCommitted) return;
      dragCommitted = true;
      if (localFrame) { cancelAnimationFrame(localFrame); localFrame = 0; applyLocalPoint(); }
      clearTimeout(saveTimeout.current['tok_' + mapIdAtDragStart]);
      const latestTokens = mapTokensRef.current[String(mapIdAtDragStart)];
      // Um simples clique serve apenas para selecionar. Persistir o array inteiro sem
      // movimento podia sobrescrever a posição que outro cliente ainda estava movendo.
      if (moved.current && latestTokens) {
        const movedTokens = (latestTokens||[]).filter(t=>dragIdSet.has(String(t.id)));
        const durableWrites = [];
        movedTokens.forEach(token=>{writeLivePosition(mapIdAtDragStart,token.id,token.x,token.y);durableWrites.push(commitCanonicalTokenPosition(mapIdAtDragStart,token));});
        lastTokenWriteRef.current[mapIdAtDragStart] = Date.now();
        durableWrites.push(writeLiveTokens(mapIdAtDragStart, movedTokens.map(token=>({ id:token.id,x:token.x,y:token.y })), true));
        Promise.allSettled(durableWrites).then(results => {
          const rejected = results.filter(result => result.status === 'rejected');
          if (rejected.length) rejected.forEach(result => console.error('Falha em persistência do token:', result.reason));
          releaseControl();
          if (rejected.length === results.length && results.length) {
            pushToast('Não foi possível salvar a posição do token. Verifique a conexão.', 'aviso', '#F59E0B');
          }
        });
      }
      if (!moved.current) releaseControl();
      if (String(tokenInteractionRef.current.id)===String(draggingId)) tokenInteractionRef.current={id:null,pointerId:null};
      setDraggingId(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('blur', up);
    window.addEventListener('touchmove', move, { passive: false });
    window.addEventListener('touchend', up);
    window.addEventListener('touchcancel', up);
    return () => {
      if (localFrame) cancelAnimationFrame(localFrame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      window.removeEventListener('blur', up);
      window.removeEventListener('touchmove', move);
      window.removeEventListener('touchend', up);
      window.removeEventListener('touchcancel', up);
    };
  }, [draggingId, currentMap?.id]);

  const selectedToken = (currentMap?.tokens || []).find(t => t.id === selectedId);

  /* O golpe precisa saber em quem bater, e quem sabe isso é esta tela.
     `lembrarAlvo` guarda em memória de aba — não vai para o banco nem
     atravessa a rede; a sincronização continua sendo a que já existe. */
  useEffect(() => { lembrarAlvo(selectedToken || null); },
    [selectedToken?.id, selectedToken?.x, selectedToken?.y]);

  /* E O MESTRE VÊ A MESMA FICHA, pelo token.
     Ele estava caindo no painel de token da Dinastia E — mão esquerda, mão
     direita, Vigor Cósmico, Envenenado, Queimando — que é vocabulário de
     outro sistema e não existe nesta mesa. Clicar no primo tem de mostrar
     o primo: retrato, vida, pavor, sanidade, talento e competências.
     O painel antigo continua para token sem ficha ligada, que é quando o
     Mestre precisa justamente dele para ligar uma.

     ISTO MORA AQUI, e não lá em cima com o resto do estado da noite,
     porque lê `selectedToken` — ler um const declarado mais abaixo estoura
     no render e dá tela preta. */
  const fichaDoTokenEscolhido = ehNoite && masterMode && selectedToken?.sheetId
    ? sheets.find(f => String(f.id) === String(selectedToken.sheetId)) || null
    : null;

  /*
    A FICHA GRAVA SO O QUE MUDOU.

    Antes este caminho mandava o documento inteiro, montado a partir de
    um retrato do `onSnapshot`. Com 700ms de espera, entre o retrato e a
    gravacao da tempo de outra pessoa mudar outro campo -- e a gravacao
    inteira o apagava.

    O caso concreto estava logo abaixo, no HP: o Mestre mexe no HP de um
    token no mapa, o jogador tinha acabado de corrigir a pericia na
    ficha, e a gravacao do mapa devolvia a pericia velha. Ao vivo, com as
    duas telas abertas, que e exatamente quando acontece.

    Mesma ideia de `tokenPersistence.mjs`, que ja fazia isso para tokens.
    Os patches se acumulam durante a espera para que duas mudancas
    rapidas em campos diferentes nao se atropelem.
  */
  const patchesDaFicha = useRef({});
  const saveSheet = (id, patch) => {
    const chave = 'sheet_' + id;
    patchesDaFicha.current[chave] = juntarPatches(patchesDaFicha.current[chave], patch);
    clearTimeout(saveTimeout.current[chave]);
    saveTimeout.current[chave] = setTimeout(async () => {
      const aMandar = patchesDaFicha.current[chave];
      delete patchesDaFicha.current[chave];
      if (!aMandar || !Object.keys(aMandar).length) return;
      try { await setDoc(docIn('sheets', String(id)), aMandar, { merge: true }); } catch (e) { console.error(e); }
    }, 700);
  };
  const updSheet = (id, data) => {
    const antes = sheets.find(s => String(s.id) === String(id));
    const patch = camposQueMudaram(antes, data);
    setSheets(prev => prev.map(s => s.id === id ? data : s));
    if (Object.keys(patch).length) saveSheet(id, patch);
  };
  const saveCustomAb = async (sheetId, novas) => {
    if(!masterMode)throw new Error('Apenas o Mestre pode editar habilidades.');
    await setDoc(docIn('config', 'customAbilities'), {[String(sheetId)]:novas}, {merge:true});
  };

  const toggleFloatingSheet = (sid) => {
    setFloatingSheets(prev => {
      const exists = prev.find(p => p.sheetId === sid);
      if (exists) return prev.filter(p => p.sheetId !== sid);
      zTopRef.current += 1;
      const idx = prev.length;
      const baseX = 90 + (idx % 4) * 40;
      const baseY = 70 + (idx % 4) * 40;
      return [...prev, { sheetId: sid, x: baseX, y: baseY, z: zTopRef.current }];
    });
  };
  const bringFloatingToFront = (sid) => {
    zTopRef.current += 1;
    const z = zTopRef.current;
    setFloatingSheets(prev => prev.map(p => p.sheetId === sid ? { ...p, z } : p));
  };
  const moveFloatingSheet = (sid, x, y) => {
    setFloatingSheets(prev => prev.map(p => p.sheetId === sid ? { ...p, x, y } : p));
  };
  const closeFloatingSheet = (sid) => {
    setFloatingSheets(prev => prev.filter(p => p.sheetId !== sid));
  };
  /* Mesmo remedio da ficha: so o campo que mudou, com merge. O inimigo e
     tocado por esta tela e pela tela de inimigo ao mesmo tempo, e gravar
     o documento inteiro a partir de um retrato velho apaga o que o outro
     lado acabou de escrever. */
  const patchesDoInimigo = useRef({});
  const saveEnemyFromMap = (id, patch) => {
    const chave = 'enemy_' + id;
    patchesDoInimigo.current[chave] = juntarPatches(patchesDoInimigo.current[chave], patch);
    clearTimeout(saveTimeout.current[chave]);
    saveTimeout.current[chave] = setTimeout(async () => {
      const aMandar = patchesDoInimigo.current[chave];
      delete patchesDoInimigo.current[chave];
      if (!aMandar || !Object.keys(aMandar).length) return;
      try { await setDoc(docIn('enemies', String(id)), aMandar, { merge: true }); }
      catch (e) { console.error('Erro ao salvar inimigo pelo mapa:', e); }
    }, 520);
  };
  const updEnemyFromMap = (id, data) => {
    const antes = enemies.find(e => String(e.id) === String(id));
    const patch = camposQueMudaram(antes, data);
    setEnemies(prev => prev.map(e => String(e.id) === String(id) ? data : e));
    if (Object.keys(patch).length) saveEnemyFromMap(id, patch);
  };
  const enemyMaxHpForToken = enemy => Math.max(1, Number(enemy?.hp_max ?? Math.max(10, Number(enemy?.hp || 10))) + Math.max(0, Number(enemy?.hp_bonus || 0)));
  const enemyTemplateForToken = token => {
    const enemy = token?.enemyId ? enemies.find(e => String(e.id) === String(token.enemyId)) : null;
    if (enemy) return {hp:Number(enemy.hp||0),maxHp:enemyMaxHpForToken(enemy)};
    return token?.sheetId ? sheetVitals[String(token.sheetId)] : null;
  };
  const tokenVitalState = token => {
    if (hasIndividualHp(token)) return enemyTokenVitals(token,enemyTemplateForToken(token));
    const sheet = token?.sheetId ? sheets.find(s => String(s.id) === String(token.sheetId)) : null;
    if (sheet) return { kind:'sheet', entity:sheet, hp:Number(sheet.hp||0), maxHp:getSheetMaxHp(sheet) };
    return { kind:'manual', entity:null, hp:Number(token?.hp||0), maxHp:Number(token?.maxHp||0) };
  };
  // Snapshot legacy enemy health once. Persist only this token's HP fields through
  // the existing outbox; never rewrite the map roster or the shared enemy sheet.
  useEffect(() => {
    if (!masterMode || !currentMap) return;
    const mapId=String(currentMap.id), tokens=mapTokensRef.current[mapId]||currentMap.tokens||[];
    const patches=tokens.flatMap(token=>{
      const next=initializeEnemyToken(token,enemyTemplateForToken(token));
      return next===token?[]:[{id:token.id,hp:next.hp,maxHp:next.maxHp,hpMode:'individual'}];
    });
    if (!patches.length) return;
    const byId=new Map(patches.map(patch=>[String(patch.id),patch]));
    const next=tokens.map(token=>({...token,...byId.get(String(token.id))}));
    mapTokensRef.current={...mapTokensRef.current,[mapId]:next};
    setMapTokens(previous=>({...previous,[mapId]:next}));
    writeLiveTokens(mapId,patches,true).catch(()=>{});
  },[masterMode,currentMapId,mapTokens,enemies,sheetVitals]);
  const lastHpChangeRef = useRef(null);
  const applyTokenLinkedHp = (token, nextHp, recordHistory = true) => {
    const latest=(mapTokensRef.current[String(currentMap?.id)]||[]).find(item=>String(item.id)===String(token.id))||token;
    const vital = tokenVitalState(latest);
    const raw = Math.max(0, Number(nextHp)||0);
    const hp = vital.kind === 'manual' ? raw : Math.min(Math.max(1, vital.maxHp || 1), raw);
    if (recordHistory && hp !== vital.hp) lastHpChangeRef.current = { tokenId:String(token.id), hp:vital.hp };
    if (vital.kind === 'individual') { updateToken(token.id, { hp, maxHp:vital.maxHp, hpMode:'individual' }); return; }
    if (vital.kind === 'sheet') { updSheet(vital.entity.id, { ...vital.entity, hp }); return; }
    updateToken(token.id, { hp });
  };
  const setTokenLinkedHp = (token, nextHp) => applyTokenLinkedHp(token, nextHp, true);
  const adjustTokenHp = (token, delta) => {
    const latest=(mapTokensRef.current[String(currentMap?.id)]||[]).find(item=>String(item.id)===String(token.id))||token;
    applyTokenLinkedHp(latest,tokenVitalState(latest).hp+delta,true);
  };
  const undoTokenHp = token => {
    const last = lastHpChangeRef.current;
    if (!last || String(last.tokenId) !== String(token?.id)) return;
    applyTokenLinkedHp(token, last.hp, false);
    lastHpChangeRef.current = null;
  };

  const toggleFloatingEnemy = eid => {
    setFloatingEnemies(prev => {
      const exists = prev.find(p => p.enemyId === eid);
      if (exists) return prev.filter(p => p.enemyId !== eid);
      zTopRef.current += 1;
      const idx = prev.length + floatingSheets.length;
      return [...prev, { enemyId:eid, x:120 + (idx % 4) * 44, y:85 + (idx % 4) * 38, z:zTopRef.current }];
    });
  };
  const bringEnemyToFront = eid => {
    zTopRef.current += 1;
    const z = zTopRef.current;
    setFloatingEnemies(prev => prev.map(p => p.enemyId === eid ? { ...p, z } : p));
  };
  const moveFloatingEnemy = (eid, x, y) => setFloatingEnemies(prev => prev.map(p => p.enemyId === eid ? { ...p, x, y } : p));
  const closeFloatingEnemy = eid => setFloatingEnemies(prev => prev.filter(p => p.enemyId !== eid));
  const handleSelectSheet = (s) => {
    const sid = String(s.id);
    if (masterMode || access?.role==='visitor'&&String(s.visitorId)===String(access.visitorId) || (playerSheetId && String(playerSheetId) === sid) || !temSenha(s) || unlockedIds[sid]) { toggleFloatingSheet(sid); return; }
    setPwTarget(sid); setPwInput(''); setPwError(false);
  };
  // Assíncrona desde que conferir virou calcular um resumo. A ficha antiga,
  // com o texto puro, continua aceita.
  const tryPassword = async () => {
    const s = sheets.find(x => String(x.id) === pwTarget);
    if (s && await conferirSenha(s, pwInput)) {
      setUnlockedIds(prev => ({ ...prev, [pwTarget]: true }));
      toggleFloatingSheet(pwTarget);
      setPwTarget(null); setPwInput('');
    } else {
      setPwError(true); setPwInput('');
      setTimeout(() => setPwError(false), 600);
    }
  };


  const saveFog = (mapId, patches) => {
    setFogByMap(prev => ({ ...prev, [String(mapId)]: patches }));
    clearTimeout(fogSaveTimerRef.current);
    fogSaveTimerRef.current = setTimeout(() => {
      setDoc(docIn('battlemap_fog', String(mapId)), { patches, updatedAt: Date.now() }).catch(e => console.error('Erro ao salvar névoa:', e));
    }, 70);
  };

  const editFogAtPointer = (e) => {
    if (!masterMode || fogMode === 'off' || !currentMap || !mapRef.current) return;
    e.preventDefault(); e.stopPropagation();
    const rect = mapRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    const id = String(currentMap.id);
    const existing = fogByMap[id] || [];
    if (fogMode === 'add') {
      const last = existing[existing.length - 1];
      if (last && Math.hypot(last.x - x, last.y - y) < fogBrush * .18) return;
      saveFog(id, [...existing, { id: `${Date.now()}_${Math.random()}`, x, y, size: fogBrush }]);
    } else {
      saveFog(id, existing.filter(p => Math.hypot(p.x - x, p.y - y) > Math.max(p.size, fogBrush) * .65));
    }
  };

  /**
   * Põe o vulto no cômodo onde o Mestre clicou.
   *
   * Passa pela MESMA camada que pinta a névoa, e não por um modo novo de
   * clique no mapa: essa camada já resolve captura de ponteiro, zoom e
   * deslocamento, e um segundo caminho de clique daria coordenada diferente
   * da do pincel no mesmo mapa.
   */
  const porVultoNoPonto = (e) => {
    if (!masterMode || !ehNoite || !modoVulto || !currentMap || !mapRef.current) return;
    e.preventDefault(); e.stopPropagation();
    const rect = mapRef.current.getBoundingClientRect();
    publicarVulto(vultoNovo({
      mapa: String(currentMap.id),
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
      duracao: duracaoDoVulto,
      tamanho: tamanhoDoVulto,
      imagem: vultosDisponiveis(aparicoesDaMesa)
        .find(v => v.id === imagemDoVulto)?.imagem || '',
    }));
    // Um vulto por clique: deixar o modo ligado faria o Mestre soltar um
    // vulto sem querer no próximo clique do mapa.
    setModoVulto(false);
  };

  const startFogDraw = (e) => {
    if (modoVulto) { porVultoNoPonto(e); return; }
    if (fogMode === 'off') return; fogDrawingRef.current = true; try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) {} editFogAtPointer(e); };
  const moveFogDraw = (e) => { if (fogDrawingRef.current) editFogAtPointer(e); };
  const endFogDraw = () => { fogDrawingRef.current = false; };

  const quickAddSheet = () => {
    if (sheets.length >= 15) return;
    const s = newSheet(Date.now());
    setDoc(docIn('sheets', String(s.id)), s);
    toggleFloatingSheet(String(s.id));
  };

  const mapUnitScale = baseSize.normalW > 0 ? baseSize.w / baseSize.normalW : 1;
  const tokenScale = zoom * mapUnitScale;
  /* ANDAR PELO TECLADO, EM TELA CHEIA
     Fora da tela cheia as setas são da PÁGINA: rolar a ficha, sair de um
     campo, passar de aba. Roubar isso do navegador o tempo todo quebra o
     resto do site para ganhar um atalho no mapa. Em tela cheia não há
     outra coisa na tela, então a seta só pode querer dizer uma coisa.

     E não é um passo por tecla: o mapa guarda as teclas SEGURADAS e
     pergunta, a cada quadro, para onde elas apontam. É o que faz a
     diagonal existir e a caminhada não sair aos solavancos. */
  const pendingKeyboardMoveRef = useRef(null);
  const teclasSeguradas = useRef(new Set());
  useEffect(() => {
    if (!ehNoite || !currentMap || !mapScreen.expanded) return undefined;

    const noCampo = alvo => alvo instanceof HTMLElement
      && (alvo.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(alvo.tagName));

    let quadro = 0;
    let ultimo = 0;

    const tokenDaVez = tokens => {
      let token = tokens.find(t => String(t.id) === String(selectedId) && !t.hidden && canControlMapToken(t));
      if (!token && !masterMode) token = tokens.find(t => !t.hidden && canControlMapToken(t));
      return token || null;
    };

    const andar = agora => {
      quadro = requestAnimationFrame(andar);
      /* Dezoito passos por segundo, de meio token cada. Com dez passos
         inteiros a caminhada chegava mais longe no mesmo tempo, mas cada
         passo era um salto visível — a mesa lia como travamento, não como
         velocidade. Passo menor e mais frequente anda MAIS rápido e
         parece contínuo. */
      if (agora - ultimo < 55) return;
      const direcao = direcaoDasTeclas(teclasSeguradas.current);
      if (!direcao.dx && !direcao.dy) { setKeyboardWalkingId(null); return; }
      ultimo = agora;

      const mapId = String(currentMap.id);
      const tokens = mapTokensRef.current[mapId] || currentMap.tokens || [];
      const token = tokenDaVez(tokens);
      if (!token) return;
      const rect = mapRef.current?.getBoundingClientRect();
      if (!rect?.width || !rect?.height) return;

      const tokenSize = Math.max(1, Number(token.size || 70) * tokenScale);
      const next = passoNoMapa(token, direcao, {
        mapWidth: rect.width, mapHeight: rect.height, tokenSize, fracao: 0.62,
      });
      setSelectedId(token.id);
      setKeyboardWalkingId(String(token.id));
      /* A direção do sprite vem do passo, como no arrasto: na diagonal
         ganha o eixo horizontal, que é o que a folha de caminhada tem.
         As folhas têm quatro lados, não oito — a diagonal usa o lado
         mais próximo, e é por isso que ela parece natural mesmo sem arte
         própria. */
      updateToken(token.id, { ...next, dir: direcaoDoMovimento(direcao.dx, direcao.dy, token.dir) });
      writeLivePosition(mapId, token.id, next.x, next.y);
      pendingKeyboardMoveRef.current = { mapId, token: { ...token, ...next } };
      if (keyboardMoveTimerRef.current) clearTimeout(keyboardMoveTimerRef.current);
      keyboardMoveTimerRef.current = setTimeout(async () => {
        const pending = pendingKeyboardMoveRef.current;
        if (!pending) return;
        pendingKeyboardMoveRef.current = null;
        try {
          await commitCanonicalTokenPosition(pending.mapId, pending.token);
          await writeLiveTokens(pending.mapId, [pending.token], true);
        } catch (error) {
          console.error('Não foi possível salvar o movimento por teclado:', error);
          pushToast('Não foi possível salvar o movimento. Tente novamente.');
        }
      }, 220);
    };

    const aoApertar = evento => {
      if (!ehTeclaDeAndar(evento.key) || noCampo(evento.target)
        || evento.altKey || evento.ctrlKey || evento.metaKey
        || multiSelectMode || marquee) return;
      evento.preventDefault();
      teclasSeguradas.current.add(evento.key);
    };
    const aoSoltar = evento => {
      teclasSeguradas.current.delete(evento.key);
      if (!teclasSeguradas.current.size) setKeyboardWalkingId(null);
    };
    /* Trocar de janela com a tecla segurada deixaria o boneco andando
       sozinho para sempre. */
    const largarTudo = () => { teclasSeguradas.current.clear(); setKeyboardWalkingId(null); };

    window.addEventListener('keydown', aoApertar);
    window.addEventListener('keyup', aoSoltar);
    window.addEventListener('blur', largarTudo);
    quadro = requestAnimationFrame(andar);
    return () => {
      window.removeEventListener('keydown', aoApertar);
      window.removeEventListener('keyup', aoSoltar);
      window.removeEventListener('blur', largarTudo);
      cancelAnimationFrame(quadro);
      largarTudo();
    };
  }, [ehNoite, currentMap, mapScreen.expanded, selectedId, masterMode, multiSelectMode, marquee, tokenScale]);
  // Keep labels readable at high map zoom while still scaling them down smoothly.
  const labelScale = Math.max(0.78, Math.min(1, 1 / Math.sqrt(Math.max(1, tokenScale))));

  const zoomBtnStyle = { width: 22, height: 22, borderRadius: 6, border: '1px solid rgba(255,255,255,0.15)', background: 'rgba(255,255,255,0.04)', color: '#C8B8A0', cursor: 'pointer', fontSize: 13, lineHeight: 1, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' };

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: '0 8px 8px' }}>

      {/* CABEÇALHO COMPACTO */}
      <div className="battlemap-heading" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 4px', flexShrink: 0, flexWrap: 'wrap' }}>
        <span className="battlemap-heading-sigil" style={{ fontSize: 14 }}>{'\u2694'}</span>
        <h2 className="battlemap-heading-title" style={{ fontFamily: 'Cinzel Decorative,serif', fontSize: 14, color: '#E8D8C0', fontWeight: 700, margin: 0, letterSpacing: '0.04em' }}>Mapa de Batalha</h2>
        {masterMode&&<div className="battlemap-master-mark" aria-label="Acesso do Mestre"><span className="master-sigil" aria-hidden="true">M</span><span>MESTRE<small>Conduzindo a mesa</small></span></div>}
        {currentMap?.nome && <span style={{ fontSize: 11, color: '#5A5070', fontFamily: 'Cinzel,serif' }}>· {currentMap.nome}</span>}
        {ehNoite && masterMode && currentMap && (() => {
          const foes = (currentMap.tokens || []).filter(token => token.tipo === 'inimigo' && !token.hidden);
          const hiddenTokens = (currentMap.tokens || []).filter(token => token.hidden);
          return <div style={{ display:'flex', gap:6, alignItems:'center', flexWrap:'wrap' }}>
            {foes.length > 1 && <label style={{ color:'#C7A878', fontSize:9, fontFamily:'Cinzel,serif' }}>INIMIGO ATIVO
              <select aria-label="Selecionar inimigo para controlar" value={foes.some(t=>String(t.id)===String(selectedId))?String(selectedId):''}
                onChange={event=>setSelectedId(event.target.value)} style={{marginLeft:5, maxWidth:150, background:'#14111a', color:'#E8D8C0', border:'1px solid #6c4528', borderRadius:6, padding:'4px 6px'}}>
                <option value="">Selecione</option>{foes.map((foe,index)=><option key={foe.id} value={foe.id}>Inimigo {index+1}</option>)}
              </select>
            </label>}
            {hiddenTokens.length > 0 && <div style={{display:'flex',gap:4,alignItems:'center'}}>
              {hiddenTokens.map((token,index)=><button key={token.id} type="button" onClick={()=>{setSelectedId(token.id); alternarEsconderToken(token);}}
                title="Revelar token escondido" style={{background:'#1a1420',color:'#d7b47b',border:'1px solid #634727',borderRadius:6,padding:'4px 7px',fontSize:9,cursor:'pointer'}}>
                {`Token ${index+1}`}
              </button>)}
            </div>}
          </div>;
        })()}
        {currentMap&&<div role="group" aria-label="Seleção múltipla de tokens" style={{display:'inline-flex',alignItems:'center',gap:5,marginLeft:'auto'}}>
          <button type="button" aria-pressed={multiSelectMode} title="Ative e arraste sobre uma área vazia do mapa para selecionar os tokens; depois arraste um token selecionado para mover o grupo" onClick={()=>{setMarquee(null);marqueeStartRef.current=null;setMultiSelectMode(value=>!value);}} style={{padding:'5px 9px',borderRadius:7,border:`1px solid ${multiSelectMode?'rgba(168,85,247,.65)':'rgba(255,255,255,.12)'}`,background:multiSelectMode?'rgba(168,85,247,.18)':'rgba(4,6,15,.55)',color:multiSelectMode?'#D8B7F3':'#9A8AA8',cursor:'pointer',fontFamily:'Cinzel,serif',fontSize:9}}>{multiSelectMode?'▰ Arraste no mapa':'▧ Selecionar vários'}{selectedTokenIds.length?` · ${selectedTokenIds.length}`:''}</button>
          {selectedTokenIds.length>0&&<button type="button" aria-label="Limpar seleção de tokens" title="Limpar seleção" onClick={()=>{setSelectedTokenIds([]);setSelectedId(null);}} style={{padding:'5px 7px',borderRadius:7,border:'1px solid rgba(255,255,255,.1)',background:'rgba(4,6,15,.55)',color:'#80748c',cursor:'pointer',fontSize:10}}><Icone nome="fechar" tamanho={15} /></button>}
        </div>}
        {masterMode && currentMap?.img && !mapScreen.expanded && <button type="button" className="battlemap-screen-button in-heading" aria-pressed={false} onClick={mapScreen.toggle}>Preencher tela completa</button>}
      </div>

      {pwTarget && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 9980, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter:'none' }} onClick={() => setPwTarget(null)}>
          <div onClick={e => e.stopPropagation()} style={{ background: 'rgba(10,12,28,0.98)', border: '1px solid rgba(168,85,247,0.4)', borderRadius: 16, padding: 28, width: 300, textAlign: 'center', boxShadow: '0 10px 40px rgba(0,0,0,0.8)' }}>
            <div style={{ fontSize: 32, marginBottom: 12 }}>🔒</div>
            <div style={{ fontFamily: 'Cinzel Decorative,serif', fontSize: 16, color: '#C8A8E8', marginBottom: 6 }}>Ficha Protegida</div>
            <div style={{ fontSize: 12, color: '#5A5070', fontFamily: 'Cinzel,serif', marginBottom: 18 }}>Digite a senha para acessar esta ficha.</div>
            <input type="password" value={pwInput} onChange={e => setPwInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && tryPassword()} placeholder="Senha..." autoFocus style={{ width: '100%', textAlign: 'center', marginBottom: 12, fontSize: 16, border: `1px solid ${pwError ? 'rgba(232,25,60,0.7)' : 'rgba(168,85,247,0.4)'}`, transition: 'border-color 0.3s' }} />
            {pwError && <div style={{ fontSize: 12, color: '#E8193C', fontFamily: 'Cinzel,serif', marginBottom: 10 }}>Senha incorreta.</div>}
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => setPwTarget(null)} style={{ flex: 1, padding: '9px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.1)', background: 'transparent', color: '#5A5070', cursor: 'pointer', fontFamily: 'Cinzel,serif', fontSize: 12 }}>Cancelar</button>
              <button onClick={tryPassword} style={{ flex: 1, padding: '9px', borderRadius: 8, border: '1px solid rgba(168,85,247,0.5)', background: 'rgba(168,85,247,0.12)', color: '#C8A8E8', cursor: 'pointer', fontFamily: 'Cinzel,serif', fontSize: 12, fontWeight: 600 }}>Entrar</button>
            </div>
          </div>
        </div>
      )}

      {!loaded && <div style={{ textAlign: 'center', color: '#5A5070', fontFamily: 'Cinzel,serif', fontSize: 13, padding: 40 }}>Carregando o campo de batalha...</div>}

      {loaded && (
        /* `data-perto` marca o mapa aproximado. Com zoom, a arte é
           rasterizada num tamanho muito maior que a tela, e as camadas de
           atmosfera vão junto — inclusive a do vento, que guarda uma
           SEGUNDA cópia da mesma arte. Era isso que travava a mesa de quem
           tem vídeo integrado na hora de aproximar. Perto, quem está
           olhando quer o detalhe do mapa, não a poeira por cima dele.
           Ver atmosfera.css. */
        <div className="battlemap-viewport" data-perto={zoom > 1.25 ? 'sim' : undefined} style={{ position: 'relative', flex: 1, minHeight: 0, borderRadius: 12, overflow: 'hidden', border: '1px solid rgba(232,25,60,0.25)', boxShadow: '0 4px 24px rgba(0,0,0,0.6)', background: '#04060F' }}>
          {currentMap?.img&&(!masterMode||mapScreen.expanded)&&<button type="button" className="battlemap-screen-button" aria-pressed={mapScreen.expanded} onClick={mapScreen.toggle}>{mapScreen.expanded?'Sair da tela cheia':'Preencher tela completa'}</button>}
          {mapScreen.notice&&<div className="battlemap-screen-notice" role="status">{mapScreen.notice}</div>}

          {/* BARRA FLUTUANTE DO MESTRE — não empurra o mapa */}
          {masterMode && (
            <div className="battle-master-toolbar" style={{ position: 'absolute', top: 10, left: 10, right: 10, zIndex: 40, display: 'flex', flexDirection: 'column', gap: 6, pointerEvents: 'none' }}>
              <button type="button" className="battle-master-toolbar-handle" title="Ferramentas do Mestre"><span>✦</span><b>Ferramentas</b></button>
              <div className="battle-master-map-tabs" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', pointerEvents: 'auto' }}>
                {maps.map(m => {
                  const isEditing = String(m.id) === String(editingId || activeId);
                  const isActive = String(m.id) === String(activeId);
                  return (
                    <button key={m.id} onClick={() => setEditingId(String(m.id))} style={{
                      display: 'flex', alignItems: 'center', gap: 6, padding: '5px 10px', borderRadius: 8,
                      border: `1px solid ${isEditing ? 'rgba(232,25,60,0.5)' : 'rgba(255,255,255,0.1)'}`,
                      background: isEditing ? 'rgba(232,25,60,0.15)' : 'rgba(4,6,15,0.7)',
                      color: isEditing ? '#E8193C' : '#C8B8A0', cursor: 'pointer', fontFamily: 'Cinzel,serif', fontSize: 10,
                      backdropFilter:'none',
                    }}>
                      {isActive && <span title="Visível para jogadores" style={{ width: 6, height: 6, borderRadius: '50%', background: '#4ADE80', boxShadow: '0 0 5px #4ADE80', flexShrink: 0 }} />}
                      {m.nome || 'Mapa'}
                    </button>
                  );
                })}
                <button onClick={addMap} style={{ padding: '5px 10px', borderRadius: 8, border: '1px dashed rgba(255,255,255,0.2)', background: 'rgba(4,6,15,0.7)', color: '#8A7A9A', cursor: 'pointer', fontFamily: 'Cinzel,serif', fontSize: 10, backdropFilter:'none' }}>＋ Novo cenário</button>
              </div>

              {currentMap && (
                <div className="battle-master-controls" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', pointerEvents: 'auto' }}>
                  {showMapNameEdit ? (
                    <input value={currentMap.nome} onChange={e => updCurrentMap({ nome: e.target.value })} onBlur={() => setShowMapNameEdit(false)} onKeyDown={e => e.key === 'Enter' && setShowMapNameEdit(false)} autoFocus style={{ fontSize: 11, fontFamily: 'Cinzel,serif', width: 140 }} />
                  ) : (
                    <><button onClick={() => setShowMapNameEdit(true)} style={{ ...zoomBtnStyle, width: 'auto', padding: '5px 9px', background: 'rgba(4,6,15,0.7)', backdropFilter:'none' }}>✎ Nome</button><label title="Escolha a posição deste mapa" className="battlemap-order-control">Ordem <select value={Math.max(1,sortBattleMaps(maps).findIndex(m=>String(m.id)===String(currentMap.id))+1)} onChange={e=>moveMapToPosition(currentMap.id,Number(e.target.value)-1)}>{maps.map((_,i)=><option key={i} value={i+1}>{i+1}º</option>)}</select></label></>
                  )}
                  <button onClick={() => fileRef.current?.click()} style={{ padding: '5px 9px', borderRadius: 7, border: '1px solid rgba(232,25,60,0.3)', background: 'rgba(232,25,60,0.12)', color: '#E8193C', cursor: 'pointer', fontFamily: 'Cinzel,serif', fontSize: 10, backdropFilter:'none' }}>◫ {currentMap.img ? 'Cenário' : 'Adicionar cenário'}</button>
                  <input ref={fileRef} type="file" accept="image/*" onChange={handleMapUpload} style={{ display: 'none' }} />
                  {prontos.length > 0 && (
                    <button
                      onClick={() => setShowReadyMaps(v => !v)}
                      title="Mapas que já vêm com a campanha"
                      style={{ padding:'5px 9px',borderRadius:7,border:'1px solid rgba(232,200,107,.4)',background:showReadyMaps?'rgba(232,200,107,.22)':'rgba(4,6,15,.7)',color:'#E8C86B',cursor:'pointer',fontFamily:'Cinzel,serif',fontSize:9,letterSpacing:'.08em' }}
                    >🗺 Mapas da campanha</button>
                  )}
                  <label className="battlemap-atm-select" title="Luz, clima e movimento por cima da arte deste mapa">
                    <span aria-hidden="true">☀</span>
                    <select value={currentMap.atmosfera || ''} onChange={e => updCurrentMap({ atmosfera: e.target.value })}>
                      <option value="">Sem atmosfera</option>
                      {listaDeAtmosferas().map(item => <option key={item.id} value={item.id} title={item.descricao}>{item.nome}</option>)}
                    </select>
                  </label>
                  <button onClick={() => setShowAddForm(o => !o)} style={{ padding: '5px 9px', borderRadius: 7, border: '1px solid rgba(74,222,128,0.35)', background: 'rgba(74,222,128,0.12)', color: '#4ADE80', cursor: 'pointer', fontFamily: 'Cinzel,serif', fontSize: 10, backdropFilter:'none' }}>✦ Token</button>
                  <button onClick={() => setShowTokenLibrary(v=>!v)} style={{ padding:'5px 9px',borderRadius:7,border:'1px solid rgba(168,85,247,.38)',background:showTokenLibrary?'rgba(168,85,247,.2)':'rgba(4,6,15,.7)',color:'#C8A8E8',cursor:'pointer',fontFamily:'Cinzel,serif',fontSize:10 }}>◇ Biblioteca</button>
                  <button onClick={() => {setPingMode(false);setRulerMode(v=>!v);setFogMode('off');setRuler(null);}} style={{ padding:'5px 9px',borderRadius:7,border:`1px solid ${rulerMode?'rgba(30,200,255,.65)':'rgba(30,200,255,.25)'}`,background:rulerMode?'rgba(30,200,255,.18)':'rgba(4,6,15,.7)',color:'#58D9FF',cursor:'pointer',fontFamily:'Cinzel,serif',fontSize:10 }}>⌁ Medir</button>
                  <label style={{display:'flex',alignItems:'center',gap:4,padding:'3px 6px',borderRadius:7,background:'rgba(4,6,15,.7)',fontSize:9,color:'#8A7A9A',fontFamily:'Cinzel,serif'}}>1m=<input type='number' min='10' max='300' value={pixelsPerMeter} onChange={e=>setPixelsPerMeter(Math.max(10,Number(e.target.value)||70))} style={{width:45,fontSize:10,padding:'2px 4px'}}/>px</label>
                  <button onClick={() => setFogMode(m => m === 'add' ? 'off' : 'add')} style={{ padding: '5px 9px', borderRadius: 7, border: `1px solid ${fogMode==='add'?'rgba(180,108,232,.7)':'rgba(180,108,232,.3)'}`, background: fogMode==='add'?'rgba(180,108,232,.22)':'rgba(4,6,15,.7)', color:'#D7B6F2', cursor:'pointer', fontFamily:'Cinzel,serif', fontSize:10, backdropFilter:'none' }}>{ehNoite ? '✦ Revelar' : '◌ Névoa'}</button>
                  
                  
                  
                  <button onClick={() => setFogMode(m => m === 'erase' ? 'off' : 'erase')} style={{ padding: '5px 9px', borderRadius: 7, border: `1px solid ${fogMode==='erase'?'rgba(74,222,128,.65)':'rgba(74,222,128,.25)'}`, background: fogMode==='erase'?'rgba(74,222,128,.18)':'rgba(4,6,15,.7)', color:'#8CF0AC', cursor:'pointer', fontFamily:'Cinzel,serif', fontSize:10, backdropFilter:'none' }}>{ehNoite ? '◌ Esconder' : '✧ Revelar'}</button>
                  <label style={{display:'flex',alignItems:'center',gap:4,padding:'3px 6px',borderRadius:7,background:'rgba(4,6,15,.7)',fontSize:9,color:'#8A7A9A',fontFamily:'Cinzel,serif'}}>Pincel <input type="range" min="5" max="30" value={fogBrush} onChange={e=>setFogBrush(Number(e.target.value))} style={{width:70}}/></label>
                  {/* OS CONTROLES DA NOITE.
                      Ficam na mesma barra do pincel porque é tudo da mesma
                      mão: o Mestre revela um pedaço, vira a hora e põe o
                      vulto sem sair do mapa. */}
                  {ehNoite && (
                    <>
                      <label style={{display:'flex',alignItems:'center',gap:4,padding:'3px 7px',borderRadius:7,background:'rgba(4,6,15,.7)',fontSize:9,color:'#C0A86E',fontFamily:'Cinzel,serif'}}>
                        Hora
                        <select
                          value={horaDaNoite}
                          onChange={e => {
                            setFaseDaNoite(e.target.value);
                            // Virar na mão reinicia a contagem a partir dali.
                            if (noiteComecouEm) setNoiteComecouEm(0);
                          }}
                          style={{background:'#15110E',color:'#D7CDBA',border:'1px solid #3A2E22',borderRadius:4,fontSize:9,padding:'2px 4px'}}
                        >
                          {FASES.map(f => <option key={f.id} value={f.id}>{f.nome} · {f.horas}</option>)}
                        </select>
                        {/* O relógio é OPCIONAL e o Mestre manda nele. */}
                        <button
                          type="button"
                          onClick={() => setNoiteComecouEm(v => (v ? 0 : Date.now()))}
                          title={noiteComecouEm
                            ? 'A noite está andando sozinha. Clique para parar.'
                            : `A noite anda sozinha, ${MINUTOS_POR_FASE} min por hora`}
                          style={{padding:'2px 7px',borderRadius:4,cursor:'pointer',fontSize:9,
                            fontFamily:'Cinzel,serif',
                            border:`1px solid ${noiteComecouEm?'rgba(192,168,110,.7)':'rgba(192,168,110,.28)'}`,
                            background:noiteComecouEm?'rgba(192,168,110,.16)':'transparent',
                            color:noiteComecouEm?'#E3C782':'#8A7C68'}}
                        >
                          {noiteComecouEm
                            ? (minutosAteVirar(noiteComecouEm, agoraDaNoite, MINUTOS_POR_FASE) === null
                              ? '⏱ amanhecendo'
                              : `⏱ vira em ${minutosAteVirar(noiteComecouEm, agoraDaNoite, MINUTOS_POR_FASE)} min`)
                            : '⏱ correr'}
                        </button>
                      </label>
                      <label style={{display:'flex',alignItems:'center',gap:4,padding:'3px 7px',borderRadius:7,background:'rgba(4,6,15,.7)',fontSize:9,color:'#C4414F',fontFamily:'Cinzel,serif'}}>
                        Vulto
                        <select value={duracaoDoVulto} onChange={e => setDuracaoDoVulto(e.target.value)}
                          style={{background:'#15110E',color:'#D7CDBA',border:'1px solid #3A2E22',borderRadius:4,fontSize:9,padding:'2px 4px'}}>
                          {DURACOES_DO_VULTO.map(d => <option key={d.id} value={d.id}>{d.nome}</option>)}
                        </select>
                        <select value={tamanhoDoVulto} onChange={e => setTamanhoDoVulto(e.target.value)}
                          style={{background:'#15110E',color:'#D7CDBA',border:'1px solid #3A2E22',borderRadius:4,fontSize:9,padding:'2px 4px'}}>
                          {TAMANHOS_DO_VULTO.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}
                        </select>
                        <select value={imagemDoVulto} onChange={e => setImagemDoVulto(e.target.value)}
                          title="Qual silhueta aparece. As opções são as aparições que você já preparou."
                          style={{background:'#15110E',color:'#D7CDBA',border:'1px solid #3A2E22',borderRadius:4,fontSize:9,padding:'2px 4px',maxWidth:120}}>
                          {vultosDisponiveis(aparicoesDaMesa).map(v => (
                            <option key={v.id} value={v.id}>{v.nome}</option>
                          ))}
                        </select>
                      </label>
                      <button
                        onClick={() => { setModoVulto(v => !v); setFogMode('off'); }}
                        title="Clique no mapa para pôr o vulto no cômodo"
                        style={{padding:'5px 9px',borderRadius:7,cursor:'pointer',fontFamily:'Cinzel,serif',fontSize:10,
                          border:`1px solid ${modoVulto?'rgba(196,65,79,.75)':'rgba(196,65,79,.3)'}`,
                          background:modoVulto?'rgba(142,31,43,.3)':'rgba(4,6,15,.7)',color:'#E0707C'}}
                      >☾ {modoVulto ? 'clique no cômodo' : 'Pôr vulto'}</button>
                      {/* ESPIAR POR BAIXO. Segurando, a névoa clareia só
                          para o Mestre; solto, ele volta a ver o mesmo que
                          a mesa — que é a única referência honesta para
                          julgar se a névoa está tapando. */}
                      <button
                        onPointerDown={() => setEspiandoNevoa(true)}
                        onPointerUp={() => setEspiandoNevoa(false)}
                        onPointerLeave={() => setEspiandoNevoa(false)}
                        onBlur={() => setEspiandoNevoa(false)}
                        title="Segure para ver o mapa por baixo da névoa. A mesa continua sem ver."
                        style={{padding:'5px 9px',borderRadius:7,cursor:'pointer',fontFamily:'Cinzel,serif',fontSize:10,
                          border:`1px solid ${espiandoNevoa?'rgba(227,199,130,.75)':'rgba(176,138,66,.3)'}`,
                          background:espiandoNevoa?'rgba(176,138,66,.25)':'rgba(4,6,15,.7)',color:'#C9B48C'}}
                      >◉ {espiandoNevoa ? 'espiando' : 'Espiar'}</button>
                    </>
                  )}
                  <button onClick={() => { if (confirm('Remover toda a névoa deste mapa?')) saveFog(String(currentMap.id), []); }} style={{ padding:'5px 8px',borderRadius:7,border:'1px solid rgba(232,160,32,.28)',background:'rgba(4,6,15,.7)',color:'#E8A020',cursor:'pointer',fontFamily:'Cinzel,serif',fontSize:10 }}>☀ Limpar névoa</button>
                  {String(activeId) === String(currentMap.id)
                    ? <button onClick={deactivateMap} style={{ padding: '5px 9px', borderRadius: 7, border: '1px solid rgba(232,160,32,0.35)', background: 'rgba(232,160,32,0.12)', color: '#E8A020', cursor: 'pointer', fontFamily: 'Cinzel,serif', fontSize: 10, backdropFilter:'none' }}>🙈 Ocultar</button>
                    : <button onClick={() => activateMap(currentMap.id)} style={{ padding: '5px 9px', borderRadius: 7, border: '1px solid rgba(74,222,128,0.4)', background: 'rgba(74,222,128,0.15)', color: '#4ADE80', cursor: 'pointer', fontFamily: 'Cinzel,serif', fontSize: 10, fontWeight: 700, backdropFilter:'none' }}>👁 Revelar</button>
                  }
                  <button onClick={() => deleteMap(currentMap.id)} style={{ padding: '5px 8px', borderRadius: 7, border: '1px solid rgba(232,25,60,0.25)', background: 'rgba(4,6,15,0.7)', color: '#7A4040', cursor: 'pointer', fontFamily: 'Cinzel,serif', fontSize: 10, backdropFilter:'none' }}>🗑</button>
                </div>
              )}
            </div>
          )}

          {currentMap && (()=>{const sync=tokenOutbox.status(currentMap.id);if(!sync.count)return null;const code=String(sync.error?.code||'').split('/').pop();const message=code==='permission-denied'?'O Firebase recusou a gravação deste token.':sync.failed?'Conexão instável; o token permanece no mapa e será reenviado.':'Sincronizando tokens…';return <div role="status" style={{position:'absolute',bottom:12,left:12,zIndex:45,padding:'8px 12px',borderRadius:8,background:'#10121b',color:sync.failed?'#E8A020':'#C8A8E8',fontSize:12}}>{message}{sync.failed&&<button onClick={()=>tokenOutbox.retry(currentMap.id).catch(()=>{})} style={{marginLeft:10,padding:'6px 10px',cursor:'pointer'}}>Tentar novamente</button>}</div>;})()}
          {/* A gaveta de tokens virou componente próprio: era um bloco de
              oito linhas de estilo em linha, com uma grade de retratos de
              ficha no alto que criava "tokens" de foto de perfil — rosto
              recortado em círculo, irreconhecível no mapa. Saiu. O que ficou
              é a lista dos tokens salvos, que é o que de fato se usa, agora
              com busca e escolha de vários de uma vez. */}
          {showTokenLibrary && masterMode && currentMap && (
            <BibliotecaDeTokens
              tokens={tokenLibrary}
              fichas={sheets}
              comSprites={ehNoite}
              aoColocar={addLibraryTokens}
              aoExcluir={deleteLibraryToken}
              aoFechar={() => setShowTokenLibrary(false)}
              aoCriarNovo={() => { setShowTokenLibrary(false); setShowAddForm(true); }}
            />
          )}

          {/* FORM DE NOVO TOKEN — flutuante */}
          {showReadyMaps && masterMode && (
            <div className="battlemap-prontos" role="dialog" aria-label="Mapas da campanha">
              <header>
                <b>Mapas da campanha</b>
                <button type="button" aria-label="Fechar" onClick={() => setShowReadyMaps(false)}>{'\u00D7'}</button>
              </header>
              <div className="battlemap-prontos-lista">
                {prontos.map(pronto => {
                  const jaExiste = maps.some(m => String(m.id) === String(pronto.id));
                  return (
                    <button type="button" key={pronto.id} onClick={() => addReadyMap(pronto)}>
                      <img src={pronto.img} alt="" loading="lazy" decoding="async" />
                      <span>
                        <b>{pronto.nome}</b>
                        <small>{pronto.descricao}</small>
                        <em>{jaExiste ? 'Já está na mesa — clique para restaurar a arte' : 'Adicionar à mesa'}</em>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {showAddForm && masterMode && currentMap && (
            <div style={{ position: 'absolute', top: 70, left: 10, zIndex: 41, width: 300, border: '1px solid rgba(74,222,128,0.3)', borderRadius: 12, background: 'rgba(8,10,20,0.96)', backdropFilter:'none', padding: 14, boxShadow: '0 10px 30px rgba(0,0,0,0.6)' }}>
              <div style={{ fontSize: 9, letterSpacing: '0.3em', color: '#4ADE80', fontFamily: 'Cinzel,serif', marginBottom: 10, textTransform: 'uppercase' }}>Novo Token</div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <div onClick={() => tokenFileRef.current?.click()} style={{ width: 60, height: 60, borderRadius: 10, border: '1px dashed rgba(255,255,255,0.15)', background: formFoto ? `url(${formFoto}) center/contain no-repeat` : 'rgba(255,255,255,0.03)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}>
                  {!formFoto && <span style={{ fontSize: 20, opacity: 0.3 }}>🖼️</span>}
                </div>
                <input ref={tokenFileRef} type="file" accept="image/*" onChange={handleTokenPhoto} style={{ display: 'none' }} />
                <div style={{ flex: 1 }}>
                  <input value={formNome} onChange={e => setFormNome(e.target.value)} placeholder="Nome do token..." style={{ width: '100%', fontSize: 12, marginBottom: 6 }} />
                  <div style={{ display: 'flex', gap: 6 }}>
                    {Object.entries(TOKEN_TYPES).map(([key, t]) => (
                      <button key={key} onClick={() => setFormTipo(key)} style={{ flex: 1, padding: '5px 0', borderRadius: 6, border: `1px solid ${formTipo === key ? t.color + '77' : 'rgba(255,255,255,0.1)'}`, background: formTipo === key ? `${t.color}18` : 'rgba(255,255,255,0.02)', color: formTipo === key ? t.color : '#867498', cursor: 'pointer', fontFamily: 'Cinzel,serif', fontSize: 10 }}>{t.label}</button>
                    ))}
                  </div>
                </div>
              </div>
              <label className="mapa-campo">Ficha de referência<select value={formEnemyId?`enemy:${formEnemyId}`:(formSheetId?`sheet:${formSheetId}`:'')} onChange={e=>{const raw=e.target.value;const idx=raw.indexOf(':');const kind=idx>0?raw.slice(0,idx):'';const id=idx>0?raw.slice(idx+1):'';const linked=kind==='sheet'?sheets.find(row=>String(row.id)===id):enemies.find(row=>String(row.id)===id);setFormSheetId(kind==='sheet'?id:'');setFormControllerSheetId(kind==='sheet'?id:'');setFormEnemyId(kind==='enemy'?id:'');if(linked){setFormNome(linked.nome||'');setFormFoto(linked.foto||'');if(kind==='sheet')setFormTipo('jogador');}}}><option value=''>Nenhuma — HP manual</option><optgroup label='Personagens'>{sheets.map(s=><option key={`sheet_form_${s.id}`} value={`sheet:${s.id}`}>{s.nome||'Personagem'}</option>)}</optgroup>{masterMode&&<optgroup label='Inimigos'>{enemies.map(enemy=><option key={`enemy_form_${enemy.id}`} value={`enemy:${enemy.id}`}>💀 {enemy.nome||'Inimigo'}</option>)}</optgroup>}</select></label>
              <label className="mapa-campo">Jogador autorizado a mover<select value={formControllerSheetId||formSheetId||''} onChange={e=>setFormControllerSheetId(e.target.value)}><option value=''>Somente o Mestre</option>{sheets.map(s=><option key={`controller_form_${s.id}`} value={s.id}>{s.nome||'Personagem'}</option>)}</select></label>
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <button onClick={saveTokenToLibrary} disabled={!formNome.trim() || !formFoto} style={{padding:'8px 10px',borderRadius:8,border:'1px solid rgba(168,85,247,.4)',background:'rgba(168,85,247,.12)',color:'#C8A8E8',cursor:(formNome.trim()&&formFoto)?'pointer':'not-allowed',fontFamily:'Cinzel,serif',fontSize:11}}>📚 Salvar</button>
                <button onClick={addToken} disabled={!formNome.trim() || (!formFoto&&!formSheetId&&!formEnemyId)} style={{ flex: 1, padding: '8px', borderRadius: 8, border: '1px solid rgba(74,222,128,0.45)', background: (formNome.trim() && (formFoto||formSheetId||formEnemyId)) ? 'rgba(74,222,128,0.15)' : 'rgba(255,255,255,0.02)', color: (formNome.trim() && (formFoto||formSheetId||formEnemyId)) ? '#4ADE80' : '#5A5070', cursor: (formNome.trim() && (formFoto||formSheetId||formEnemyId)) ? 'pointer' : 'not-allowed', fontFamily: 'Cinzel,serif', fontSize: 11 }}>✦ Adicionar</button>
                <button onClick={() => { setShowAddForm(false); setFormNome(''); setFormFoto(''); }} style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.1)', background: 'transparent', color: '#5A5070', cursor: 'pointer', fontFamily: 'Cinzel,serif', fontSize: 11 }}>Cancelar</button>
              </div>
            </div>
          )}

          {/* ESTADOS VAZIOS — centralizados dentro do mapa */}
          {!currentMap && (
            <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 40 }}>
              <div style={{ fontSize: 40, marginBottom: 14, opacity: 0.3 }}>🗺️</div>
              <div style={{ fontFamily: 'Cinzel,serif', fontSize: 14, color: '#867498', marginBottom: 16 }}>
                {masterMode ? 'Crie um novo mapa para começar.' : 'O Mestre ainda não revelou nenhum mapa de batalha.'}
              </div>
              {masterMode && maps.length === 0 && <button onClick={addMap} style={{ padding: '10px 24px', borderRadius: 8, border: '1px solid rgba(232,25,60,0.4)', background: 'rgba(232,25,60,0.1)', color: '#E8193C', cursor: 'pointer', fontFamily: 'Cinzel,serif', fontSize: 13, letterSpacing: '0.08em' }}>+ Criar Primeiro Mapa</button>}
            </div>
          )}

          {currentMap && !currentMap.img && (
            <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 40 }}>
              <div style={{ fontSize: 40, marginBottom: 14, opacity: 0.3 }}>🖼️</div>
              <div style={{ fontFamily: 'Cinzel,serif', fontSize: 14, color: '#867498', marginBottom: 16 }}>{masterMode ? 'Envie a imagem deste mapa.' : 'Este mapa ainda não possui uma imagem.'}</div>
              {masterMode && <button onClick={() => fileRef.current?.click()} style={{ padding: '10px 24px', borderRadius: 8, border: '1px solid rgba(232,25,60,0.4)', background: 'rgba(232,25,60,0.1)', color: '#E8193C', cursor: 'pointer', fontFamily: 'Cinzel,serif', fontSize: 13, letterSpacing: '0.08em' }}>📁 Enviar Imagem</button>}
            </div>
          )}

          {/* MAPA — ocupa 100% da área disponível */}
          {currentMap && currentMap.img && (
            <div
              ref={frameRef}
              title={zoom > 1 ? 'Clique e arraste para mover · use a roda para controlar o zoom' : 'Use a roda do mouse para aproximar'}
          onPointerDown={e => porOuPegarPeca(e)
            || porEstrela(e)
            || startTokenMarquee(e)
            || (pingMode ? sendMapPing(e) : (rulerMode ? startRuler(e) : onMapPanStart(e)))}
              onPointerMove={e => moveTokenMarquee(e) || (rulerMode ? moveRuler(e) : onMapPanMove(e))}
              onPointerUp={e => endTokenMarquee(e) || (rulerMode ? endRuler(e) : endMapPan(e))}
              onPointerCancel={e => endTokenMarquee(e) || (rulerMode ? endRuler(e) : endMapPan(e))}
              onLostPointerCapture={endMapPan}
              style={{
                position: 'absolute', inset: 0,
                display: zoom > 1 ? 'block' : 'flex',
                alignItems: zoom > 1 ? undefined : 'center',
                justifyContent: zoom > 1 ? undefined : 'center',
                overflow: zoom > 1 ? 'auto' : 'hidden',
                overscrollBehavior: 'contain',
                scrollbarGutter: zoom > 1 ? 'stable' : undefined,
                cursor: zoom > 1 ? (isPanning ? 'grabbing' : 'grab') : 'zoom-in',
                touchAction: 'none',
              }}
            >
              <div
                ref={mapRef}
                style={{
                  position: 'relative',
                  flexShrink: 0,
                  width: baseSize.w ? baseSize.w * zoom : '100%',
                  height: baseSize.h ? baseSize.h * zoom : '100%',
                  userSelect: 'none', touchAction: 'none',
                }}
              >
                <img src={currentMap.img} alt="mapa de batalha" draggable={false} onLoad={handleMapImgLoad} style={{ width: '100%', height: '100%', display: 'block', pointerEvents: 'none', filter: filtroDoMapaAtual || undefined }} loading="lazy" decoding="async" />
                <MapAtmosphere atmosfera={currentMap.atmosfera} img={currentMap.img} />
                {/* A atmosfera da casa só entra quando o mapa aberto É um dos
                    sete: mapa que o Mestre subiu por conta própria não tem
                    camadas declaradas, e inventar luzes para ele daria uma
                    névoa genérica por cima de uma arte que não pediu nada. */}
                {ehNoite && mapaPorId(String(currentMap.id)) && (
                  <AtmosferaDaCasa
                    mapa={String(currentMap.id)} fase={horaDaNoite} pressao={pressaoDaNoite}
                  />
                )}
                {ehNoite && <VultoNoMapa mapa={String(currentMap.id)} />}
                {marquee && <div aria-hidden="true" style={{position:'absolute',left:`${Math.min(marquee.left,marquee.right)}%`,top:`${Math.min(marquee.top,marquee.bottom)}%`,width:`${Math.abs(marquee.right-marquee.left)}%`,height:`${Math.abs(marquee.bottom-marquee.top)}%`,border:'1px solid rgba(113,196,255,.95)',background:'rgba(65,145,255,.18)',boxShadow:'0 0 14px rgba(65,145,255,.28)',pointerEvents:'none',zIndex:90}}/>}
                {ruler && (()=>{const dx=(ruler.end.x-ruler.start.x)/100*(baseSize.w||1)*zoom;const dy=(ruler.end.y-ruler.start.y)/100*(baseSize.h||1)*zoom;const meters=Math.sqrt(dx*dx+dy*dy)/(pixelsPerMeter*tokenScale);return <svg style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none',zIndex:24,overflow:'visible'}}><line x1={`${ruler.start.x}%`} y1={`${ruler.start.y}%`} x2={`${ruler.end.x}%`} y2={`${ruler.end.y}%`} stroke='#58D9FF' strokeWidth={2*zoom} strokeDasharray={`${7*zoom} ${5*zoom}`}/><circle cx={`${ruler.start.x}%`} cy={`${ruler.start.y}%`} r={4*zoom} fill='#58D9FF'/><circle cx={`${ruler.end.x}%`} cy={`${ruler.end.y}%`} r={4*zoom} fill='#58D9FF'/><text x={`${(ruler.start.x+ruler.end.x)/2}%`} y={`${(ruler.start.y+ruler.end.y)/2}%`} fill='#D7F7FF' fontSize={12*zoom} textAnchor='middle' style={{paintOrder:'stroke',stroke:'#02040A',strokeWidth:4*zoom,fontFamily:'Cinzel,serif'}}>{meters.toFixed(1)} m</text></svg>;})()}
                {(currentMap.tokens || []).map(token => {
                  const info = TOKEN_TYPES[token.tipo] || TOKEN_TYPES.jogador;
                  const controller=tokenControllers[String(token.id)]||'';
                  const isSelected = String(selectedId) === String(token.id) || selectedTokenIds.includes(String(token.id));
                  const canDrag = canControlMapToken(token);
                  const dispSize = (token.size || 70) * tokenScale;
                  const linkedEnemyVitals = token.enemyId ? enemies.find(e => String(e.id) === String(token.enemyId)) : null;
                  const linkedSheetVitals = token.sheetId ? sheetVitals[String(token.sheetId)] : null;
                  const independentVitals = hasIndividualHp(token) ? enemyTokenVitals(token,enemyTemplateForToken(token)) : null;
                  const displayHp = independentVitals ? independentVitals.hp : (linkedSheetVitals ? Number(linkedSheetVitals.hp||0) : Number(token.hp||0));
                  const displayMaxHp = independentVitals ? independentVitals.maxHp : (linkedSheetVitals ? Number(linkedSheetVitals.maxHp||1) : Number(token.maxHp||0));
                  const linkedSheetRecord = token.sheetId ? sheets.find(sheet => String(sheet.id) === String(token.sheetId)) : null;
                  const linkedCompanion = token.summonId
                    ? (linkedSheetRecord?.invocacoes||[]).find(item=>String(item.id)===String(token.summonId))
                    : token.familiarId
                      ? (linkedSheetRecord?.familiares||[]).find(item=>String(item.id)===String(token.familiarId))
                      : null;
                  const displayBonusHp = Math.max(0, Number(linkedEnemyVitals?.hp_bonus ?? linkedCompanion?.hp_bonus ?? (linkedCompanion ? 0 : linkedSheetRecord?.hp_bonus) ?? token.hp_bonus ?? 0));
                  const baseHpCapacity = Math.max(1, displayMaxHp - Math.min(displayMaxHp, displayBonusHp));
                  const greenHp = Math.min(Math.max(0, displayHp), baseHpCapacity);
                  const blueHp = Math.min(displayBonusHp, Math.max(0, displayHp - baseHpCapacity));
                  // Players see exact HP only for the token linked to their own
                  // sheet. Everyone else sees the tactical bar without numbers.
                  const isOwnLinkedToken = !!token.sheetId && !!playerSheetId && String(token.sheetId) === String(playerSheetId);
                  const canSeeTokenHp = masterMode || isOwnLinkedToken;
                  const talismaDesteToken = ehCain
                    ? talismaDoToken(token, { fichas: sheets, pecados: pecadosDaMesa })
                    : null;
                  /* Quadradinhos só na mesa da casa, e só quando cabem:
                     passando do teto a barra volta, porque trinta
                     quadrados num token pequeno viram uma mancha só. */
                  const quadradosDesteToken = ehNoite
                    ? quadradosDeVida({ vida: displayHp, maximo: displayMaxHp, bonus: displayBonusHp })
                    : [];
                  const healthRingColor = ehCain
                    ? (talismaDesteToken?.critico ? '#C8102E' : 'transparent')
                    : (displayMaxHp > 0 ? hpColor(displayHp, displayMaxHp) : 'transparent');

                  /* AS PORTAS DO ARMÁRIO SÓ EXISTEM NO GESTO
                     Elas eram desenhadas em TODO token da mesa de horror
                     e só ganhavam animação quando alguém se escondia — o
                     resto do tempo ficavam paradas, fechadas, por cima do
                     boneco. Era isso que a mesa via: duas portas no lugar
                     do personagem.
                     Agora a fase é calculada aqui e as folhas só entram
                     na tela enquanto fecham ou abrem. De quebra somem dois
                     elementos por token de todo mapa da casa. */
                  /* O SUMIÇO TEM DUAS FONTES, E BASTA UMA
                     O campo do token (que o Mestre também usa para tirar
                     um token da vista) e o REGISTRO do esconderijo, que
                     nasce no clique. Só com o campo, quem apertava
                     "Esconder" sem token ligado à ficha via a tela do
                     armário abrir e continuava plantado no mapa para
                     todo mundo — achava que estava escondida e não
                     estava, que é o pior erro possível neste jogo.
                     Ver oneshot/armarioNoMapa.mjs. */
                  const registroDoArmario = ehNoite
                    ? registroDaFicha(esconderijosDaMesa, token.sheetId)
                    : null;
                  const vistaDoArmario = ehNoite
                    ? vistaDoToken({ token, registro: registroDoArmario, ehMinhaFicha: isOwnLinkedToken })
                    : VISTA.NORMAL;
                  const faseDoArmario = !ehNoite
                    ? ''
                    : vistaDoArmario === VISTA.FECHANDO || vistaDoArmario === VISTA.SUMIDO
                      ? 'oneshot-token-hidden'
                      : (Date.now() - Number(token.unhiddenAt || 0) < 700 ? 'oneshot-token-opening' : '');
                  /* Depois que as portas fecharam, não sobra nem porta:
                     uma peça parada no mapa diria onde a pessoa entrou. */
                  if (vistaDoArmario === VISTA.SUMIDO
                    && segundosFechando(registroDoArmario) > 1.2) return null;
                  return (
                    <div
                      key={token.id}
                      data-combat-entity-id={String(token.sheetId||token.enemyId||token.id||'').replace(/^[pe]_/, '')}
                      data-token-id={String(token.id||'')}
                      data-golpe={tokenAtingido?.id === String(token.id) ? tokenAtingido.como : undefined}
                      className={ehNoite ? faseDoArmario : undefined}
                      data-hide-start={ehNoite ? String(token.hidden ? token.hiddenAt || 0 : token.unhiddenAt || 0) : undefined}
                      aria-label={ehNoite ? (token.tipo === 'inimigo' ? 'Token de inimigo' : 'Token de personagem') : (token.nome||'Token')+(controller?' · controlado por '+controller:'')}
                      onPointerDown={e => pingMode ? sendMapPing(e) : (canDrag && onTokenPointerDown(e, token))}
                      style={{
                        '--hide-delay': token.hidden && token.hiddenAt ? `-${Math.min(700, Math.max(0, Date.now()-Number(token.hiddenAt)))}ms` : '0ms',
                        pointerEvents: ehNoite && token.hidden ? 'none' : 'auto',
                        position: 'absolute', left: `${token.x}%`, top: `${token.y}%`,
                        /* O recuo do golpe entra AQUI, somado ao centramento.
                           Estilo inline ganha de folha, então uma animação de
                           transform na CSS perderia calada; por variável, as
                           duas coisas convivem. */
                        transform: 'translate(-50%, -50%) translate(var(--golpe-x, 0px), var(--golpe-y, 0px))',
                        cursor: controller ? 'wait' : canDrag ? 'grab' : 'not-allowed',
                        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 * tokenScale,
                        zIndex: draggingId === token.id ? 80 : isSelected ? 15 : 5,
                        touchAction: 'none',
                        transition: draggingId === token.id ? 'none' : 'left 28ms linear, top 28ms linear',
                        willChange: draggingId === token.id ? 'left, top' : 'auto',
                      }}
                    >
                     {isSelected && Number(token.rangeMeters||0)>0 && <div style={{position:'absolute',width:(Number(token.rangeMeters)*pixelsPerMeter*2)*tokenScale,height:(Number(token.rangeMeters)*pixelsPerMeter*2)*tokenScale,borderRadius:'50%',border:`${1.5*tokenScale}px dashed ${info.color}99`,background:`${info.color}0C`,pointerEvents:'none',zIndex:-1}}/>}
                     {/* No CAIN a barra de HP não serve: lá o corpo se mede
                         por talismã de execução, e a caixa PERDIDA — a que o
                         ferimento apagou e não volta — é justamente o que uma
                         barra contínua não sabe desenhar. */}
                     {ehCain && talismaDesteToken && (
                       <div
                         className="token-talisma"
                         data-critico={talismaDesteToken.critico ? 'sim' : 'nao'}
                         style={{'--escala':labelScale,'--largura':`${Math.max(46*labelScale,dispSize*labelScale)}px`}}
                         title={`Talismã de execução · ${resumoDoTalisma(talismaDesteToken)}`}
                         aria-label={`Talismã de execução: ${resumoDoTalisma(talismaDesteToken)}`}
                       >
                         {caixasDoTalisma(talismaDesteToken).map((estado, i) => (
                           <i key={i} data-estado={estado} />
                         ))}
                       </div>
                     )}
                     {/* O número só para quem pode: o Admin e o dono da peça.
                         Pecado nunca mostra número — a mesa descobre o estado
                         dele olhando, que é metade da tensão da cena. */}
                     {ehCain && talismaDesteToken && canSeeTokenHp && talismaDesteToken.tipo === 'exorcista' && (
                       <div className="token-talisma-numero" style={{'--escala':labelScale}}>
                         {resumoDoTalisma(talismaDesteToken)}
                       </div>
                     )}
                     {!ehCain && displayMaxHp>0 && <>{quadradosDesteToken.length
                       /* A VIDA EM QUADRADINHOS, NO LUGAR DA BARRA
                          A barra linear dizia uma proporção; o quadradinho
                          diz uma QUANTIDADE. Três quadrados verdes são três
                          pontos de vida — a mesa conta de relance, do outro
                          lado da sala, sem ler nem dividir. Os perdidos
                          ficam riscados em vez de sumirem: o espaço vazio
                          é o que diz o quanto já foi.
                          Acima de 20 pontos a barra volta, porque trinta
                          quadrados num token pequeno viram uma mancha. */
                       ? (<div className="tkv" data-ferido={displayHp > 0 && displayHp / displayMaxHp <= 0.34 ? 'sim' : undefined}
                            style={{'--tkv-e':`${Math.max(4,5*labelScale)}px`,marginBottom:Math.max(0,1*labelScale)}}
                            aria-label={`${displayHp} de ${displayMaxHp} de vida`}>
                           {quadradosDesteToken.map((q,i)=>(
                             <i key={i} data-q={q}
                                style={q==='cheio'?{background:hpColor(displayHp,displayMaxHp)}:undefined}/>
                           ))}
                         </div>)
                       : <>{canSeeTokenHp && (<div style={{fontSize:9*labelScale,color:hpColor(displayHp,displayMaxHp),fontFamily:'Cinzel,serif',fontWeight:800,background:'rgba(3,4,10,.76)',borderRadius:5*labelScale,padding:`${Math.max(1,labelScale)}px ${Math.max(3,6*labelScale)}px`,marginBottom:Math.max(0,1*labelScale),textShadow:'0 1px 4px #000'}}>❤ {displayHp}/{displayMaxHp}</div>)}<div style={{width:Math.max(46*labelScale,dispSize*labelScale),height:Math.max(4,5*labelScale),borderRadius:5*labelScale,overflow:'hidden',background:'rgba(0,0,0,.7)',border:`${Math.max(.5,.7*labelScale)}px solid rgba(255,255,255,.2)`,marginBottom:Math.max(0,1*labelScale)}}>{displayBonusHp>0?<div style={{display:'flex',height:'100%',width:'100%'}}><i style={{display:'block',height:'100%',width:`${Math.max(0,Math.min(100,(greenHp/Math.max(1,displayMaxHp))*100))}%`,background:hpColor(greenHp,baseHpCapacity),transition:'width .25s'}}/><i style={{display:'block',height:'100%',width:`${Math.max(0,Math.min(100,(blueHp/Math.max(1,displayMaxHp))*100))}%`,background:'#38BDF8',boxShadow:'0 0 5px rgba(56,189,248,.7)',transition:'width .25s'}}/></div>:<div style={{height:'100%',width:`${Math.max(0,Math.min(100,(displayHp/Math.max(1,displayMaxHp))*100))}%`,background:hpColor(displayHp,displayMaxHp),transition:'width .25s'}}/>}</div></>}</>}
                     <div
                      className="map-token-body"
                      data-vitals={displayMaxHp > 0 ? (displayHp <= 0 ? 'caido' : displayHp / displayMaxHp <= 0.34 ? 'ferido' : 'ok') : 'ok'}
                      /* Andar pelo teclado é andar: a respiração sai da
                         frente e a peça vira camada própria enquanto se
                         move, igual ao arrasto. Sem isto a caminhada por
                         tecla repintava a cada quadro e parecia travada. */
                      data-still={draggingId === token.id || rotatingId === token.id
                        || keyboardWalkingId === String(token.id) ? 'false' : 'true'}
                      style={{
                      width: dispSize, height: dispSize,
                      position: 'relative', background: 'transparent', overflow: 'visible',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      // Dá profundidade ao rotateY: o token gira como uma peça virando, não como um decalque.
                      perspective: `${Math.max(320, dispSize * 7)}px`,
                      // Cada peça respira no seu próprio tempo; em sincronia pareceria um relógio.
                      '--breath-delay': `${(String(token.id || '').split('').reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 24) / 10}s`,
                     }}>
                      {faseDoArmario && <span className="oneshot-token-doors" aria-hidden="true"><i/><i/></span>}
                      {(controller||claimingToken===String(token.id))&&<span className="token-collaborator">{controller?controller+' movimentando':'Obtendo controle'}</span>}
                        {isSelected && <CosmicSelectionRing color={info.color} radius="56%" dotSize={Math.max(3, Math.min(5, dispSize * .055))} />}
                        {token.sprite
                          /* SPRITE ANTES DA FOTO. Quem tem folha de
                             caminhada anda; quem não tem continua sendo o
                             retrato redondo de sempre, que é o que as
                             outras duas mesas usam. */
                          ? <TokenSprite
                              spriteId={token.sprite}
                              x={Number(token.x) || 0}
                              y={Number(token.y) || 0}
                              andando={draggingId === token.id || keyboardWalkingId === String(token.id)}
                              trocarLados={Boolean(token.spriteEspelhado)}
                              tamanho={dispSize} />
                          : token.foto
                          ? <img src={token.foto} alt="" draggable={false} style={{
                              width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none', userSelect: 'none',
                              transform: `rotate(${Number(token.rotation || 0)}deg) rotateY(${token.flipped ? 180 : 0}deg)`, transformOrigin: '50% 50%',
                              /* HP HEALTH CONTOUR 2026-09-17 */
                              filter: draggingId === token.id
                                ? `drop-shadow(0 0 1px rgba(255,255,255,.98)) drop-shadow(0 0 ${Math.max(7,9*tokenScale)}px ${info.color})`
                                : isSelected
                                  ? `drop-shadow(0 0 1px rgba(255,255,255,.96)) drop-shadow(0 0 ${Math.max(5,7*tokenScale)}px ${info.color})`
                                  : (displayMaxHp > 0 ? `drop-shadow(0 0 1px ${healthRingColor}) drop-shadow(0 0 ${Math.max(3,4*tokenScale)}px ${healthRingColor}99) drop-shadow(0 2px 4px rgba(0,0,0,.68))` : 'drop-shadow(0 2px 4px rgba(0,0,0,.68))'),
                              transition: (draggingId === token.id || rotatingId === token.id)
                                ? 'none'
                                : flippingId === String(token.id)
                                  ? 'filter .14s ease, transform .46s cubic-bezier(.34,.9,.3,1)'
                                  : 'filter .14s ease, transform .12s linear',
                            }} loading="lazy" decoding="async" />
                          : <span style={{ fontSize: dispSize * 0.4, filter: isSelected ? `drop-shadow(0 0 6px ${info.color})` : 'none', transform:`rotate(${Number(token.rotation || 0)}deg) rotateY(${token.flipped?180:0}deg)`, transition:rotatingId===token.id?'none':flippingId===String(token.id)?'transform .46s cubic-bezier(.34,.9,.3,1)':'transform .12s linear' }}>{token.tipo === 'inimigo' ? '💀' : '🧙'}</span>}
                      </div>
                      {!ehNoite && <div style={{ fontSize: 10 * labelScale, fontFamily: 'Cinzel,serif', color: info.color, background: 'rgba(4,6,15,0.75)', borderRadius: Math.max(3, 5 * labelScale), padding: `${Math.max(1, labelScale)}px ${Math.max(3, 7 * labelScale)}px`, whiteSpace: 'nowrap', maxWidth: Math.max(56, 90 * labelScale), overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {token.nome}{token.locked && ' 🔒'}
                      </div>}
                      {/* OS CONTROLES DO TOKEN
                          Eram dois círculos soltos flutuando acima da peça,
                          posicionados por um deslocamento fixo em pixels —
                          um ao lado do outro sem nada que os ligasse, e
                          colidindo com o nome de quem estivesse perto.

                          Agora é uma barra só: girar para a esquerda, mirar
                          (arrastar), girar para a direita, espelhar. Fica
                          acima da peça porque abaixo já moram o nome e os
                          ícones de estado, e ler o nome importa mais. */}
                      {(isSelected || draggingId === token.id || rotatingId === token.id) && canDrag && !multiSelectMode && (
                        <div
                          className="battlemap-token-controles"
                          style={{
                            position:'absolute',left:'50%',
                            top:-Math.max(4,Math.min(9,dispSize*.07)),
                            transform:'translate(-50%,-100%)',
                            '--tamanho':`${Math.max(23,Math.min(30,dispSize*.28))}px`,
                            zIndex:31,
                          }}
                        >
                          <button
                            type="button" title="Girar 45° à esquerda" aria-label="Girar à esquerda"
                            onPointerDown={e=>e.stopPropagation()}
                            onClick={e=>{e.stopPropagation();girarToken(token,-45);}}
                          >↺</button>

                          <div
                            className="battlemap-facing-dial"
                            title="Arraste para mirar o token; clique nas setas para girar de 45 em 45"
                            data-girando={rotatingId===token.id?'sim':'nao'}
                            onPointerDown={e=>startTokenRotation(e,token)}
                            onPointerMove={moveTokenRotation}
                            onPointerUp={endTokenRotation}
                            onPointerCancel={endTokenRotation}
                          >
                            {/* A agulha aponta para onde o token está virado.
                                Sem ela, um token de foto sem "frente" clara
                                não dava retorno nenhum de que girou. */}
                            <i style={{transform:`rotate(${Number(token.rotation||0)}deg)`}} aria-hidden="true" />
                          </div>

                          <button
                            type="button" title="Girar 45° à direita" aria-label="Girar à direita"
                            onPointerDown={e=>e.stopPropagation()}
                            onClick={e=>{e.stopPropagation();girarToken(token,45);}}
                          >↻</button>

                          <button
                            type="button" className="battlemap-flip-dial"
                            title="Espelhar o token (vira o personagem para o outro lado)"
                            aria-label="Espelhar token"
                            aria-pressed={Boolean(token.flipped)}
                            data-spinning={flippingId === String(token.id) ? 'true' : 'false'}
                            onPointerDown={e=>e.stopPropagation()}
                            onClick={e=>{e.stopPropagation();toggleTokenFlip(token);}}
                          >
                            <span aria-hidden="true">⇋</span>
                          </button>

                          {ehNoite && <button type="button" title={token.hidden ? 'Revelar token' : 'Esconder este token'}
                            aria-label={token.hidden ? 'Revelar token' : 'Esconder este token'}
                            onPointerDown={e=>e.stopPropagation()}
                            onClick={e=>{e.stopPropagation();alternarEsconderToken(token);}}
                          >{token.hidden ? '◉' : '▣'}</button>}
                          {rotatingId===token.id && (
                            <b className="battlemap-token-angulo">{Math.round(Number(token.rotation)||0)}°</b>
                          )}
                        </div>
                      )}
                      {token.status && Object.entries(token.status).some(([,v])=>v) && <div style={{display:'flex',gap:2*tokenScale,flexWrap:'wrap',justifyContent:'center',maxWidth:100*tokenScale}}>{STATUS_LIST.filter(st=>token.status?.[st.id]).map(st=><span key={st.id} title={st.label} style={{fontSize:10*tokenScale,filter:'drop-shadow(0 0 3px #000)'}}>{st.icon}</span>)}</div>}
                      {floatingEffects.filter(f=>String(f.mapId)===String(currentMap.id)&&String(f.tokenId)===String(token.id)).map(f=><div key={f.id} style={{position:'absolute',left:'50%',top:-8*tokenScale,color:f.color||'#fff',fontFamily:'Cinzel Decorative,serif',fontWeight:900,fontSize:16*tokenScale,textShadow:'0 2px 6px #000,0 0 10px currentColor',whiteSpace:'nowrap',pointerEvents:'none',animation:'floatingCombatText 2.7s ease-out forwards',zIndex:50}}>{f.text}</div>)}
                    </div>
                  );
                })}
                {battlePing && String(battlePing.mapId)===String(currentMap.id) && (
                  <div key={battlePing.id} className="battlemap-ping" style={{left:`${battlePing.x}%`,top:`${battlePing.y}%`,'--ping-color':battlePing.color||'#A855F7'}} aria-label={`Ping de ${battlePing.name||'jogador'}`}>
                    <i/><i/><i/><span/><em>{battlePing.icon||'◎'}</em><b>{battlePing.name||'Ping'}{battlePing.pingLabel?` · ${battlePing.pingLabel}`:''}</b>
                  </div>
                )}
                <div
                  onPointerDown={startFogDraw}
                  onPointerMove={moveFogDraw}
                  onPointerUp={endFogDraw}
                  onPointerCancel={endFogDraw}
                  style={{position:'absolute',inset:0,zIndex:30,pointerEvents:masterMode&&(fogMode!=='off'||modoVulto)?'auto':'none',cursor:modoVulto?'copy':(fogMode==='erase'?'cell':'crosshair'),touchAction:'none'}}
                >
                  {/* NA NOITE, O QUE O MESTRE PINTA É O QUE SE VÊ.
                      As mesmas manchas, lidas ao contrário: a casa nasce
                      escura e cada pincelada abre um pedaço. As coordenadas
                      do pincel são 0–100 e a clareira usa 0–1, e o raio é
                      metade da largura da mancha, que é desenhada redonda. */}
                  {ehNoite ? (
                    <NevoaDeExploracao
                      mestre={masterMode}
                      clareiras={(fogByMap[String(currentMap.id)] || []).map(p => ({
                        id: p.id, x: p.x / 100, y: p.y / 100, r: (p.size || 12) / 200,
                      }))}
                      tokens={(currentMap.tokens || [])
                        .filter(t => tokenControllers[String(t.id)])
                        .map(t => ({ dono: tokenControllers[String(t.id)], x: t.x / 100, y: t.y / 100 }))}
                      dono={access?.sheetId ? String(access.sheetId) : ''}
                      aspecto={baseSize.w && baseSize.h ? baseSize.w / baseSize.h : 2}
                      espiando={espiandoNevoa}
                    />
                  ) : (fogByMap[String(currentMap.id)] || []).map(p => (
                    <div key={p.id} style={{position:'absolute',left:`${p.x}%`,top:`${p.y}%`,width:`${p.size}%`,aspectRatio:'1',transform:'translate(-50%,-50%)',borderRadius:'50%',background:'radial-gradient(circle,rgba(0,0,0,.995) 0%,rgba(0,0,0,.995) 68%,rgba(0,0,0,.92) 82%,rgba(0,0,0,0) 100%)',filter:'blur(1px)',pointerEvents:'none'}}/>
                  ))}

                {/* O GOLPE, DESENHADO POR CIMA DOS TOKENS.
                    Carregado sob demanda: o pedido manda "carregar efeitos
                    pesados sob demanda", e quem nunca usa habilidade nunca
                    baixa este pedaço. Sem golpe na tela ele devolve null —
                    nenhum nó, nenhuma animação viva, custo zero. */}
                {molduraDoMapa && (
                  <React.Suspense fallback={null}>
                    <GolpeNoMapa
                      moldura={molduraDoMapa}
                      tokens={currentMap?.tokens || []}
                      sistema={sistemaDe(activeCampaign())}
                      aoAtingir={reagirAoGolpe}
                    />
                  </React.Suspense>
                )}
                </div>
              </div>
            </div>
          )}

          {/* A FICHA RÁPIDA DO JOGADOR — canto de baixo à esquerda.
              O alto é do Mestre e a direita é do painel de token; embaixo
              sobra o canto que nenhuma das duas mãos usa durante a cena. */}
          {minhaFichaDaNoite && (
            <FichaRapida
              ficha={minhaFichaDaNoite}
              aoMudarCor={guardarCorDaFicha}
              aoMudar={mudarPontoDaFicha}
            />
          )}
          {/* Sem `aoMudarCor`: a cor é escolha de quem joga a ficha. */}
          {!minhaFichaDaNoite && fichaDoTokenEscolhido && (
            <FichaRapida ficha={fichaDoTokenEscolhido} />
          )}
          {/* TOKEN SEM FICHA LIGADA. Acontece com todo token feito à mão, e
              era por aqui que o painel da Dinastia E voltava. Em vez dele,
              o caminho curto para ligar a ficha do primo — que é o que o
              Mestre queria ver quando clicou. */}
          {/* Dentro do armário: só na tela de quem entrou. */}
          {ehNoite && escondido && (
            <Esconderijo
              /* O desfecho é do Mestre, pelo painel do vigia — não de um
                 dado nesta tela. Ele chega pelo token, que é o que esta
                 tela consegue ler: a coleção do vigia é só do Mestre. */
              registro={desfechoDoMeuArmario}
              imagem={imagemDoVulto !== VULTO_DESENHADO ? imagemDoVulto : ''}
              aoFechar={sairDoEsconderijo}
            />
          )}
          {/* E o botão para entrar, só para quem tem ficha na mesa. */}
          {ehNoite && !masterMode && playerSheetId && !escondido && (() => {
            const fichaAtiva = String(playerSheetId || access?.sheetId || '');
            const tokenOculto = (currentMap?.tokens || []).find(t => t.hidden && (
              String(t.hiddenBy || '') === fichaAtiva || String(t.sheetId || '') === fichaAtiva
              || String(t.controllerSheetId || '') === fichaAtiva
            ));
            return tokenOculto
              ? <button type="button" className="esc-entrar" onClick={sairDoEsconderijo}><Icone nome="depois" tamanho={14}/> Sair do esconderijo</button>
              : <button type="button" className="esc-entrar" onClick={esconderMe}>⌂ Esconder</button>;
          })()}

          {/* O relógio: na tela de todos, sem bloquear nada. */}
          {ehNoite && (
            <Cacada
              cacada={cacadaDaMesa}
              desvio={desvioDaCacada}
              mapaAtual={currentMap ? String(currentMap.id) : ''}
              mestre={masterMode}
              aoEscapar={encerrarCacada}
            />
          )}
          {/* A frase do Mestre, em todas as telas: a da mesa vem do
              documento do som; a de uma pessoa só chega pelo bilhete
              efêmero dela. */}
          {ehNoite && <VozDoMestre frase={somDaMesa.frase} em={somDaMesa.fraseEm} />}
          {ehNoite && !masterMode && playerSheetId && (() => {
            const meu = (bilhetesDaMesa || [])
              .filter(b => b.efemero && String(b.para || '') === String(playerSheetId))
              .sort((a, b) => Number(b.em || 0) - Number(a.em || 0))[0];
            return meu ? <VozDoMestre frase={meu.texto} em={Number(meu.em)} soParaMim /> : null;
          })()}
          {ehNoite && somEsperando && (
            /* O navegador não deixa som sair antes de a pessoa tocar na
               página. Em vez de ficar mudo sem explicação, a tela diz. */
            <p className="msom-aviso" role="status">Toque na tela para ouvir a casa.</p>
          )}
          {ehNoite && masterMode && (
            <BarraDoMestre
              aberto={grupoAberto}
              aoAbrir={g => setGrupoAberto(atual => abrirGrupo(atual, g))}
            />
          )}
          {ehNoite && masterMode && controleVisivel('som', grupoAberto) && (
            <MesaDeSom
              ambiente={somDaMesa.ambiente}
              fichas={sheets}
              aoTrocarAmbiente={id => escreverSom(ambientePara(id))}
              aoTocar={id => escreverSom(toquePara(id))}
              aoSussurrar={sussurrar}
            />
          )}
          {ehNoite && masterMode && controleVisivel('vigia', grupoAberto) && (
            <VigiaDoEsconderijo
              registros={esconderijosDaMesa}
              /* O Mestre vê a pessoa entrar e DIZ o que aconteceu — ele
                 sabe onde a coisa está, e o dado não sabe. A gravação é
                 no mesmo documento que a tela de quem entrou escuta. */
              aoDecidir={(registro, passou) => {
                if (!registro?.quem) return;
                /* DOIS DESTINOS, E CADA UM TEM SEU MOTIVO.
                   O registro é o histórico do Mestre e fica na coleção que
                   só ele lê. Mas a REGRA DO BANCO não deixa o jogador ler
                   nem o próprio registro, então a decisão não chegaria na
                   tela de quem está no armário. O token, que a mesa já lê,
                   é o caminho que existe: `hiddenBy` já diz quem entrou,
                   então dizer como terminou não abre nada que não estivesse
                   aberto. */
                setDoc(docIn('esconderijos', String(registro.quem)),
                  portasAbrem(registro, { passou }), { merge: true })
                  .catch(e => console.error('Erro ao decidir o esconderijo:', e));
                const tokens = mapTokensRef.current[String(currentMap?.id || '')] || currentMap?.tokens || [];
                const dele = tokens.find(t => t.hidden && (
                  String(t.hiddenBy || '') === String(registro.quem)
                  || String(t.sheetId || '') === String(registro.quem)));
                if (dele) updateToken(dele.id, { armarioFim: passou ? 'guardado' : 'pego' });
              }}
            />
          )}

          {/* O que o Mestre pôs: luzes e coisas, por baixo das estrelas. */}
          {ehNoite && (
            <CamadaDeAmbientacao
              pecas={pecasDaMesa}
              mapaId={currentMap ? String(currentMap.id) : ''}
              ajuste={ajustesDaMesa[currentMap ? String(currentMap.id) : ''] }
              selecionada={pecaEscolhida}
              editando={ambientando && masterMode} />
          )}

          {/* As estrelas dos esconderijos, e o botão que as põe. */}
          {ehNoite && (
            <MarcasDeEsconderijo marcas={marcasDaMesa}
              mapaId={currentMap ? String(currentMap.id) : ''} marcando={marcando} />
          )}
          {ehNoite && masterMode && controleVisivel('marcar-esconderijos', grupoAberto) && (
            <>
              <button type="button"
                className={`mes-botao${marcando ? ' is-on' : ''}`}
                onClick={() => setMarcando(v => !v)}>
                <i>✦</i> Esconderijos
                {marcasDoMapa(marcasDaMesa, currentMap ? String(currentMap.id) : '').length
                  ? <b>{marcasDoMapa(marcasDaMesa, String(currentMap.id)).length}</b> : null}
              </button>
              {marcando && (
                <p className="mes-dica">
                  Toque no mapa para pôr uma estrela. Toque numa que já existe
                  para tirar. Cada uma pulsa dois segundos para a mesa.
                </p>
              )}

              <button type="button"
                className={`pamb-abrir${ambientando ? ' is-on' : ''}`}
                onClick={() => {
                  setAmbientando(v => !v);
                  setPecaEscolhida(''); setTipoEscolhido('');
                }}>
                <i>◐</i> Ambientação
              </button>
              {ambientando && (
                <PainelDeAmbientacao
                  pecas={pecasDaMesa}
                  mapaId={currentMap ? String(currentMap.id) : ''}
                  ajuste={ajustesDaMesa[currentMap ? String(currentMap.id) : '']}
                  escolhido={tipoEscolhido}
                  selecionada={pecaEscolhida}
                  aoEscolherTipo={t => { setTipoEscolhido(t); setPecaEscolhida(''); }}
                  aoMudarPeca={guardarPeca}
                  aoApagarPeca={apagarPeca}
                  aoMudarAjuste={guardarAjuste}
                  aoFechar={() => {
                    setAmbientando(false);
                    setPecaEscolhida(''); setTipoEscolhido('');
                  }} />
              )}
            </>
          )}

          {/* A bolsa: no terceiro degrau do canto, acima dos bilhetes. */}
          {ehNoite && membro && (
            <button type="button" className="itn-abrir" onClick={() => setBolsaAberta(true)}>
              ◈ Itens{meusItens.length ? <b>{meusItens.length}</b> : null}
            </button>
          )}
          {ehNoite && bolsaAberta && (
            <ItensDaNoite
              membro={membro}
              mestre={masterMode}
              fichas={sheets}
              /* A ficha é a identidade desta mesa: numa mesa de primos sem
                 conta, é ela que diz quem é quem. Sem isto a bolsa não
                 consegue separar o copinho do Lee do lençol do Haru. */
              fichaDoJogador={String(playerSheetId || access?.sheetId || '')}
              aoFechar={() => setBolsaAberta(false)} />
          )}
          {ehNoite && masterMode && controleVisivel('cacada', grupoAberto) && (
            <ComecarCacada
              cacada={cacadaDaMesa}
              oQuePadrao={aparicoesDaMesa?.[0]?.nome || 'O vulto'}
              aoComecar={comecarCacada}
              aoEncerrar={encerrarCacada}
            />
          )}

          {ehNoite && masterMode && controleVisivel('bilhete', grupoAberto) && (
            <EntregarBilhete
              sheets={sheets}
              bilhetes={bilhetesDaMesa}
              aoEntregar={entregarBilhete}
              aoReescrever={reescreverBilhete}
              aoApagar={apagarBilhete}
            />
          )}
          {ehNoite && !masterMode && playerSheetId && (
            <BilheteSecreto
              bilhetes={bilhetesDaMesa}
              sheetId={playerSheetId}
              aoAbrir={marcarBilheteAberto}
            />
          )}

          {ehNoite && masterMode && selectedToken && !fichaDoTokenEscolhido && (
            <div className="tk-ligar">
              <strong>{selectedToken.nome || 'Token'}</strong>
              <p>Este token ainda não está ligado a uma ficha.</p>
              <select
                value=""
                onChange={e => {
                  if (!e.target.value) return;
                  updateToken(selectedToken.id, { sheetId: String(e.target.value) });
                }}
              >
                <option value="">Ligar à ficha de…</option>
                {sheets.map(f => (
                  <option key={f.id} value={f.id}>{f.nome || 'sem nome'}</option>
                ))}
              </select>
              <button type="button" onClick={() => setSelectedId(null)}>Fechar</button>
            </div>
          )}


          {/* PAINEL DO TOKEN SELECIONADO — flutuante, canto superior direito */}
          {/* O painel abaixo é da Dinastia E — mão esquerda, mão direita,
              Vigor Cósmico, Envenenado, Queimando. Na mesa de terror ele
              não aparece em hipótese nenhuma: nada disso existe neste
              sistema, e ver a ficha errada é pior do que não ver ficha. */}
          {/* O painel curto da noite. O completo, logo abaixo, continua
              escondido aqui: cor de classe, modo de vida e vínculo com
              inimigo não existem nesta mesa e seriam ruído sobre a cena.
              Mas escondê-lo tinha levado junto o tamanho e o excluir, que
              fazem falta em qualquer mesa. */}
          {selectedToken && masterMode && ehNoite && (
            <PainelDoToken
              token={selectedToken}
              fichas={sheets}
              aoMudar={updateToken}
              aoExcluir={id => { deleteToken(id); setSelectedId(null); }}
              aoFechar={() => setSelectedId(null)} />
          )}

          {selectedToken && masterMode && !ehNoite && (
            <div role="region" aria-label={'Controle do token '+selectedToken.nome} style={{ position: 'absolute', top: 'calc(84px + env(safe-area-inset-top, 0px))', right: 10, zIndex: 41, width: 'min(280px, calc(100vw - 28px))', maxHeight: 'calc(100% - 108px)', overflowY: 'auto', overscrollBehavior: 'contain', boxSizing: 'border-box', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, background: 'rgba(10,12,28,0.96)', padding: 14, boxShadow: '0 10px 30px rgba(0,0,0,0.6)', backdropFilter:'none' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <div style={{ width: 32, height: 32, borderRadius: '50%', overflow: 'hidden', border: `2px solid ${(TOKEN_TYPES[selectedToken.tipo] || TOKEN_TYPES.jogador).color}55`, flexShrink: 0 }}>
                  {selectedToken.foto && <img src={selectedToken.foto} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} loading="lazy" decoding="async" />}
                </div>
                <input value={selectedToken.nome} onChange={e => updateToken(selectedToken.id, { nome: e.target.value })} style={{ flex: 1, fontFamily: 'Cinzel,serif', fontSize: 12 }} />
                <button onClick={() => {setSelectedId(null);setSelectedTokenIds([]);}} style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.1)', color: '#5A5070', borderRadius: 5, cursor: 'pointer', padding: '3px 8px', fontSize: 11 }}><Icone nome="fechar" tamanho={15} /></button>
              </div>
              <label className="mapa-campo" style={{marginBottom:10}}>Ficha de referência<select value={selectedToken.enemyId?`enemy:${selectedToken.enemyId}`:(selectedToken.sheetId?`sheet:${selectedToken.sheetId}`:'')} onChange={e=>{const raw=e.target.value;const idx=raw.indexOf(':');const kind=idx>0?raw.slice(0,idx):'';const id=idx>0?raw.slice(idx+1):'';const patch={sheetId:kind==='sheet'?id:'',enemyId:kind==='enemy'?id:''};const next={...selectedToken,...patch};const source=enemyTemplateForToken(next);updateToken(selectedToken.id,{...patch,...(hasIndividualHp(next)&&source?{hp:source.hp,maxHp:source.maxHp,hpMode:'individual'}:{})});}}><option value=''>Nenhuma — HP manual</option><optgroup label='Personagens'>{sheets.map(s=><option key={`sheet_${s.id}`} value={`sheet:${s.id}`}>{s.nome||'Personagem'}</option>)}</optgroup>{masterMode&&<optgroup label='Inimigos'>{enemies.map(enemy=><option key={`enemy_${enemy.id}`} value={`enemy:${enemy.id}`}>💀 {enemy.nome||'Inimigo'} · {Number(enemy.hp||0)}/{enemyMaxHpForToken(enemy)} HP</option>)}</optgroup>}</select><span className="mapa-campo-nota">Inimigos têm HP individual. A ficha fornece a vida inicial; alterar este token não altera os demais.</span></label>
              <label className="mapa-campo" style={{marginBottom:10}}>Pessoa autorizada a mover<select value={selectedToken.controllerSheetId||selectedToken.ownerSheetId||selectedToken.sheetId||''} onChange={e=>updateToken(selectedToken.id,{controllerSheetId:e.target.value})}><option value=''>Somente o Mestre</option>{sheets.map(s=><option key={`controller_${s.id}`} value={s.id}>{s.nome||'Personagem'}</option>)}</select><span className="mapa-campo-nota">O jogador ou visitante dono desta ficha pode mover o token; o Mestre mantém controle total.</span></label>
              <div style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
                  <span style={{ fontSize: 10, color: '#837592', fontFamily: 'Cinzel,serif' }}>Tamanho do token</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <button onClick={() => updateToken(selectedToken.id, { size: Math.max(10, Math.round((selectedToken.size || 70) / 2)) })} title="Reduzir pela metade" style={{ padding: '3px 7px', borderRadius: 5, border: '1px solid rgba(255,255,255,.12)', background: 'rgba(255,255,255,.03)', color: '#9A8AA8', cursor: 'pointer', fontSize: 9 }}>½×</button>
                    <input type="number" min={10} max={400} step={5} value={selectedToken.size || 70} onChange={e => updateToken(selectedToken.id, { size: Math.max(10, Math.min(400, Number(e.target.value) || 10)) })} style={{ width: 58, textAlign: 'center', fontSize: 10, padding: '3px 4px' }} />
                    <span style={{ fontSize: 9, color: '#655B72' }}>px</span>
                    <button onClick={() => updateToken(selectedToken.id, { size: Math.min(400, Math.round((selectedToken.size || 70) * 2)) })} title="Dobrar o tamanho" style={{ padding: '3px 7px', borderRadius: 5, border: '1px solid rgba(168,85,247,.3)', background: 'rgba(168,85,247,.08)', color: '#C8A8E8', cursor: 'pointer', fontSize: 9 }}>2×</button>
                  </div>
                </div>
                <input type="range" min={10} max={400} step={5} value={selectedToken.size || 70} onChange={e => updateToken(selectedToken.id, { size: Number(e.target.value) })} style={{ width: '100%' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 3, fontSize: 8, color: '#51465D', fontFamily: 'Cinzel,serif' }}><span>Muito pequeno</span><span>Muito grande</span></div>
              </div>
              {(()=>{const vital=tokenVitalState(selectedToken);const linked=vital.kind==='sheet';return <div style={{marginBottom:10,padding:8,borderRadius:8,border:'1px solid rgba(255,255,255,.07)',background:'rgba(255,255,255,.018)'}}>
                <div style={{display:'flex',alignItems:'center',justifyContent:'center',gap:5,marginBottom:7,flexWrap:'wrap'}}>
                  {[-10,-5,-1].map(v=><button key={v} onClick={()=>adjustTokenHp(selectedToken,v)} style={{padding:'3px 7px',borderRadius:6,border:'1px solid rgba(232,25,60,.3)',background:'rgba(232,25,60,.09)',color:'#E8193C',cursor:'pointer',fontSize:9}}>{v}</button>)}
                  <b style={{minWidth:62,textAlign:'center',font:'800 12px Cinzel,serif',color:hpColor(vital.hp,Math.max(1,vital.maxHp))}}>❤ {vital.hp}/{vital.maxHp}</b>
                  {[1,5,10].map(v=><button key={v} onClick={()=>adjustTokenHp(selectedToken,v)} style={{padding:'3px 7px',borderRadius:6,border:'1px solid rgba(74,222,128,.3)',background:'rgba(74,222,128,.09)',color:'#4ADE80',cursor:'pointer',fontSize:9}}>+{v}</button>)}
                </div>
                {masterMode&&lastHpChangeRef.current&&String(lastHpChangeRef.current.tokenId)===String(selectedToken.id)&&<button onClick={()=>undoTokenHp(selectedToken)} style={{width:'100%',margin:'0 0 7px',padding:'5px 8px',borderRadius:7,border:'1px solid rgba(232,160,32,.28)',background:'rgba(232,160,32,.08)',color:'#E8A020',cursor:'pointer',font:'700 8px Cinzel,serif'}}>↩ Desfazer última mudança de HP</button>}
                <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:7}}>
                  <label style={{fontSize:9,color:'#837592',fontFamily:'Cinzel,serif'}}>HP<input type='number' value={vital.hp} onChange={e=>setTokenLinkedHp(selectedToken,Number(e.target.value))} style={{width:'100%',fontSize:11,marginTop:3}}/></label>
                  <label style={{fontSize:9,color:'#837592',fontFamily:'Cinzel,serif'}}>HP Máx.<input type='number' value={vital.maxHp} disabled={linked} onChange={e=>updateToken(selectedToken.id,{maxHp:Math.max(0,Number(e.target.value)||0),...(hasIndividualHp(selectedToken)?{hp:Math.min(vital.hp,Math.max(0,Number(e.target.value)||0)),hpMode:'individual'}:{})})} style={{width:'100%',fontSize:11,marginTop:3,opacity:linked?.62:1}}/></label>
                </div>
                {vital.kind==='individual'&&<p style={{fontSize:9,color:'#b69dbe',margin:'5px 0 0'}}>Vida exclusiva deste inimigo.</p>}{linked&&<div style={{marginTop:5,fontSize:8,color:'#665A70',fontFamily:'Cinzel,serif'}}>HP máximo vem da ficha vinculada.</div>}
              </div>})()}
              <label style={{display:'flex',alignItems:'center',gap:7,fontSize:9,color:'#837592',fontFamily:'Cinzel,serif',marginBottom:9}}>Área/alcance <input type='range' min='0' max='30' step='1' value={selectedToken.rangeMeters||0} onChange={e=>updateToken(selectedToken.id,{rangeMeters:Number(e.target.value)})} style={{flex:1}}/><b style={{color:'#58D9FF'}}>{selectedToken.rangeMeters||0}m</b></label>

              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={() => updateToken(selectedToken.id, { locked: !selectedToken.locked })} style={{ flex: 1, padding: '6px 10px', borderRadius: 6, border: `1px solid ${selectedToken.locked ? 'rgba(232,160,32,0.4)' : 'rgba(255,255,255,0.1)'}`, background: selectedToken.locked ? 'rgba(232,160,32,0.1)' : 'rgba(255,255,255,0.02)', color: selectedToken.locked ? '#E8A020' : '#8A7A6A', cursor: 'pointer', fontFamily: 'Cinzel,serif', fontSize: 11 }}>{selectedToken.locked ? '🔒 Travado' : '🔓 Livre'}</button>
                <button onClick={() => deleteToken(selectedToken.id)} style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid rgba(232,25,60,0.3)', background: 'rgba(232,25,60,0.08)', color: '#E8193C', cursor: 'pointer', fontFamily: 'Cinzel,serif', fontSize: 11 }}>🗑</button>
              </div>
            </div>
          )}

         {/* PING — disponível para jogador e Mestre */}
          {currentMap?.img && (
            <button
              className={`battlemap-ping-button ${pingMode?'active':''}`}
              onClick={() => { setPingMode(v=>!v); setRulerMode(false); if(masterMode) setFogMode('off'); }}
              title={pingMode?'Clique no mapa para marcar um ponto':'Ping: marque um ponto para toda a mesa'}
              style={{'--ping-color':ownPingColor,position:'absolute',right:14,top:masterMode?72:12,zIndex:47}}
            >
              <span>◎</span><b>{pingMode?'CLIQUE NO MAPA':'PING'}</b>
            </button>
          )}

         {currentMap?.img && pingMode && (
            <div className="battlemap-ping-wheel-inline">
              {Object.entries(PING_META).map(([key,meta]) => (
                <button key={key} className={pingType===key?'active':''} style={{'--ping-choice-color':meta.color}} onClick={() => setPingType(key)}>
                  <span>{meta.icon}</span>{meta.label}
                </button>
              ))}
            </div>
          )}

         {/* CONTROLE DE ZOOM — canto inferior direito, compacto */}
          {currentMap?.img && (
            <div className="battlemap-zoom-controls" style={{ position: 'absolute', right: 92, bottom: 16, zIndex: 40, display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(6,8,18,0.82)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 14, padding: '6px 8px', backdropFilter:'none', boxShadow: '0 6px 20px rgba(0,0,0,0.5)' }}>
              <span style={{ fontSize: 12 }}>🔍</span>
              <button onClick={() => setZoom(z => Math.max(1, +(z - 0.25).toFixed(2)))} style={zoomBtnStyle}>−</button>
              <span style={{ fontSize: 11, color: '#C8B8A0', fontFamily: 'Cinzel,serif', minWidth: 36, textAlign: 'center' }}>{Math.round(zoom * 100)}%</span>
              <button onClick={() => setZoom(z => Math.min(4, +(z + 0.25).toFixed(2)))} style={zoomBtnStyle}>+</button>
              <div style={{ width: 1, height: 16, background: 'rgba(255,255,255,0.12)' }} />
              <button onClick={() => setZoom(1)} title="Ajustar à tela" style={zoomBtnStyle}>⤢</button>
              <span title="A roda do mouse também controla o zoom" style={{ fontSize: 9, color: '#655B72', fontFamily: 'Cinzel,serif', whiteSpace: 'nowrap', marginLeft: 2 }}>RODA DO MOUSE</span>
            </div>
          )}

          {/* FICHAS FLUTUANTES */}
          {floatingSheets.map(p => {
            const sheet = sheets.find(s => String(s.id) === p.sheetId);
            if (!sheet) return null;
            const cls = CLASSES.find(c => c.id === sheet.classe) || CLASSES[0];
            const sc = SHEET_COLORS[sheet.classe] || cls.color;
            return (
              <FloatingSheetPanel
                key={p.sheetId}
                sheet={sheet}
                color={sc}
                pos={p}
                zIndex={p.z}
                customAbilities={customAbilities[sheet.id] || []}
                onSaveCustomAbilities={(novas) => saveCustomAb(sheet.id, novas)}
                onChangeSheet={(d) => updSheet(sheet.id, d)}
                onDrag={(x, y) => moveFloatingSheet(p.sheetId, x, y)}
                onFocus={() => bringFloatingToFront(p.sheetId)}
                onClose={() => closeFloatingSheet(p.sheetId)}
              />
            );
          })}

          {/* FICHAS DE INIMIGOS — somente Mestre */}
          {masterMode && floatingEnemies.map(p => {
            const enemy = enemies.find(e => String(e.id) === String(p.enemyId));
            if (!enemy) return null;
            return (
              <FloatingEnemyPanel
                key={`enemy_${p.enemyId}`}
                enemy={enemy}
                pos={p}
                zIndex={p.z}
                onChangeEnemy={data => updEnemyFromMap(enemy.id, data)}
                onDrag={(x,y) => moveFloatingEnemy(p.enemyId,x,y)}
                onFocus={() => bringEnemyToFront(p.enemyId)}
                onClose={() => closeFloatingEnemy(p.enemyId)}
              />
            );
          })}
          {/* A roda de fichas da Dinastia E — a bolinha com a silhueta, mais
              familiares e inimigos — não entra na mesa de terror: a ficha
              rápida já está ali embaixo com retrato, vida, pavor e
              competências, e a bolinha só repetia o caminho para ela em
              cima do painel que já estava aberto. */}
          {!ehNoite && <MapSheetDock semBestas={ehNoite} masterMode={masterMode} sheets={sheets} enemies={enemies} floatingSheets={floatingSheets} floatingEnemies={floatingEnemies} onSelectSheet={handleSelectSheet} onSelectEnemy={toggleFloatingEnemy} onCreateSheet={quickAddSheet} onChangeSheet={sheet=>updSheet(sheet.id,sheet)}/>}


        </div>
      )}
    </div>
  );
}

function FloatingSheetPanel({ sheet, color, pos, zIndex, customAbilities, onSaveCustomAbilities, onChangeSheet, onDrag, onFocus, onClose }) {
  const draggingRef = useRef(false);
  const movedRef = useRef(false);
  const startRef = useRef({ x: 0, y: 0, px: 0, py: 0 });

  const onHeaderDown = (e) => {
    onFocus();
    draggingRef.current = true;
    movedRef.current = false;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    startRef.current = { x: pos.x, y: pos.y, px: clientX, py: clientY };
  };

  useEffect(() => {
    const move = (e) => {
      if (!draggingRef.current) return;
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      const dx = clientX - startRef.current.px;
      const dy = clientY - startRef.current.py;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) movedRef.current = true;
      let nx = startRef.current.x + dx;
      let ny = startRef.current.y + dy;
      nx = Math.min(window.innerWidth - 60, Math.max(-260, nx));
      ny = Math.min(window.innerHeight - 40, Math.max(0, ny));
      onDrag(nx, ny);
    };
    const up = () => {
      if (draggingRef.current && !movedRef.current) onClose();
      draggingRef.current = false;
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('touchmove', move, { passive: false });
    window.addEventListener('touchend', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('touchmove', move);
      window.removeEventListener('touchend', up);
    };
  }, [onDrag, onClose]);

  return (
    <div className="floating-sheet" onPointerDown={onFocus} style={{ '--class-color':color, position: 'fixed', left: pos.x, top: pos.y, width: 320, maxHeight: '68vh', zIndex, background: 'rgba(8,10,22,0.98)', border: `1px solid ${color}55`, borderRadius: 12, boxShadow: '0 14px 44px rgba(0,0,0,0.75)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <div
        onPointerDown={onHeaderDown}
        onTouchStart={onHeaderDown}
        style={{ padding: '9px 12px', display: 'flex', alignItems: 'center', gap: 8, background: `${color}14`, borderBottom: `1px solid ${color}33`, cursor: 'grab', userSelect: 'none', flexShrink: 0 }}
      >
        <span style={{ fontSize: 13, color }}>⠿</span>
        <span style={{ flex: 1, fontFamily: 'Cinzel,serif', fontSize: 12.5, color, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sheet.nome || 'Sem nome'}</span>
        <button onClick={onClose} onPointerDown={e => e.stopPropagation()} style={{ background: 'none', border: '1px solid rgba(255,255,255,0.12)', color: '#8A7A6A', cursor: 'pointer', fontSize: 11, padding: '2px 7px', borderRadius: 5 }}><Icone nome="fechar" tamanho={15} /></button>
      </div>
      <div style={{ overflowY: 'auto', padding: 13, flex: 1 }}>
        <BattleMapCharPanel
          sheet={sheet}
          customAbilities={customAbilities}
          onSaveCustomAbilities={onSaveCustomAbilities}
          onChangeSheet={onChangeSheet}
        />
      </div>
    </div>
  );
}


export default BattleMapSection;
