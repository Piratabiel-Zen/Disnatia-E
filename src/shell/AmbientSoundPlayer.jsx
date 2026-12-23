import { onSnapshot } from '../adventure/sharedSnapshot';
import Icone from '../core/Icone.jsx';
import BotaoSegurarParaExcluir from '../core/BotaoSegurarParaExcluir.jsx';
import { useEffect,useRef,useState } from "react";
import { createPortal } from "react-dom";
import { doc,getDocFromServer,runTransaction,setDoc } from "firebase/firestore";
import { db } from "../core/firebase";
import { pushToast } from "../core/toast";
const SOUND_CATEGORIES = [
  { id: 'calmaria', label: 'Calmaria', icon: '🌤️', color: '#4ADE80' },
  { id: 'dialogos', label: 'Tristeza', icon: '🌧️', color: '#1EC8FF' },
  { id: 'alegria', label: 'Alegria', icon: '☀️', color: '#FFD86B' },
  { id: 'comico', label: 'Cômico', icon: '🎭', color: '#FF9F43' },
  { id: 'inspiracao', label: 'Inspiração', icon: '✨', color: '#C084FC' },
  { id: 'ambiente', label: 'Ambiente', icon: '🌫️', color: '#A855F7' },
  { id: 'enigmas', label: 'Enigmas', icon: '🧩', color: '#E8A020' },
  { id: 'combate', label: 'Combate', icon: '⚔️', color: '#E8193C' },
  { id: 'terror', label: 'Terror', icon: '💀', color: '#6E6E80' },
  { id: 'sfx', label: 'Sound Effects', icon: '🔊', color: '#FF6B9D' },
];
const ALL_CATEGORY = { id: 'todas', label: 'Todas', icon: '🎶', color: '#D6B4F5' };
import { usePlayerPreferences } from '../adventure/usePlayerPreferences';
import { embedDoSpotify, lerLinkDeMusica } from './linkDeMusica.mjs';
import { estaTocando, montarTocador } from './tocadorDoYoutube.mjs';
import { docIn } from '../core/campaign';
export default function AmbientSoundPlayer({ masterMode, immersive = false }) {
  const [open, setOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState('calmaria');
  const [playlists, setPlaylists] = useState({});
  const [addCategory, setAddCategory] = useState('calmaria');
  const [current, setCurrent] = useState(null);
  const [userMuted, setUserMuted] = useState(false);
  const [preferences,updatePreferences]=usePlayerPreferences();
  const volume=preferences.music;
  const setVolume=value=>updatePreferences({music:value});
  const [novoNome, setNovoNome] = useState('');
  const [novoLink, setNovoLink] = useState('');
  const [spotifyPlayerOpen, setSpotifyPlayerOpen] = useState(false);
  const lastTs = useRef(0);
  const lastAmbientRevisionRef = useRef(0);
  const [combatActive, setCombatActive] = useState(false);
  const [erroDoVideo, setErroDoVideo] = useState('');
  const [soando, setSoando] = useState(false);
  // O quadro do tocador só se mostra quando o navegador REALMENTE barrou.
  //
  // Barrar é a exceção, não a regra: quem aperta "Tocar" já deu o gesto que
  // o navegador pede, e quem está na mesa há algum tempo também já clicou em
  // outras coisas. O caso que falha é estreito — a aba aberta e intocada até
  // a faixa chegar pelo tempo real. Mostrar o quadro para todo mundo, sempre,
  // cobrava de todos o preço de poucos.
  const [precisaDeToque, setPrecisaDeToque] = useState(false);
  const caixaDoTocador = useRef(null);
  const tocador = useRef(null);
  useEffect(() => {
    if (current?.provider === 'spotify' && current?.spotifyUri && current?.playing && !userMuted) setSpotifyPlayerOpen(true);
    else setSpotifyPlayerOpen(false);
  }, [current?.provider, current?.spotifyUri, current?.revision, current?.playing, userMuted]);

  useEffect(() => {
    const unsub = onSnapshot(docIn('config', 'combat'), snap => {
      if (snap.exists()) setCombatActive(snap.data().active || false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = onSnapshot(docIn('config', 'ambient_playlists'), snap => {
      if (snap.exists()) setPlaylists(snap.data() || {});
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const ambientRef = docIn('config', 'ambient');
    const applyAmbient = (d) => {
      if (!d) return;
      const eventId = String(d.commandId || d.revision || d.ts || ((d.videoId || '') + ':' + (d.playing ? '1' : '0')));
      setCurrent(d);
      if (eventId && eventId !== String(lastTs.current || '')) {
        lastTs.current = eventId;
      }
    };
    const unsub = onSnapshot(ambientRef, snap => {
      if (snap.exists()) applyAmbient(snap.data());
    }, err => console.error('Erro ao sincronizar música:', err));
    const refreshFromServer = async () => {
      try { const snap = await getDocFromServer(ambientRef); if (snap.exists()) applyAmbient(snap.data()); } catch (_) {}
    };
    const onVisible = () => { if (document.visibilityState === 'visible') refreshFromServer(); };
    window.addEventListener('online', refreshFromServer);
    window.addEventListener('focus', refreshFromServer);
    document.addEventListener('visibilitychange', onVisible);
    return () => { unsub(); window.removeEventListener('online', refreshFromServer); window.removeEventListener('focus', refreshFromServer); document.removeEventListener('visibilitychange', onVisible); };
  }, []);

  // O reconhecimento do link mora em linkDeMusica.mjs, com teste próprio: é
  // a única parte do tocador que quebra em silêncio, devolvendo um id quase
  // certo que só falha na hora de tocar.
  const parseMediaLink = lerLinkDeMusica;
  const spotifyEmbedSrc = embedDoSpotify;

  // O QUE ESTÁ TOCANDO, DERIVADO ANTES DE QUALQUER EFEITO USAR.
  //
  // Estas três linhas moravam lá embaixo, perto do JSX, e o efeito que monta
  // o tocador — escrito depois — passou a ler `isSpotify` acima da declaração
  // dele. Um `const` acima da própria declaração não é `undefined`: é um
  // ReferenceError lançado durante a renderização. Como este componente vive
  // na barra de cima da sessão, o erro derrubava a árvore inteira e a mesa
  // abria preta, sem nada na tela.
  const isSpotify = current?.provider === 'spotify' && Boolean(current?.spotifyUri);
  const hasCurrentMedia = Boolean(current?.videoId || current?.listaId || current?.spotifyUri);
  const isPlaying = current?.playing && hasCurrentMedia && !userMuted;

  const ajustarVolume = valor => {
    try { tocador.current?.setVolume?.(Number(valor) || 0); } catch (_) { /* ainda montando */ }
  };

  useEffect(() => { ajustarVolume(volume); }, [volume]);
  const handleVolumeChange = (e) => { const v = Number(e.target.value); setVolume(v); ajustarVolume(v); };

  // MONTA, TROCA E DESMONTA O TOCADOR.
  //
  // Recria a cada faixa de propósito: trocar o vídeo de um player vivo deixa
  // estado para trás (volume, loop, fila da playlist) e já rendeu faixa
  // tocando por cima de faixa.
  useEffect(() => {
    const caixa = caixaDoTocador.current;
    const querTocar = !isSpotify && current?.playing && (current?.videoId || current?.listaId);
    if (!caixa || !querTocar) {
      try { tocador.current?.destroy?.(); } catch (_) { /* já foi */ }
      tocador.current = null;
      setSoando(false);
      return undefined;
    }

    let vivo = true;
    setErroDoVideo('');
    setSoando(false);
    setPrecisaDeToque(false);
    const alvo = document.createElement('div');
    caixa.replaceChildren(alvo);

    montarTocador(alvo, {
      videoId: current.videoId,
      listaId: current.listaId,
      volume: userMuted ? 0 : volume,
      aoEstado: estado => {
        if (!vivo) return;
        const tocando = estaTocando(estado);
        setSoando(tocando);
        // Tocou: se o quadro estava à mostra por causa de um bloqueio, ele
        // já cumpriu o papel e some.
        if (tocando) setPrecisaDeToque(false);
      },
      aoErro: mensagem => { if (vivo) { setErroDoVideo(mensagem); setSoando(false); } },
    }).then(player => {
      if (!vivo) { try { player.destroy(); } catch (_) {} return; }
      tocador.current = player;
    }).catch(() => {
      // "Verifique a conexão" mandava a mesa para o lugar errado: durante
      // dias o que barrava era a política de segurança do próprio site, que
      // não listava o YouTube. Bloqueador de anúncios faz o mesmo.
      if (vivo) setErroDoVideo('O tocador do YouTube foi bloqueado antes de carregar — costuma ser extensão de bloqueio de anúncios no navegador.');
    });

    // Dois segundos é o bastante para um vídeo liberado começar, mesmo em
    // conexão ruim — o YouTube avisa PLAYING assim que o som sai, e não
    // espera o buffer encher. Passou disso em silêncio, foi barrado.
    const relogio = setTimeout(() => {
      if (!vivo) return;
      setSoando(tocandoAgora => {
        if (!tocandoAgora) setPrecisaDeToque(true);
        return tocandoAgora;
      });
    }, 2000);

    return () => {
      vivo = false;
      clearTimeout(relogio);
      try { tocador.current?.destroy?.(); } catch (_) { /* já foi */ }
      tocador.current = null;
    };
  }, [current?.videoId, current?.listaId, current?.playing, current?.revision, isSpotify]);

  // Silenciar para mim não para a mesa: zera o volume local.
  useEffect(() => { ajustarVolume(userMuted ? 0 : volume); }, [userMuted]);

  const playTrack = async (track, categoria) => {
    const now = Date.now();
    const nextAmbient = {
      provider: track.provider || (track.spotifyUri ? 'spotify' : 'youtube'),
      videoId: track.videoId || '',
      listaId: track.listaId || '',
      spotifyUri: track.spotifyUri || '',
      nome: track.nome,
      categoria,
      playing: true,
      ts: now,
      revision: now * 1000 + Math.floor(Math.random() * 1000),
      commandId: 'ambient_' + now + '_' + Math.random().toString(36).slice(2, 9),
    };

    // Latency compensation: o emissor muda imediatamente; os demais recebem
    // o mesmo comando pelo snapshot sem aguardar qualquer comparação de relógio.
    setCurrent(nextAmbient);
    setUserMuted(false);
    lastTs.current = nextAmbient.commandId;
    setDoc(docIn('config', 'ambient'), nextAmbient).catch(async error => {
      console.error('Erro ao publicar música:', error);
      try {
        const snap = await getDocFromServer(docIn('config', 'ambient'));
        if (snap.exists()) setCurrent(snap.data());
      } catch (_) {}
    });

    const catColor = SOUND_CATEGORIES.find(c => c.id === categoria)?.color || '#4ADE80';
    pushToast(`🎵 Tocando agora: ${track.nome}`, 'gravacao', catColor);
  };

  const stopAll = async () => {
    const now = Date.now();
    const nextAmbient = {
      provider: '', videoId: '', listaId: '', spotifyUri: '', nome: '', categoria: '', playing: false,
      ts: now,
      revision: now * 1000 + Math.floor(Math.random() * 1000),
      commandId: 'ambient_stop_' + now + '_' + Math.random().toString(36).slice(2, 9),
    };
    setCurrent(nextAmbient);
    lastTs.current = nextAmbient.commandId;
    setDoc(docIn('config', 'ambient'), nextAmbient).catch(error => console.error('Erro ao parar música:', error));
  };

  const addTrack = async () => {
    if (!novoNome.trim()) return;
    const media = parseMediaLink(novoLink);
    // Antes isto só dava `return` e a mesa ficava olhando para um botão que
    // não fazia nada. Pior: links de /live/ e /shorts/ eram "aceitos" com o
    // endereço inteiro no lugar do id, salvavam, apareciam na lista e não
    // tocavam. Recusar e dizer por quê é metade do conserto.
    if (!media) {
      pushToast('Link não reconhecido. Use um endereço do YouTube ou do Spotify.', 'aviso', '#E8A020');
      return;
    }
    const categoria = activeCategory === ALL_CATEGORY.id ? addCategory : activeCategory;
    const nova = { id: Date.now(), nome: novoNome.trim(), ...media };
    const playlistRef = docIn('config', 'ambient_playlists');
    try {
      const updated = await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(playlistRef);
        const latest = snapshot.exists() ? (snapshot.data() || {}) : {};
        const atuais = Array.isArray(latest[categoria]) ? latest[categoria] : [];
        const next = { ...latest, [categoria]: [...atuais, nova] };
        transaction.set(playlistRef, next);
        return next;
      });
      setPlaylists(updated);
      setNovoNome(''); setNovoLink('');
    } catch (error) {
      console.error('Erro ao salvar música na playlist:', error);
      pushToast('Não foi possível salvar a música. Tente novamente.', 'aviso', '#E8193C');
    }
  };

  const deleteTrack = async (categoria, trackId) => {
    const playlistRef = docIn('config', 'ambient_playlists');
    try {
      const updated = await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(playlistRef);
        if (!snapshot.exists()) return {};
        const latest = snapshot.data() || {};
        const atuais = Array.isArray(latest[categoria]) ? latest[categoria] : [];
        const next = { ...latest, [categoria]: atuais.filter(track => String(track.id) !== String(trackId)) };
        transaction.set(playlistRef, next);
        return next;
      });
      setPlaylists(updated);
    } catch (error) {
      console.error('Erro ao excluir música da playlist:', error);
      pushToast('Não foi possível excluir a música. Tente novamente.', 'aviso', '#E8193C');
    }
  };

  const spotifySrc = spotifyEmbedSrc(current?.spotifyUri);
  const volIcon = userMuted ? '🔇' : volume === 0 ? '🔇' : volume < 40 ? '🔈' : volume < 75 ? '🔉' : '🔊';
  const catInfo = SOUND_CATEGORIES.find(c => c.id === current?.categoria);
  const visibleTracks = activeCategory === ALL_CATEGORY.id
    ? SOUND_CATEGORIES.flatMap(category => (playlists[category.id] || []).map(track => ({ ...track, _categoria: category.id })))
    : (playlists[activeCategory] || []).map(track => ({ ...track, _categoria: activeCategory }));
  const visibleCategories = [ALL_CATEGORY, ...SOUND_CATEGORIES];

  return (
    <div className={`ambient-topbar-player${immersive ? ' immersive-ambient-player' : ''}`} style={{ position: 'relative', zIndex: 100, flexShrink: 0 }}>
      {/* O TOCADOR TOCA SOZINHO; O QUADRO SÓ APARECE SE FOR BARRADO.
          O navegador não libera áudio sem um gesto da pessoa naquela aba —
          mas quem aperta "Tocar" já deu esse gesto, e quem está na mesa há
          algum tempo também. O caso que falha é a aba aberta e intocada até
          a faixa chegar pelo tempo real.
          Então o quadro nasce fora da tela e tenta tocar. Se em dois segundos
          não saiu som, ele vem à frente para a pessoa apertar o play dele —
          um clique no próprio tocador nenhum navegador recusa — e volta a se
          esconder assim que o som sai. Bloqueio só acontece no início; depois
          de tocando dá para esconder sem parar. */}
      {/* Com erro, o quadro sai: ele não vai tocar, e deixar os dois no
          mesmo canto empilha um aviso em cima do outro. */}
      {!isSpotify && hasCurrentMedia && current?.playing && !erroDoVideo && createPortal(
        <div className={`ambient-palco${precisaDeToque && !soando ? '' : ' tocando'}`}>
          {precisaDeToque && !soando && (
            <div className="ambient-palco-aviso">
              <b>Aperte o play para ouvir a mesa</b>
              <small>Seu navegador barrou o som porque você ainda não clicou em nada nesta aba. Depois disso ele some.</small>
            </div>
          )}
          <div className="ambient-palco-quadro"><div ref={caixaDoTocador} /></div>
        </div>,
        document.body,
      )}

      {/* Faixa recusada: clipe de gravadora costuma proibir reprodução fora
          do YouTube. Antes isto só aparecia para o Mestre — e o jogador, que
          é quem fica sem som, não recebia explicação nenhuma. */}
      {erroDoVideo && createPortal(
        <div className="ambient-erro" role="status">
          <b>{current?.nome || 'A faixa'} não tocou</b>
          <span>{erroDoVideo}</span>
          <button type="button" onClick={() => setErroDoVideo('')}>Entendi</button>
        </div>,
        document.body,
      )}

      {isSpotify && spotifyPlayerOpen && spotifySrc && createPortal(
        <div style={{ position: 'fixed', zIndex: 4800, right: 16, bottom: 'calc(104px + env(safe-area-inset-bottom, 0px))', width: 'min(352px, calc(100vw - 32px))', padding: 8, borderRadius: 14, background: 'rgba(8,10,24,0.98)', border: '1px solid rgba(168,85,247,0.55)', boxShadow: '0 12px 38px rgba(0,0,0,0.65)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '2px 5px 7px', color: '#C4A5FF', font: '11px Cinzel,serif' }}>
            <span>♫ Spotify · {current.nome || 'Reprodução'}</span>
            <button onClick={() => setSpotifyPlayerOpen(false)} aria-label="Fechar player do Spotify" style={{ background: 'none', border: 0, color: '#B9A7CC', cursor: 'pointer', fontSize: 16 }}><Icone nome="fechar" tamanho={15} /></button>
          </div>
          <iframe title={`Spotify: ${current.nome || 'música'}`} src={spotifySrc} width="100%" height={/^spotify:(playlist|album|show):/.test(current.spotifyUri) ? 352 : 152} style={{ border: 0, borderRadius: 10, display: 'block' }} allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" />
        </div>,
        document.body
      )}
      {!open && (
        <div className={`ambient-topbar-closed${immersive ? ' immersive-ambient-controls' : ''}`} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          {immersive ? (
            <div className="immersive-volume-control" aria-label="Volume local da música">
              <button onClick={() => setUserMuted(value => !value)} title={userMuted ? 'Ativar música para mim' : 'Silenciar música para mim'} aria-label={userMuted ? 'Ativar música para mim' : 'Silenciar música para mim'} className="ambient-mute-button">{volIcon}</button>
              <input type="range" min="0" max="100" step="1" value={volume} onChange={handleVolumeChange} disabled={isSpotify} aria-label="Volume da música" title={isSpotify ? 'Ajuste Spotify no próprio player' : 'Volume local da música'} />
              <output>{volume}%</output>
            </div>
          ) : hasCurrentMedia && !isSpotify && (
            <button onClick={() => setUserMuted(m => !m)} title={userMuted ? 'Ativar som' : 'Silenciar para mim'} className="ambient-mute-button" style={{ width: 36, height: 36, borderRadius: '50%', background: isPlaying ? 'rgba(74,222,128,0.18)' : 'rgba(255,255,255,0.06)', border: `1px solid ${isPlaying ? 'rgba(74,222,128,0.55)' : 'rgba(255,255,255,0.14)'}`, color: isPlaying ? '#4ADE80' : '#7A6A8A', fontSize: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', backdropFilter:'none', boxShadow: isPlaying ? '0 0 18px rgba(74,222,128,0.28)' : 'none', transition: 'all 0.3s', animation: isPlaying ? 'pulse 2.5s ease-in-out infinite' : 'none' }}>{volIcon}</button>
          )}
          {hasCurrentMedia && (
            <div className="ambient-track-pill" onClick={() => isSpotify && setSpotifyPlayerOpen(true)} title={isSpotify ? 'Abrir player do Spotify' : undefined} style={{ cursor: isSpotify ? 'pointer' : 'default', display: 'flex', alignItems: 'center', gap: 7, background: 'rgba(10,12,28,0.92)', border: `1px solid ${catInfo ? catInfo.color+'44' : 'rgba(74,222,128,0.25)'}`, borderRadius: 24, padding: '6px 14px', backdropFilter:'none', boxShadow: '0 4px 20px rgba(0,0,0,0.5)', maxWidth: 180 }}>
              <span style={{ fontSize: 13 }}>{catInfo?.icon || '🎵'}</span>
              <span style={{ fontSize: 11, color: catInfo?.color || '#4ADE80', fontFamily: 'Cinzel,serif', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{current.nome || 'Som ambiente'}</span>
              {!immersive && isPlaying && !isSpotify && (
                <input type="range" min={0} max={100} step={5} value={volume} onChange={handleVolumeChange} style={{ width: 60, accentColor: catInfo?.color || '#4ADE80', cursor: 'pointer', border: 'none', background: 'transparent', padding: 0 }} />
              )}
            </div>
          )}
          {masterMode && (
            <button onClick={() => setOpen(true)} title="Playlists de ambiente" aria-label="Abrir músicas" className="ambient-playlist-button" style={{ width: immersive?96:32, height: 36, borderRadius: immersive?10:'50%', background: immersive?'rgba(168,85,247,0.14)':'rgba(255,255,255,0.04)', border: immersive?'1px solid rgba(192,132,252,0.45)':'1px solid rgba(255,255,255,0.09)', color: immersive?'#D8B4FE':'#5A5070', fontSize: immersive?10:14, display: 'flex', gap:immersive?6:0, alignItems: 'center', justifyContent: 'center', cursor: 'pointer', backdropFilter:'none', transition: 'all 0.2s' }}>🎼{immersive&&<span>Músicas</span>}</button>
          )}
        </div>
      )}
      {open && masterMode && createPortal(
        <div className={immersive ? 'ambient-playlist-overlay immersive-playlist-overlay' : 'ambient-playlist-overlay'} style={{ position: 'fixed', top: 72, bottom: 18, left: immersive ? 16 : 'calc(var(--grim-w) + 16px)', right: immersive ? 16 : 'auto', width: immersive ? 'min(440px, calc(100vw - 32px))' : 'min(440px, calc(100vw - var(--grim-w) - 32px))', minHeight: 0, background: 'rgba(8,10,24,0.985)', border: '1px solid rgba(74,222,128,0.3)', borderRadius: 16, padding: 16, display:'flex', flexDirection:'column', boxShadow: '0 18px 52px rgba(0,0,0,0.88)', backdropFilter:'none', zIndex: 4700 }}>          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexShrink:0 }}>
            <div style={{ fontFamily: 'Cinzel,serif', fontSize: 13, color: '#4ADE80', letterSpacing: '0.1em' }}>🎼 Playlists de Ambiente</div>
            <button onClick={() => setOpen(false)} style={{ background: 'transparent', border: 'none', color: '#5A5070', cursor: 'pointer', fontSize: 14 }}><Icone nome="fechar" tamanho={15} /></button>
          </div>

          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 12, flexShrink:0 }}>
            {visibleCategories.map(c => (
              <button key={c.id} onClick={() => setActiveCategory(c.id)} style={{
                padding: '5px 10px', borderRadius: 16, fontFamily: 'Cinzel,serif', fontSize: 10.5, letterSpacing:'0.03em',
                border: `1px solid ${activeCategory === c.id ? c.color + '77' : 'rgba(255,255,255,0.09)'}`,
                background: activeCategory === c.id ? `${c.color}18` : 'rgba(255,255,255,0.02)',
                color: activeCategory === c.id ? c.color : '#867498', cursor: 'pointer', transition:'all 0.15s',
              }}>{c.icon} {c.label}</button>
            ))}
          </div>

          <div style={{ overflowY: 'auto', flex:1, marginBottom: 10, display:'flex', flexDirection:'column', gap:9 }}>
            {visibleTracks.length === 0 && (
              <div style={{ fontSize: 11, color: '#867590', fontFamily: 'Cinzel,serif', textAlign: 'center', padding: '14px 0', fontStyle:'italic' }}>Nenhuma música nesta categoria ainda.</div>
            )}
            {visibleTracks.map(track => {
              const isCurrent = current?.playing && (track.spotifyUri ? current?.spotifyUri === track.spotifyUri : current?.videoId === track.videoId);
              const trackCategory = track._categoria || activeCategory;
              const catColor = SOUND_CATEGORIES.find(c=>c.id===trackCategory)?.color || '#4ADE80';
              return (
                <div key={track.id} style={{ display:'flex', alignItems:'center', gap:10, padding:'12px 14px', borderRadius:9, background: isCurrent ? `${catColor}18` : 'rgba(255,255,255,0.03)', border:`1px solid ${isCurrent ? catColor+'55' : 'rgba(255,255,255,0.07)'}` }}>
                  <button onClick={() => playTrack(track, trackCategory)} title="Tocar para todos" style={{ background:'none', border:'none', color: isCurrent ? catColor : '#8A7A6A', cursor:'pointer', fontSize:17, flexShrink:0 }}>{isCurrent ? '▶' : '▷'}</button>
                  <span style={{ flex:1, fontSize:13, color: isCurrent ? catColor : '#C8B8A0', fontFamily:'Cinzel,serif', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{track.nome}</span>
                  {activeCategory===ALL_CATEGORY.id&&<small style={{fontSize:9,color:catColor}}>{SOUND_CATEGORIES.find(category=>category.id===trackCategory)?.label}</small>}
                  {/* `compacto` porque a lista de faixas é densa: a densidade
                      das fichas e dos painéis é intocável, e um botão de 44px
                      por linha incharia o tocador inteiro. */}
                  <BotaoSegurarParaExcluir compacto rotulo="Apagar" titulo={`Apagar "${track.nome}" — segure para confirmar`} aoExcluir={() => deleteTrack(trackCategory, track.id)}/>
                </div>
              );
            })}
          </div>

          <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 10, flexShrink:0 }}>
            <label style={{ fontSize: 9, letterSpacing: '0.25em', color: 'rgba(74,222,128,0.65)', fontFamily: 'Cinzel,serif', display: 'block', marginBottom: 6, textTransform: 'uppercase' }}>Adicionar Música — {SOUND_CATEGORIES.find(c=>c.id===(activeCategory===ALL_CATEGORY.id?addCategory:activeCategory))?.label}</label>
            {activeCategory===ALL_CATEGORY.id&&<select aria-label="Categoria da nova música" value={addCategory} onChange={event=>setAddCategory(event.target.value)} style={{width:'100%',fontSize:12,marginBottom:6}}>{SOUND_CATEGORIES.map(category=><option key={category.id} value={category.id}>{category.label}</option>)}</select>}
            <input value={novoNome} onChange={e => setNovoNome(e.target.value)} placeholder="Nome da música/tema..." style={{ width: '100%', fontSize: 12, marginBottom: 6 }} />
            <input value={novoLink} onChange={e => setNovoLink(e.target.value)} onKeyDown={e => e.key === 'Enter' && addTrack()} placeholder="Link do YouTube ou Spotify..." style={{ width: '100%', fontSize: 12, marginBottom: 8 }} />
            <button onClick={addTrack} disabled={!novoNome.trim() || !novoLink.trim()} style={{ width: '100%', padding: '8px', borderRadius: 8, border: '1px solid rgba(74,222,128,0.45)', background: 'rgba(74,222,128,0.12)', color: '#4ADE80', cursor: (novoNome.trim()&&novoLink.trim()) ? 'pointer' : 'not-allowed', fontFamily: 'Cinzel,serif', fontSize: 12, letterSpacing: '0.08em', opacity: (novoNome.trim()&&novoLink.trim()) ? 1 : 0.4 }}>✦ Adicionar à Playlist</button>
          </div>

          {hasCurrentMedia && (
            <button onClick={stopAll} style={{ marginTop: 10, width: '100%', padding: '7px', borderRadius: 8, border: '1px solid rgba(232,25,60,0.3)', background: 'rgba(232,25,60,0.08)', color: '#E8193C', cursor: 'pointer', fontFamily: 'Cinzel,serif', fontSize: 11, flexShrink:0 }}>⏹ Parar música para todos</button>
          )}

          <div style={{ marginTop: 10, fontSize: 9, color: '#867590', fontFamily: 'Cinzel,serif', lineHeight: 1.6, flexShrink:0 }}>O YouTube sincroniza e toca para todos. No Spotify, cada jogador inicia a reprodução nos controles do player; a faixa selecionada é compartilhada.</div>
        </div>,
        document.body
      )}
    </div>
  );
}

