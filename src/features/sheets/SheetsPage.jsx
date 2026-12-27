import CodexCard from '../../experience/CodexCard';
import { camposQueMudaram, juntarPatches } from './camposQueMudaram.mjs';
import { onSnapshot } from '../../adventure/sharedSnapshot';
import { Component,useEffect,useRef,useState } from "react";
import { collection,deleteDoc,doc,setDoc,query,where } from "firebase/firestore";
import { db } from "../../core/firebase";
import { ARTEFATOS_DATA,CLASSES,SHEET_COLORS } from "../../data/gameData";
import { SheetFull,newSheet } from "./SheetComponents";
import { visibleSheets } from '../../adventure/visitorAccess.mjs';
import { col, docIn } from '../../core/campaign';
import SenhasDasFichas from './SenhasDasFichas.jsx';
import { conferirSenha, temSenha } from './senhaDaFicha.mjs';
import Icone from '../../core/Icone.jsx';
class SheetRenderBoundary extends Component {
  constructor(props){super(props);this.state={error:null};}
  static getDerivedStateFromError(error){return {error};}
  componentDidCatch(error,info){console.error('Erro ao abrir ficha:',error,info);}
  render(){
    if(this.state.error)return <div role="alert" style={{maxWidth:760,margin:'24px auto',padding:22,border:'1px solid rgba(232,25,60,.45)',borderRadius:12,background:'rgba(40,8,18,.72)',color:'#F2D6DC',fontFamily:'Cinzel,serif'}}><strong style={{display:'block',marginBottom:8}}>Não foi possível carregar esta ficha.</strong><span style={{fontSize:12,color:'#D9B9C0',fontFamily:'Crimson Text,serif'}}>{String(this.state.error?.message||this.state.error)}</span><div><button onClick={()=>this.setState({error:null})} style={{marginTop:12,padding:'7px 12px',borderRadius:6,border:'1px solid rgba(232,25,60,.4)',background:'rgba(232,25,60,.1)',color:'#F2D6DC',cursor:'pointer'}}>Tentar novamente</button></div></div>;
    return this.props.children;
  }
}

function SheetsSection({masterMode,playerSheetId,access,visitorId=''}){
  const[sheets,setSheets]=useState([]);const[loaded,setLoaded]=useState(false);const[activeId,setActiveId]=useState(null);
  const[customAbilities,setCustomAbilities]=useState({});
  const[unlockedIds,setUnlockedIds]=useState({});
  const[pwInput,setPwInput]=useState('');const[pwTarget,setPwTarget]=useState(null);const[pwError,setPwError]=useState(false);
  const[enemies,setEnemies]=useState([]);
  const [artefatosUnlockedState, setArtefatosUnlockedState] = useState({});
  const [artefatosHabsState, setArtefatosHabsState] = useState({});
  const saveTimeout=useRef({});

  useEffect(()=>{
    const scopedVisitor=visitorId||(access?.role==='visitor'?access.visitorId:'');
    const ref=scopedVisitor?query(col('sheets'),where('visitorId','==',String(scopedVisitor))):col('sheets');
    const u1=onSnapshot(ref,snap=>{const all=visibleSheets(snap.docs.map(d=>({id:d.id,...d.data()})),access,masterMode);const data=visitorId||access?.role==='visitor'?all:!masterMode&&playerSheetId?all.filter(s=>String(s.id)===String(playerSheetId)):all.filter(sheet=>!sheet.visitorId);setSheets(data);setLoaded(true);},()=>setLoaded(true));
    const u2=onSnapshot(docIn('config','customAbilities'),snap=>{if(snap.exists())setCustomAbilities(snap.data()||{});});
    const u3=onSnapshot(col('enemies'),snap=>{setEnemies(snap.docs.map(d=>({id:d.id,...d.data()})));});
    const u4=onSnapshot(docIn('config','artefatos'),snap=>{if(snap.exists())setArtefatosUnlockedState(snap.data().unlocked||{});});
    const u5=onSnapshot(docIn('config','artefatos_habilidades'),snap=>{if(snap.exists())setArtefatosHabsState(snap.data()||{});});
    return()=>{u1();u2();u3();u4();u5();};
  },[masterMode,playerSheetId,access?.role,access?.visitorId,visitorId]);

  const revealedArtefatos = ARTEFATOS_DATA.filter(a => artefatosUnlockedState[a.id]);

  /*
    GRAVA SO O QUE MUDOU.

    Este caminho mandava o documento inteiro, montado de um retrato do
    onSnapshot. Com 900ms de espera, da tempo de outra pessoa mudar
    outro campo -- e a gravacao inteira o apaga. O caso concreto: o
    Mestre mexe no HP pelo mapa enquanto o jogador corrige a pericia
    aqui; um dos dois perde o que escreveu, em silencio.

    O remedio ja existia em camposQueMudaram.mjs e tinha sido aplicado
    so no mapa. Esta e a segunda das tres portas.
  */
  const patchesDaFicha = useRef({});
  const saveSheet = (id, patch) => {
    const chave = String(id);
    patchesDaFicha.current[chave] = juntarPatches(patchesDaFicha.current[chave], patch);
    clearTimeout(saveTimeout.current[chave]);
    saveTimeout.current[chave] = setTimeout(async () => {
      const aMandar = patchesDaFicha.current[chave];
      delete patchesDaFicha.current[chave];
      if (!aMandar || !Object.keys(aMandar).length) return;
      try { await setDoc(docIn('sheets', chave), aMandar, { merge: true }); } catch (e) { console.error(e); }
    }, 900);
  };
  const add=()=>{if(sheets.length>=15)return;const s=newSheet(Date.now());setDoc(docIn('sheets',String(s.id)),s);setActiveId(String(s.id));setUnlockedIds(prev=>({...prev,[String(s.id)]:true}));};
  const upd=(id,data)=>{if(data===null){if(!masterMode)return;deleteDoc(docIn('sheets',String(id)));setActiveId(null);return;}const current=sheets.find(s=>String(s.id)===String(id));const safeData=!masterMode&&current?{...data,classe:current.classe,audience:current.audience||'player',visitorId:current.visitorId||''}:data;setSheets(prev=>prev.map(s=>s.id===id?safeData:s));const patch=camposQueMudaram(current,safeData);if(Object.keys(patch).length)saveSheet(id,patch);};
  const saveCustom=async(sheetId,abilities)=>{if(!masterMode)throw new Error('Apenas o Mestre pode editar habilidades.');await setDoc(docIn('config','customAbilities'),{[String(sheetId)]:abilities},{merge:true});};

  const handleTabClick = (s) => {
    const sid = String(s.id);
    if (activeId === sid) { setActiveId(null); return; }
    if (masterMode || access?.role==='visitor' || (playerSheetId && String(playerSheetId) === sid) || !temSenha(s) || unlockedIds[sid]) { setActiveId(sid); return; }
    setPwTarget(sid); setPwInput(''); setPwError(false);
  };

  // Agora é assíncrona porque conferir virou calcular um resumo. A ficha de
  // mesa antiga, com o texto puro, continua aceita — recusá-la trancaria
  // jogadores para fora no meio de uma sessão.
  const tryPassword = async () => {
    const s = sheets.find(x => String(x.id) === pwTarget);
    if (s && await conferirSenha(s, pwInput)) {
      setUnlockedIds(prev=>({...prev,[pwTarget]:true}));
      setActiveId(pwTarget);
      setPwTarget(null); setPwInput('');
    } else {
      setPwError(true); setPwInput('');
      setTimeout(()=>setPwError(false),600);
    }
  };

  const activeSheet=sheets.find(s=>String(s.id)===activeId);
  return(
    <div style={{'--class-color':SHEET_COLORS[activeSheet?.classe]||CLASSES.find(c=>c.id===activeSheet?.classe)?.color||'#a855f7',maxWidth:1360,margin:'0 auto',padding:'20px 14px 80px'}}>
      <div style={{textAlign:'center',marginBottom:20}}>
        <div style={{fontSize:11,letterSpacing:'0.4em',color:'#837592',fontFamily:'Cinzel,serif',marginBottom:10,textTransform:'uppercase'}}>Os Portadores do Destino</div>
        <h2 style={{fontFamily:'Cinzel Decorative,serif',fontSize:22,color:'#E8D8C0',fontWeight:700,margin:0}}>{visitorId||access?.role==='visitor'?'Personagens do visitante':'Fichas dos Personagens'}</h2>
        <div style={{fontSize:11,color:'#867590',marginTop:6,fontFamily:'Cinzel,serif'}}><Icone nome="marca" tamanho={12}/> Selecione uma ficha · Sincronizado em tempo real</div>
        <div style={{width:60,height:1,background:'linear-gradient(90deg,transparent,rgba(30,200,255,0.6),transparent)',margin:'12px auto 0'}}/>
      </div>
      {!loaded&&<div style={{textAlign:'center',color:'#5A5070',fontFamily:'Cinzel,serif',fontSize:13,padding:40}}>Conectando ao cosmos...</div>}

      {/* As senhas das fichas, só para o Mestre. Fica acima da lista porque
          é tela de preparação: ele abre, define as cinco e não volta mais. */}
      {masterMode && loaded && (
        <SenhasDasFichas
          fichas={sheets}
          aoGravar={(id, campos) => setDoc(docIn('sheets', String(id)), campos, { merge: true })}
        />
      )}
      
      {pwTarget && (
        <div style={{position:'fixed',inset:0,zIndex:9980,background:'rgba(0,0,0,0.85)',display:'flex',alignItems:'center',justifyContent:'center',backdropFilter:'none'}} onClick={()=>setPwTarget(null)}>
          <div onClick={e=>e.stopPropagation()} style={{background:'rgba(10,12,28,0.98)',border:'1px solid rgba(168,85,247,0.4)',borderRadius:16,padding:28,width:300,textAlign:'center',boxShadow:'0 10px 40px rgba(0,0,0,0.8)'}}>
            <div style={{fontSize:32,marginBottom:12}}>🔒</div>
            <div style={{fontFamily:'Cinzel Decorative,serif',fontSize:16,color:'#C8A8E8',marginBottom:6}}>Ficha Protegida</div>
            <div style={{fontSize:12,color:'#5A5070',fontFamily:'Cinzel,serif',marginBottom:18}}>Digite a senha para acessar esta ficha.</div>
            <input type="password" value={pwInput} onChange={e=>setPwInput(e.target.value)} onKeyDown={e=>e.key==='Enter'&&tryPassword()} placeholder="Senha..." autoFocus style={{width:'100%',textAlign:'center',marginBottom:12,fontSize:16,border:`1px solid ${pwError?'rgba(232,25,60,0.7)':'rgba(168,85,247,0.4)'}`,transition:'border-color 0.3s'}}/>
            {pwError&&<div style={{fontSize:12,color:'#E8193C',fontFamily:'Cinzel,serif',marginBottom:10}}>Senha incorreta.</div>}
            <div style={{display:'flex',gap:8}}>
              <button onClick={()=>setPwTarget(null)} style={{flex:1,padding:'9px',borderRadius:8,border:'1px solid rgba(255,255,255,0.1)',background:'transparent',color:'#5A5070',cursor:'pointer',fontFamily:'Cinzel,serif',fontSize:12}}>Cancelar</button>
              <button onClick={tryPassword} style={{flex:1,padding:'9px',borderRadius:8,border:'1px solid rgba(168,85,247,0.5)',background:'rgba(168,85,247,0.12)',color:'#C8A8E8',cursor:'pointer',fontFamily:'Cinzel,serif',fontSize:12,fontWeight:600}}>Entrar</button>
            </div>
          </div>
        </div>
      )}
      {loaded&&(<>
        <div style={{display:'flex',flexDirection:'column',gap:10,marginBottom:18}}>
        <div className={activeSheet?'sheet-portrait-selector':'codex-grid'} style={activeSheet?{display:'flex',gap:8,flexWrap:'wrap',justifyContent:'center',alignItems:'center'}:undefined}>
          {sheets.map(s=>{
            const cls=CLASSES.find(c=>c.id===s.classe)||CLASSES[0];
            const sc=SHEET_COLORS[s.classe]||cls.color;
            const isActive=String(s.id)===activeId;
            const hasPts=(s.attrPoints||0)>0;
            const locked=!masterMode&&access?.role!=='visitor'&&s.senha&&String(playerSheetId||'')!==String(s.id)&&!unlockedIds[String(s.id)];
            const hasCooldown=masterMode&&Object.values(s.cooldowns||{}).some(v=>v>0);
            if(!activeSheet)return <CodexCard key={s.id} name={s.nome} photo={s.foto} color={sc} category="Personagem" meta={cls.name+' · Nv '+(s.nivel||1)} badge={locked?'Protegida':undefined} description={hasPts?'Há pontos de atributo disponíveis.':'Atributos, recursos e habilidades da sua ficha.'} action="Abrir ficha" onClick={()=>handleTabClick(s)}/>;
            return(
              <button key={s.id} onClick={()=>handleTabClick(s)} title={s.nome||'Sem nome'} aria-label={s.nome||'Sem nome'} style={{
                flexShrink:0, width:54, height:54, borderRadius:'50%', padding:0,
                border:`2.5px solid ${isActive?sc:sc+'44'}`,
                background:'rgba(6,8,18,0.88)', backdropFilter:'none',
                boxShadow:isActive?`0 0 18px ${sc}88`:'0 2px 10px rgba(0,0,0,0.5)',
                cursor:'pointer', overflow:'hidden', transition:'all 0.2s', position:'relative',
                display:'flex',alignItems:'center',justifyContent:'center',
              }}>
                {s.foto
                  ?<img src={s.foto} alt="" style={{width:'100%',height:'100%',objectFit:'cover',filter:locked?'grayscale(70%)':'none'}} loading="lazy" decoding="async" />
                  :<span style={{fontSize:22}}>{locked?'🔒':cls.icon}</span>
                }
                {(hasPts||hasCooldown)&&(
                  <div style={{position:'absolute',top:2,right:2,display:'flex',flexDirection:'column',gap:2}}>
                    {hasPts&&<span style={{width:7,height:7,borderRadius:'50%',background:'#A855F7',boxShadow:'0 0 5px #A855F7',display:'block',animation:'pulse 1.5s ease-in-out infinite'}}/>}
                    {hasCooldown&&<span style={{width:7,height:7,borderRadius:'50%',background:'#E86420',boxShadow:'0 0 5px #E86420',display:'block',animation:'pulse 1.5s ease-in-out infinite'}}/>}
                  </div>
                )}
              </button>
            );
          })}
          {masterMode&&!visitorId&&sheets.length<15&&(
            <button onClick={add} title="Criar nova ficha" style={{flexShrink:0,height:44,borderRadius:10,padding:'0 15px',border:'1px dashed rgba(180,108,232,.48)',background:'rgba(180,108,232,.10)',color:'#D7B6F2',cursor:'pointer',fontSize:11,display:'flex',gap:7,alignItems:'center',justifyContent:'center',backdropFilter:'none',fontFamily:'Cinzel,serif'}}>＋ Criar Ficha</button>
          )}
        </div>
        {activeSheet&&<div style={{textAlign:'center',fontSize:12,color:'rgba(255,255,255,0.35)',fontFamily:'Cinzel,serif',letterSpacing:'0.06em'}}>{activeSheet.nome||'Sem nome'} · Nv {activeSheet.nivel||1}</div>}
      </div>
        {activeSheet
          ?<SheetRenderBoundary key={String(activeSheet.id)}><SheetFull
              sheet={activeSheet}
              onChange={d=>upd(activeSheet.id,d)}
              masterMode={masterMode}
              customAbilities={customAbilities[activeSheet.id] || []}
              onSaveCustomAbilities={(novas) => saveCustom(activeSheet.id, novas)}
              revealedArtefatos={revealedArtefatos}
              artefatosHabs={artefatosHabsState}
            /></SheetRenderBoundary>
          :<div style={{textAlign:'center',padding:44,border:'1px dashed rgba(255,255,255,0.06)',borderRadius:14}}><div style={{fontSize:32,marginBottom:10,opacity:0.2}}>📋</div><div style={{fontFamily:'Cinzel,serif',fontSize:13,color:'#867498'}}>Selecione um personagem acima para ver sua ficha.</div></div>
        }
      </>)}
    </div>
  );
}

const ENEMY_COLOR='#FF4444';
const ENEMY_GLOW='rgba(255,68,68,0.18)';
const newEnemySkill=()=>({id:Date.now()+Math.random(),nome:'',descricao:'',dano:'',custo:0,cooldown:'—',tipoHab:'normal'});
const ENEMY_PERIGO_LEVELS=['Baixo','Médio','Alto','Extremo'];
const ENEMY_PERIGO_COLORS={'Baixo':'#4ADE80','Médio':'#E8A020','Alto':'#FF6B35','Extremo':'#E8193C'};
const newEnemy=id=>({id,nome:'',tipo:'',nivel:1,perigo:'Médio',hp:10,hp_bonus:0,vigos:10,alcance:'',forca:0,agilidade:0,durabilidade:0,inteligencia:0,percepcao:0,sorte:0,foto:'',habilidades:[newEnemySkill()],notas:'',status:{}});


export default SheetsSection;
