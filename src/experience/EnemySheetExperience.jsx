import AbilityTypeBadge from './AbilityTypeBadge';
import { camposQueMudaram, juntarPatches } from '../features/sheets/camposQueMudaram.mjs';
import {
  comSobrescrito, desvincularDoBestiario, estadoDoLimite, inimigoResolvido,
  LIMITE_DE_INIMIGOS, vincularAoBestiario,
} from '../features/inimigos/reaproveitarInimigo.mjs';
import { useEffect, useRef, useState } from 'react';
import { collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../core/firebase';
import { compressImage } from '../core/media';
import { RestrictedAccess, hpColor } from '../core/ui';
import { ARTEFATOS_DATA, ATTRS, CLASSES, SHEET_COLORS } from '../data/gameData';
import { AttrDots, StatusPanel, ArtefatoFichaPanel } from '../features/sheets/SheetComponents';
import { col, docIn } from '../core/campaign';
import './ameaca.css';

const ENEMY_DEFAULT = '#FF4F65';
const DANGER_COLORS = { Baixo:'#4ADE80', Médio:'#E8A020', Alto:'#FF6B35', Extremo:'#E8193C' };
const DANGER_LEVELS = ['Baixo','Médio','Alto','Extremo'];
const DANGER_WORDS = {
  Baixo:'Pouco provável que resista a um grupo preparado.',
  Médio:'Capaz de ferir quem subestimar.',
  Alto:'Vai cobrar um preço. Entre com um plano.',
  Extremo:'Uma ameaça de verdade. Alguém pode não voltar.',
};

/** O nível de ameaça lido de relance: degraus acesos e uma frase de aviso. */
function ThreatMeter({ level }) {
  const index = Math.max(0, DANGER_LEVELS.indexOf(level || 'Médio'));
  return (
    <div className="enemy-threat" data-threat={DANGER_LEVELS[index]}>
      <div className="enemy-threat-head">
        <small>Ameaça</small>
        <b>{DANGER_LEVELS[index]}</b>
      </div>
      <div className="enemy-threat-steps" role="img" aria-label={`Ameaça ${DANGER_LEVELS[index]}, ${index + 1} de ${DANGER_LEVELS.length}`}>
        {DANGER_LEVELS.map((step, position) => (
          <i key={step} className={position <= index ? 'is-on' : ''} />
        ))}
      </div>
      <p>{DANGER_WORDS[DANGER_LEVELS[index]]}</p>
    </div>
  );
}

const makeAbility = () => ({
  id:`enemy_ab_${Date.now()}_${Math.random().toString(36).slice(2,6)}`,
  nome:'', descricao:'', dano:'', custo:0, cooldown:'—', tipoHab:'normal', aliadoRequerido:'', amplificacao:'',
});

const makeEnemy = id => ({
  id,
  nome:'', tipo:'', classe:'', nivel:1, perigo:'Médio',
  hp:10, hp_max:10, hp_bonus:0, vigos:10, vigos_max:10, alcance:'',
  forca:0, agilidade:0, durabilidade:0, inteligencia:0, percepcao:0, sorte:0,
  foto:'', habilidades:[], cooldowns:{}, notas:'', lore:'', status:{},
});

const classFor = enemy => CLASSES.find(c => c.id === enemy?.classe) || null;
const enemyColor = enemy => {
  const cls = classFor(enemy);
  if (!cls) return DANGER_COLORS[enemy?.perigo] || ENEMY_DEFAULT;
  return SHEET_COLORS[cls.id] || cls.color || ENEMY_DEFAULT;
};
const maxHpFor = enemy => Math.max(1, Number(enemy?.hp_max ?? Math.max(10, Number(enemy?.hp || 10))) + Math.max(0, Number(enemy?.hp_bonus || 0)));
const maxVigosFor = enemy => Math.max(0, Math.min(10, Number(enemy?.vigos_max ?? 10)));
const currentVigosFor = enemy => Math.max(0, Math.min(maxVigosFor(enemy), Number(enemy?.vigos ?? maxVigosFor(enemy))));
const parseCooldown = value => {
  const text = String(value || '').toLowerCase();
  if (!text || text === '—' || text === '-') return 0;
  if (text.includes('combate')) return 99;
  const n = Number((text.match(/\d+/) || [0])[0]);
  return Number.isFinite(n) ? n : 0;
};

function mergedAbilities(enemy) {
  const cls = classFor(enemy);
  const classNormal = (cls?.normal || []).map((a,i) => ({
    ...a, id:`class_${cls.id}_normal_${i}`, nome:a.name, custo:Number(a.cost || 0), tipoHab:'normal', source:'classe',
  }));
  const classSpecial = (cls?.specials || []).filter(a => Number(a.req || 1) <= Number(enemy?.nivel || 1)).map((a,i) => ({
    ...a, id:`class_${cls.id}_special_${i}`, nome:a.name, custo:Number(a.cost || 0), tipoHab:'especial', source:'classe',
  }));
  const custom = (enemy?.habilidades || []).map(a => ({ ...a, source:'custom' }));
  return [...classNormal, ...classSpecial, ...custom];
}

function EnemyIcon({ enemy, active, onClick }) {
  const color = enemyColor(enemy);
  const cls = classFor(enemy);
  return (
    <button className={`enemy-icon-button ${active ? 'active' : ''}`} style={{'--enemy-color':color}} onClick={onClick} title={enemy.nome || 'Inimigo'}>
      {enemy.foto ? <img src={enemy.foto} alt="" loading="lazy" decoding="async" /> : <span>{cls?.icon || '💀'}</span>}
    </button>
  );
}

function NumberControl({ value, min=0, max=999, onChange, color=ENEMY_DEFAULT }) {
  const n = Number(value || 0);
  return (
    <div style={{display:'flex',alignItems:'center',gap:6}}>
      <button onClick={()=>onChange(Math.max(min,n-1))} style={{width:28,height:28,padding:0,borderRadius:7,border:`1px solid ${color}44`,background:`${color}0d`,color,cursor:'pointer'}}>−</button>
      <input type="number" value={n} min={min} max={max} onChange={e=>onChange(Math.max(min,Math.min(max,Number(e.target.value)||0)))} style={{width:60,textAlign:'center'}}/>
      <button onClick={()=>onChange(Math.min(max,n+1))} style={{width:28,height:28,padding:0,borderRadius:7,border:`1px solid ${color}44`,background:`${color}0d`,color,cursor:'pointer'}}>+</button>
    </div>
  );
}

function AbilityCard({ enemy, ability, onChange, onDelete }) {
  const color = ability.tipoHab === 'combinada' ? '#FFE58A' : ability.tipoHab === 'especial' ? '#A855F7' : ability.tipoHab === 'passiva' ? '#E8A020' : enemyColor(enemy);
  const cooldowns = enemy.cooldowns || {};
  const key = String(ability.id || ability.nome);
  const cd = Number(cooldowns[key] || 0);
  const cost = Number(ability.custo ?? ability.cost ?? 0);
  const passive = ability.tipoHab === 'passiva';
  const canUse = !passive && cd <= 0 && currentVigosFor(enemy) >= cost;
  const useAbility = () => {
    if (!canUse) return;
    const turns = parseCooldown(ability.cooldown);
    onChange({
      ...enemy,
      vigos:Math.max(0,currentVigosFor(enemy)-cost),
      cooldowns:{...cooldowns,...(turns>0?{[key]:turns}:{})},
    });
  };
  const updateCooldown = next => onChange({...enemy,cooldowns:{...cooldowns,[key]:Math.max(0,next)}});
  return (
    <div className="enemy-ability-card" style={{'--ability-color':color}}>
      <header>
        <AbilityTypeBadge ability={ability}/>
        <b>{ability.nome || ability.name || 'Habilidade'}</b>
        <small>{ability.source === 'classe' ? 'CLASSE' : 'PRÓPRIA'}</small>
      </header>
      <small>{ability.dano ? `Dano/Efeito: ${ability.dano}` : ''}{ability.dano && cost ? ' · ' : ''}{cost ? `${cost} VC` : passive ? 'Passiva' : '0 VC'}{ability.cooldown && ability.cooldown !== '—' ? ` · CD ${ability.cooldown}` : ''}</small>
      {(ability.descricao || ability.desc) && <p>{ability.descricao || ability.desc}</p>}
      {ability.tipoHab==='combinada'&&<div className="enemy-combined-note"><b>✧ ATAQUE COMBINADO</b><span>Aliado necessário: {ability.aliadoRequerido||'a definir'}</span><span>Amplificação: {ability.amplificacao||'a definir'}</span><small>O aliado participante consome 1 VC.</small></div>}
      <div className="enemy-ability-actions">
        {!passive && <button disabled={!canUse} onClick={useAbility} style={{border:`1px solid ${color}55`,background:`${color}12`,color:canUse?color:'#5e555f',cursor:canUse?'pointer':'not-allowed'}}>{cd>0?(cd>=90?'USADO':`CD ${cd}`):`Usar · ${cost} VC`}</button>}
        {!passive && cd>0 && <button onClick={()=>updateCooldown(cd>=90?0:cd-1)} style={{border:'1px solid rgba(255,255,255,.1)',background:'rgba(255,255,255,.025)',color:'#8b7b88',cursor:'pointer'}}>{cd>=90?'Resetar':'−1 CD'}</button>}
        {ability.source === 'custom' && <button onClick={onDelete} style={{marginLeft:'auto',border:'1px solid rgba(232,25,60,.25)',background:'rgba(232,25,60,.07)',color:'#db6678',cursor:'pointer'}}>Excluir</button>}
      </div>
    </div>
  );
}

function AbilityEditor({ enemy, onChange }) {
  const [form,setForm] = useState(makeAbility());
  const save = () => {
    if (!form.nome.trim()) return;
    onChange({...enemy,habilidades:[...(enemy.habilidades || []),{...form,id:form.id || `enemy_ab_${Date.now()}`}]});
    setForm(makeAbility());
  };
  return (
    <div className="enemy-sheet-panel" style={{'--enemy-color':enemyColor(enemy),marginTop:12}}>
      <h4>✦ Criar habilidade própria</h4>
      <div className="enemy-form-grid">
        <div className="enemy-form-field"><label>Nome</label><input value={form.nome} onChange={e=>setForm(f=>({...f,nome:e.target.value}))} placeholder="Ex: Corte Abissal"/></div>
        <div className="enemy-form-field"><label>Tipo</label><select value={form.tipoHab} onChange={e=>setForm(f=>({...f,tipoHab:e.target.value}))}><option value="normal">Normal</option><option value="especial">Especial</option><option value="passiva">Passiva</option><option value="combinada">✧ Combinada</option></select></div>
        {form.tipoHab==='combinada'&&<div className="enemy-form-field wide enemy-combined-fields"><b>✧ HABILIDADE SUPREMA · COMBINADA</b><label>Aliado / condição necessária<input value={form.aliadoRequerido||''} onChange={e=>setForm(f=>({...f,aliadoRequerido:e.target.value}))} placeholder="Ex.: outro inimigo aliado"/></label><label>Amplificação<input value={form.amplificacao||''} onChange={e=>setForm(f=>({...f,amplificacao:e.target.value}))} placeholder="Ex.: dano dobrado ou +2 de dano"/></label><small>O aliado participante consome 1 VC.</small></div>}
        <div className="enemy-form-field"><label>Dano / efeito</label><input value={form.dano} onChange={e=>setForm(f=>({...f,dano:e.target.value}))} placeholder="Ex: 1D8 + Força"/></div>
        <div className="enemy-form-field"><label>Custo VC</label><input type="number" min="0" max="10" value={form.custo} onChange={e=>setForm(f=>({...f,custo:Math.max(0,Math.min(10,Number(e.target.value)||0))}))}/></div>
        <div className="enemy-form-field"><label>Cooldown</label><input value={form.cooldown} onChange={e=>setForm(f=>({...f,cooldown:e.target.value}))} placeholder="Ex: 3 rodadas"/></div>
        <div className="enemy-form-field wide"><label>Descrição</label><textarea rows="3" value={form.descricao} onChange={e=>setForm(f=>({...f,descricao:e.target.value}))} placeholder="Efeito, alcance, condição e detalhes..."/></div>
      </div>
      <button onClick={save} disabled={!form.nome.trim()} style={{marginTop:10,padding:'8px 13px',borderRadius:7,border:`1px solid ${enemyColor(enemy)}55`,background:`${enemyColor(enemy)}12`,color:form.nome.trim()?enemyColor(enemy):'#5b5059',cursor:form.nome.trim()?'pointer':'not-allowed',fontFamily:'Cinzel,serif',fontSize:9}}>✦ Adicionar habilidade</button>
    </div>
  );
}

/**
 * A faixa do vínculo com o bestiário.
 *
 * Um campo só no documento, `bestiarioId`. Nome, tipo, nível e foto
 * passam a vir da criatura catalogada em vez de serem digitados de novo
 * aqui — e a foto, que é base64 dentro do documento, para de ser
 * guardada duas vezes. Ficha sem o campo continua como sempre foi.
 */
function VinculoBestiario({ enemy, criatura, lista, aoPedirLista, aoVincular, aoSoltar, color }) {
  const [abrindo,setAbrindo] = useState(false);
  const vinculado = Boolean(enemy.bestiarioId);
  if (vinculado) {
    return (
      <div className="enemy-form-field wide">
        <label>Vínculo com o bestiário</label>
        <div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap',padding:'7px 10px',borderRadius:7,border:`1px solid ${color}33`,background:`${color}0b`}}>
          <span style={{font:'9px Cinzel,serif',color}}>✦ {criatura?.nome || 'Criatura do bestiário'}</span>
          <small style={{font:'9px Crimson Text,serif',color:'#786a76'}}>
            {criatura ? 'Nome, tipo, nível e foto acompanham o bestiário.' : 'Criatura ainda carregando ou não encontrada. A ficha segue mostrando o que tem.'}
          </small>
          <button type="button" onClick={aoSoltar} style={{marginLeft:'auto',padding:'4px 9px',borderRadius:6,border:'1px solid rgba(255,255,255,.12)',background:'rgba(255,255,255,.03)',color:'#8b7b88',cursor:'pointer',font:'8px Cinzel,serif'}}>Soltar do bestiário</button>
        </div>
      </div>
    );
  }
  return (
    <div className="enemy-form-field wide">
      <label>Vínculo com o bestiário</label>
      {!abrindo
        ? <button type="button" onClick={()=>{setAbrindo(true);aoPedirLista();}} style={{padding:'7px 11px',borderRadius:7,border:`1px solid ${color}44`,background:`${color}0d`,color,cursor:'pointer',font:'9px Cinzel,serif'}}>✦ Vincular a uma criatura catalogada</button>
        : <select
            defaultValue=""
            onChange={e=>{const escolhida=(lista||[]).find(c=>String(c.id)===e.target.value);if(escolhida)aoVincular(escolhida);}}
          >
            <option value="">{lista ? 'Escolha a criatura...' : 'Abrindo o tomo...'}</option>
            {(lista||[]).map(c=><option key={c.id} value={String(c.id)}>{c.nome || 'Criatura sem nome'}{c.tipo?` · ${c.tipo}`:''}</option>)}
          </select>}
      <small style={{font:'9px Crimson Text,serif',color:'#786a76',display:'block',marginTop:5}}>Vinculada, a ficha deixa de guardar nome, tipo, nível e foto próprios — e para de pagar a imagem duas vezes.</small>
    </div>
  );
}

/** Campo que está vindo do bestiário: aparece em vez do formulário, com
    um atalho para o Mestre divergir só nesta ficha quando precisar. */
function CampoHerdado({ rotulo, valor, color, aoEditar, largo=false }) {
  return (
    <div className={largo ? 'enemy-form-field wide' : 'enemy-form-field'}>
      <label>{rotulo}</label>
      <div style={{display:'flex',alignItems:'center',gap:7,padding:'6px 9px',borderRadius:7,border:`1px dashed ${color}33`,background:'rgba(255,255,255,.015)'}}>
        <span style={{font:'11px Crimson Text,serif',color:'#C8B8A0',flex:1,minWidth:0,overflow:'hidden',textOverflow:'ellipsis'}}>{String(valor ?? '—') || '—'}</span>
        <small style={{font:'7px Cinzel,serif',letterSpacing:'.12em',color:`${color}99`}}>BESTIÁRIO</small>
        <button type="button" title="Editar só nesta ficha" onClick={aoEditar} style={{padding:'2px 7px',borderRadius:5,border:'1px solid rgba(255,255,255,.12)',background:'rgba(255,255,255,.03)',color:'#8b7b88',cursor:'pointer',font:'7px Cinzel,serif'}}>Editar aqui</button>
      </div>
    </div>
  );
}

function EnemySheet({ enemy, onChange, onDelete, revealedArtefatos, artefatosHabs, criatura, listaBestiario, aoPedirListaBestiario }) {
  const [tab,setTab] = useState('geral');
  const photoRef = useRef(null);
  const color = enemyColor(enemy);
  const cls = classFor(enemy);
  /* `visao` é só para DESENHAR. O que se grava é sempre `enemy` cru: se a
     visão resolvida fosse salva, o nome e a foto da criatura voltariam
     para dentro do documento do inimigo na primeira edição, e a
     duplicação que o vínculo acabou voltaria pela porta dos fundos. */
  const visao = inimigoResolvido(enemy, criatura) || enemy;
  const herdados = new Set(visao.camposHerdados || []);
  const maxHp = maxHpFor(enemy);
  const hp = Math.max(0,Math.min(maxHp,Number(enemy.hp || 0)));
  const maxVigos = maxVigosFor(enemy);
  const currentVigos = currentVigosFor(enemy);
  const abilities = mergedAbilities(enemy);
  const f = (k,v) => onChange({...enemy,[k]:v});
  /* Editar um campo herdado é um ato explícito: o valor passa a ser desta
     ficha e `sobrescritos` registra que ele não segue mais o bestiário. */
  const fCampo = (k,v) => (herdados.has(k) ? onChange(comSobrescrito(enemy,k,v)) : f(k,v));
  const assumirCampo = k => onChange(comSobrescrito(enemy,k,visao[k]));

  const handlePhoto = e => {
    const file=e.target.files?.[0]; if(!file) return;
    const reader=new FileReader();
    reader.onload=async ev=>fCampo('foto',await compressImage(ev.target.result,1000,1000,.8));
    reader.readAsDataURL(file); e.target.value='';
  };
  const setBaseHp = value => {
    const base=Math.max(1,Number(value)||1);
    const nextMax=base+Math.max(0,Number(enemy.hp_bonus||0));
    onChange({...enemy,hp_max:base,hp:Math.min(Number(enemy.hp||0),nextMax)});
  };
  const setBonusHp = value => {
    const bonus=Math.max(0,Number(value)||0);
    const nextMax=Math.max(1,Number(enemy.hp_max??10))+bonus;
    onChange({...enemy,hp_bonus:bonus,hp:Math.min(Number(enemy.hp||0),nextMax)});
  };
  const setMaxVigos = value => {
    const max=Math.max(0,Math.min(10,Number(value)||0));
    onChange({...enemy,vigos_max:max,vigos:Math.min(currentVigos,max)});
  };
  const setClass = value => {
    const nextClass=CLASSES.find(c=>c.id===value);
    onChange({...enemy,classe:value,alcance:enemy.alcance || nextClass?.alcance || ''});
  };
  const deleteAbility = id => onChange({...enemy,habilidades:(enemy.habilidades||[]).filter(a=>String(a.id)!==String(id))});

  return (
    <div className="enemy-sheet-shell" data-threat={enemy.perigo||'Médio'} style={{'--enemy-color':color}}>
      <div className="enemy-sheet-accent"/>
      <div className="enemy-sheet-header">
        <button className="enemy-sheet-avatar" onClick={()=>photoRef.current?.click()} title="Trocar imagem">
          {visao.foto?<img src={visao.foto} alt="" loading="lazy" decoding="async" />:<span>{cls?.icon || '💀'}</span>}
        </button>
        <input ref={photoRef} type="file" accept="image/*" onChange={handlePhoto} style={{display:'none'}}/>
        <div className="enemy-sheet-title"><h3>{visao.nome || 'Inimigo sem nome'}</h3><p>{cls ? `${cls.icon} ${cls.name}` : '◌ Sem classe'} · Nv {visao.nivel || 1}{visao.tipo?` · ${visao.tipo}`:''}</p></div>
        <ThreatMeter level={enemy.perigo}/>
        <div className="enemy-sheet-meta"><span>{abilities.length} habilidades</span><span>{hp}/{maxHp} HP</span><span style={{color}}>{currentVigos}/{maxVigos} VC</span></div>
      </div>
      <div className="enemy-sheet-tabs">
        {[['geral','◈ Visão Geral'],['combate','⚔ Combate & Habilidades'],['lore','✦ Lore & Inventário']].map(([id,label])=><button key={id} className={tab===id?'active':''} onClick={()=>setTab(id)}>{label}</button>)}
      </div>
      <div className="enemy-sheet-body">
        {tab==='geral'&&<div className="enemy-sheet-grid">
          <section className="enemy-sheet-panel" style={{'--enemy-color':color}}>
            <h4>Identidade & origem</h4>
            <div className="enemy-form-grid">
              <VinculoBestiario
                enemy={enemy} criatura={criatura} lista={listaBestiario} color={color}
                aoPedirLista={aoPedirListaBestiario}
                aoVincular={escolhida=>onChange(vincularAoBestiario(enemy,escolhida))}
                aoSoltar={()=>onChange(desvincularDoBestiario(enemy,criatura))}
              />
              {herdados.has('nome')
                ? <CampoHerdado rotulo="Nome" valor={visao.nome} color={color} largo aoEditar={()=>assumirCampo('nome')}/>
                : <div className="enemy-form-field wide"><label>Nome</label><input value={enemy.nome||''} onChange={e=>f('nome',e.target.value)} placeholder="Nome do inimigo"/></div>}
              {herdados.has('tipo')
                ? <CampoHerdado rotulo="Tipo / origem" valor={visao.tipo} color={color} aoEditar={()=>assumirCampo('tipo')}/>
                : <div className="enemy-form-field"><label>Tipo / origem</label><input value={enemy.tipo||''} onChange={e=>f('tipo',e.target.value)} placeholder="Humano, entidade..."/></div>}
              {herdados.has('nivel')
                ? <CampoHerdado rotulo="Nível" valor={visao.nivel} color={color} aoEditar={()=>assumirCampo('nivel')}/>
                : <div className="enemy-form-field"><label>Nível</label><input type="number" min="1" max="30" value={enemy.nivel||1} onChange={e=>f('nivel',Math.max(1,Math.min(30,Number(e.target.value)||1)))}/></div>}
              <div className="enemy-form-field wide"><label>Classe</label><select value={enemy.classe||''} onChange={e=>setClass(e.target.value)}><option value="">◌ Sem classe · habilidades próprias</option>{CLASSES.map(c=><option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}</select></div>
              <div className="enemy-form-field"><label>Perigo</label><select value={enemy.perigo||'Médio'} onChange={e=>f('perigo',e.target.value)}>{DANGER_LEVELS.map(x=><option key={x} value={x}>{x}</option>)}</select></div>
              <div className="enemy-form-field"><label>Alcance</label><input value={enemy.alcance||''} onChange={e=>f('alcance',e.target.value)} placeholder={cls?.alcance||'Ex: 3m'}/></div>
            </div>
            {cls&&<div className="enemy-class-note"><b style={{color}}>{cls.passive?.name || cls.name}</b><br/>{cls.passive?.desc || cls.role || 'Classe vinculada à ficha.'}</div>}
          </section>
          <section className="enemy-sheet-panel" style={{'--enemy-color':color}}>
            <h4>Vida & recursos</h4>
            <div className="enemy-hp-box">
              <div style={{font:'8px Cinzel,serif',letterSpacing:'.18em',color:'#8b6068'}}>PONTOS DE VIDA</div>
              <div className="enemy-hp-controls"><button onClick={()=>f('hp',Math.max(0,hp-1))} style={{border:'1px solid rgba(232,25,60,.35)',background:'rgba(232,25,60,.1)',color:'#E8193C'}}>−</button><div className="enemy-hp-value" style={{color:hpColor(hp,maxHp)}}>{hp}</div><button onClick={()=>f('hp',Math.min(maxHp,hp+1))} style={{border:'1px solid rgba(74,222,128,.35)',background:'rgba(74,222,128,.1)',color:'#4ADE80'}}>+</button></div>
              <div className="enemy-hp-track"><i style={{width:`${Math.min(100,(hp/maxHp)*100)}%`,background:hpColor(hp,maxHp)}}/></div>
              <div className="enemy-hp-quick" style={{display:'flex',gap:5,justifyContent:'center',flexWrap:'wrap',marginTop:10}}>{[-15,-10,-5].map(v=><button key={v} onClick={()=>f('hp',Math.max(0,hp+v))} style={{padding:'4px 9px',borderRadius:6,border:'1px solid rgba(232,25,60,.3)',background:'rgba(232,25,60,.09)',color:'#E8193C',cursor:'pointer',fontWeight:700}}>{v}</button>)}{[5,10,15].map(v=><button key={v} onClick={()=>f('hp',Math.min(maxHp,hp+v))} style={{padding:'4px 9px',borderRadius:6,border:'1px solid rgba(74,222,128,.3)',background:'rgba(74,222,128,.09)',color:'#4ADE80',cursor:'pointer',fontWeight:700}}>+{v}</button>)}</div>
            </div>
            <div className="enemy-form-grid" style={{marginTop:11}}>
              <div className="enemy-form-field"><label>HP base máximo</label><NumberControl value={enemy.hp_max??10} min={1} max={999} onChange={setBaseHp} color="#E8193C"/></div>
              <div className="enemy-form-field"><label>HP bônus</label><NumberControl value={enemy.hp_bonus||0} min={0} max={999} onChange={setBonusHp} color="#4ADE80"/></div>
              <div className="enemy-form-field"><label>VC máximo · limite 10</label><NumberControl value={maxVigos} min={0} max={10} onChange={setMaxVigos} color={color}/></div>
              <div className="enemy-form-field wide enemy-vigor-dots-player-style">
                <label>Vigor Cósmico · {currentVigos}/{maxVigos} VC</label>
                <div style={{display:'flex',gap:6,flexWrap:'wrap',alignItems:'center',marginTop:6}}>
                  {Array.from({length:maxVigos}).map((_,i)=><button key={i} type="button" onClick={()=>f('vigos',i<currentVigos?(i===currentVigos-1?0:i+1):i+1)} style={{width:22,height:22,borderRadius:'50%',border:'1.5px solid '+(i<currentVigos?color:'rgba(255,255,255,0.13)'),background:i<currentVigos?color+'33':'transparent',cursor:'pointer',transition:'all .2s',padding:0,boxShadow:i<currentVigos?'0 0 5px '+color+'55':'none',flexShrink:0}}>{i<currentVigos&&<span style={{display:'block',width:8,height:8,borderRadius:'50%',background:color,margin:'auto'}}/>}</button>)}
                  <button type="button" onClick={()=>f('vigos',maxVigos)} disabled={currentVigos===maxVigos} style={{marginLeft:4,padding:'4px 8px',borderRadius:6,border:'1px solid '+color+'33',background:color+'0b',color:currentVigos===maxVigos?'#554b55':color,cursor:currentVigos===maxVigos?'default':'pointer',font:'8px Cinzel,serif'}}>Restaurar</button>
                </div>
              </div>
            </div>
          </section>
          <section className="enemy-sheet-panel" style={{'--enemy-color':color}}>
            <h4>Atributos</h4>
            <div className="enemy-attrs">{ATTRS.map(a=>{const val=Number(enemy[a.key]||0);const bonus=Math.floor(val/2);return <div className="enemy-attr-row" key={a.key}><span style={{color:a.color}}>{a.label}</span><AttrDots value={val} color={a.color} onChange={v=>f(a.key,v)} masterMode={true}/><span className="enemy-attr-bonus" style={{color:bonus>0?a.color:'#4a424b'}}>{bonus>0?`+${bonus}`:'—'}</span></div>})}</div>
          </section>
          <section className="enemy-sheet-panel" style={{'--enemy-color':color}}><h4>Status ativos</h4><StatusPanel sheet={enemy} onChange={onChange}/></section>
        </div>}

        {tab==='combate'&&<>
          <div className="enemy-sheet-panel" style={{'--enemy-color':color,marginBottom:12}}>
            <h4>✦ Vigor Cósmico</h4>
            <div className="enemy-vigor-combat-dots" style={{display:'flex',gap:6,flexWrap:'wrap',alignItems:'center',marginBottom:9}}>
              {Array.from({length:maxVigos}).map((_,i)=><button key={i} type="button" onClick={()=>f('vigos',i<currentVigos?(i===currentVigos-1?0:i+1):i+1)} style={{width:22,height:22,borderRadius:'50%',border:'1.5px solid '+(i<currentVigos?color:'rgba(255,255,255,0.13)'),background:i<currentVigos?color+'33':'transparent',cursor:'pointer',transition:'all .2s',padding:0,boxShadow:i<currentVigos?'0 0 5px '+color+'55':'none'}}>{i<currentVigos&&<span style={{display:'block',width:8,height:8,borderRadius:'50%',background:color,margin:'auto'}}/>}</button>)}
            </div>
            <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8}}><span style={{font:'8px Cinzel,serif',color:'#736677'}}>{currentVigos} / {maxVigos} VC</span><button type="button" onClick={()=>f('vigos',maxVigos)} disabled={currentVigos===maxVigos} style={{padding:'5px 8px',borderRadius:7,border:'1px solid '+color+'33',background:color+'0a',color:currentVigos===maxVigos?'#554b55':color,font:'8px Cinzel,serif'}}>Restaurar</button></div>
            <div style={{font:'9px Crimson Text,serif',color:'#786a76',marginTop:8}}>As habilidades abaixo consomem automaticamente o custo indicado em VC. Quando o vigor for insuficiente, o uso fica bloqueado.</div>
          </div>
          <div className="enemy-sheet-panel" style={{'--enemy-color':color}}>
            <h4>⚔ Arsenal de combate</h4>
            {cls&&<div className="enemy-class-note" style={{margin:'0 0 10px'}}>A ficha herda as habilidades de <b style={{color}}>{cls.name}</b> compatíveis com o nível atual e continua aceitando habilidades próprias abaixo.</div>}
            {abilities.length?<div className="enemy-ability-grid">{abilities.map(a=><AbilityCard key={String(a.id)} enemy={enemy} ability={a} onChange={onChange} onDelete={()=>deleteAbility(a.id)}/>)}</div>:<div className="enemy-empty">Nenhuma habilidade cadastrada. Escolha uma classe ou crie habilidades próprias.</div>}
          </div>
          <AbilityEditor enemy={enemy} onChange={onChange}/>
        </>}

        {tab==='lore'&&<div className="enemy-sheet-grid">
          <section className="enemy-sheet-panel" style={{'--enemy-color':color}}><h4>✦ Lore, comportamento & segredos</h4><textarea value={enemy.lore||''} onChange={e=>f('lore',e.target.value)} rows="12" placeholder="Origem, motivações, padrões de comportamento, fraquezas e segredos..." style={{width:'100%',resize:'vertical',lineHeight:1.75}}/></section>
          <section className="enemy-sheet-panel" style={{'--enemy-color':color}}><h4>🎒 Inventário & notas do Mestre</h4><textarea value={enemy.notas||''} onChange={e=>f('notas',e.target.value)} rows="8" placeholder="Itens, armas, drops, anotações táticas..." style={{width:'100%',resize:'vertical',lineHeight:1.7}}/><div style={{marginTop:12}}><ArtefatoFichaPanel sheet={enemy} onChange={onChange} sheetColor={color} revealedArtefatos={revealedArtefatos||[]} artefatosHabs={artefatosHabs||{}}/></div></section>
        </div>}

        <div style={{display:'flex',justifyContent:'flex-end',marginTop:14}}><button onClick={()=>{if(confirm('Excluir permanentemente esta ficha de inimigo?'))onDelete();}} style={{padding:'7px 12px',borderRadius:7,border:'1px solid rgba(232,25,60,.3)',background:'rgba(232,25,60,.08)',color:'#df6074',cursor:'pointer',fontFamily:'Cinzel,serif',fontSize:9}}>✕ Excluir ficha</button></div>
      </div>
    </div>
  );
}

export default function EnemySheetExperience({ masterMode }) {
  if (!masterMode) return <RestrictedAccess title="Acesso Restrito ao Mestre" text="As fichas dos inimigos estão ocultas nas sombras. Apenas o Mestre possui este conhecimento."/>;
  const [enemies,setEnemies] = useState([]);
  const [loaded,setLoaded] = useState(false);
  const [activeId,setActiveId] = useState(null);
  const [artefatosUnlocked,setArtefatosUnlocked] = useState({});
  const [artefatosHabs,setArtefatosHabs] = useState({});
  const saveTimeout=useRef({});

  useEffect(()=>{
    const u1=onSnapshot(col('enemies'),snap=>{const data=snap.docs.map(d=>({id:d.id,...d.data()}));data.sort((a,b)=>(a.nome||'').localeCompare(b.nome||''));setEnemies(data);setLoaded(true);});
    const u2=onSnapshot(docIn('config','artefatos'),snap=>{if(snap.exists())setArtefatosUnlocked(snap.data().unlocked||{});});
    const u3=onSnapshot(docIn('config','artefatos_habilidades'),snap=>{if(snap.exists())setArtefatosHabs(snap.data()||{});});
    return()=>{u1();u2();u3();};
  },[]);

  useEffect(()=>{if(loaded&&enemies.length&&!enemies.some(e=>String(e.id)===String(activeId)))setActiveId(String(enemies[0].id));},[loaded,enemies,activeId]);

  /* AS CRIATURAS VINCULADAS, UMA LEITURA CADA.
     Escutar `bestiario` inteiro ao vivo aqui traria a foto em base64 de
     toda criatura catalogada para dentro desta tela — mais peso do que o
     vínculo economiza. Então são leituras avulsas, só dos ids de fato
     vinculados, guardadas num ref para não repetir. A ficha acompanha o
     bestiário a cada abertura da tela, não a cada tecla digitada lá. */
  const [criaturas,setCriaturas] = useState({});
  const criaturasPedidas = useRef({});
  useEffect(()=>{
    const ids=[...new Set(enemies.map(e=>e.bestiarioId).filter(Boolean).map(String))];
    ids.forEach(async id=>{
      if(criaturasPedidas.current[id])return;
      criaturasPedidas.current[id]=true;
      try{
        const snap=await getDoc(docIn('bestiario',id));
        if(snap.exists())setCriaturas(prev=>({...prev,[id]:{id:snap.id,...snap.data()}}));
      }catch(e){console.error(e);}
    });
  },[enemies]);

  /* A lista para escolher a criatura só é lida quando o Mestre pede. */
  const [listaBestiario,setListaBestiario] = useState(null);
  const pedirListaBestiario = async () => {
    if(listaBestiario)return;
    try{
      const snap=await getDocs(col('bestiario'));
      setListaBestiario(snap.docs.map(d=>({id:d.id,...d.data()})));
    }catch(e){console.error(e);}
  };

  /* So o campo que mudou, com merge. Terceira porta: esta tela e o mapa
     escrevem no mesmo documento de inimigo, e gravar inteiro a partir de
     um retrato velho apaga o que o outro acabou de mudar. */
  const patchesDoInimigo = useRef({});
  const save = (id, patch) => {
    const chave = String(id);
    patchesDoInimigo.current[chave] = juntarPatches(patchesDoInimigo.current[chave], patch);
    clearTimeout(saveTimeout.current[chave]);
    saveTimeout.current[chave] = setTimeout(async () => {
      const aMandar = patchesDoInimigo.current[chave];
      delete patchesDoInimigo.current[chave];
      if (!aMandar || !Object.keys(aMandar).length) return;
      try { await setDoc(docIn('enemies', chave), aMandar, { merge: true }); } catch (e) { console.error(e); }
    }, 650);
  };
  const update = (id,data) => {const antes=enemies.find(e=>String(e.id)===String(id));const patch=camposQueMudaram(antes,data);setEnemies(prev=>prev.map(e=>String(e.id)===String(id)?data:e));if(Object.keys(patch).length)save(id,patch);};
  /* O teto não some, mas para de ser um botão que não faz nada: avisa
     antes de chegar e explica quando chega. Ele protege o carregamento —
     quatro telas escutam `enemies` inteiro ao vivo e cada retrato
     embutido pesa. O motivo está escrito em `reaproveitarInimigo.mjs`. */
  const limite = estadoDoLimite(enemies.length, LIMITE_DE_INIMIGOS);
  const add = async()=>{if(!limite.podeCriar)return;const enemy=makeEnemy(Date.now());await setDoc(docIn('enemies',String(enemy.id)),enemy);setActiveId(String(enemy.id));};
  const remove = async id=>{await deleteDoc(docIn('enemies',String(id)));setActiveId(null);};
  const active=enemies.find(e=>String(e.id)===String(activeId));
  /* A criatura vinculada: a lida avulsa, ou a que acabou de ser escolhida
     na lista — assim o vínculo aparece na hora, sem esperar a releitura. */
  const criaturaDe = inimigo => (!inimigo?.bestiarioId ? null
    : criaturas[String(inimigo.bestiarioId)]
      || (listaBestiario||[]).find(c=>String(c.id)===String(inimigo.bestiarioId))
      || null);
  const revealedArtefatos=ARTEFATOS_DATA.filter(a=>artefatosUnlocked[a.id]);

  return <div className="enemy-sheet-page">
    <div className="enemy-sheet-head"><div className="enemy-sheet-kicker">As forças que desafiam os portadores</div><h2>Fichas dos Inimigos</h2><div style={{font:'9px Cinzel,serif',color:'#5e5059',marginTop:7}}>✦ Mesmo padrão das fichas de personagem · controle exclusivo do Mestre</div></div>
    {!loaded?<div className="enemy-empty">Conectando às forças do cosmos...</div>:<>
      <div className="enemy-icon-strip">{enemies.map(e=><EnemyIcon key={e.id} enemy={inimigoResolvido(e,criaturas[String(e.bestiarioId)])||e} active={String(e.id)===String(activeId)} onClick={()=>setActiveId(String(e.id))}/>)}{limite.podeCriar&&<button className="enemy-create-button" onClick={add}>＋ Criar Inimigo</button>}</div>
      {limite.aviso&&<div role="status" aria-live="polite" style={{maxWidth:620,margin:'0 auto 14px',padding:'9px 13px',borderRadius:9,border:`1px solid ${limite.podeCriar?'rgba(232,160,32,.28)':'rgba(232,25,60,.28)'}`,background:limite.podeCriar?'rgba(232,160,32,.06)':'rgba(232,25,60,.06)',font:'10px/1.7 Crimson Text,serif',color:'#9a8a96',textAlign:'center'}}>{limite.aviso}</div>}
      {active?<EnemySheet enemy={active} onChange={d=>update(active.id,d)} onDelete={()=>remove(active.id)} revealedArtefatos={revealedArtefatos} artefatosHabs={artefatosHabs} criatura={criaturaDe(active)} listaBestiario={listaBestiario} aoPedirListaBestiario={pedirListaBestiario}/>:<div className="enemy-empty">{enemies.length?'Selecione um inimigo acima para abrir a ficha.':'Nenhum inimigo registrado. Crie a primeira ficha acima.'}</div>}
    </>}
  </div>;
}

export { enemyColor, classFor, maxHpFor, mergedAbilities };
