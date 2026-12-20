import React from 'react';
import {createRoot} from 'react-dom/client';
import Personagens from '../../src/features/personagens/PersonagensPage.jsx';
import Bestiario from '../../src/features/bestiario/BestiarioPage.jsx';
import Cronicas from '../../src/features/cronicas/CronicasPage.jsx';
import {ExperienceProvider,ImmersiveNavigation,ExperienceLayer} from '../../src/experience/ExperienceKit.jsx';
import GameExperience3 from '../../src/experience/GameExperience3.jsx';
import {ArtifactSheetPanel} from '../../src/experience/ArtifactPowers.jsx';
import Livro from '../../src/features/livro/LivroPage.jsx';
import {useExperience} from '../../src/experience/ExperienceKit.jsx';
import SheetsSection from '../../src/features/sheets/SheetsPage.jsx';
import {applyRoundAutomation} from '../../src/experience/combatRoundEngine.js';
import {SummonCard} from '../../src/features/sheets/SheetComponents.jsx';
import '../../src/styles/global.css';
import '../../src/experience/experience.css';
import '../../src/experience/site-polish.css';
import '../../src/experience/mobile-player-polish.css';
import App from '../../src/App.jsx';
import AuthenticatedSession from '../../src/AuthenticatedSession.jsx';
import VisitorsPage from '../../src/experience/VisitorsPage.jsx';
import {passwordRecord} from '../../src/adventure/visitorAccess.mjs';
import '../../src/experience/visitor-summons.css';
import { PreferenceSurface } from '../../src/experience/PlayerComfort.jsx';
import RealtimeBroadcasts from '../../src/experience/RealtimeBroadcasts.jsx';
const params=new URLSearchParams(location.search);
const hud=params.has('hud')||params.has('combat')||params.has('map');
const master=params.has('master');
const combat=params.has('combat');
import BattleMap from '../../src/features/mapa-batalha/BattleMapPage.jsx';
import TableCameras from '../../src/experience/TableCameras.jsx';
if(combat){window.__testStore.set('config/combat',{active:true});window.__testStore.set('config/combat_state',{initiative:[{id:'p_necro',nome:'Necromante',type:'player'}],turnIdx:0,round:1});}
if(params.has('map-summons'))window.__testStore.set('sheets/necro',{id:'necro',nome:'Necromante',classe:'necromante',nivel:10,hp:40,vigos:8,invocacoes:[{id:'bird',nome:'Corvo',hp:40,hp_bonus:7,revealed:true,ataques:[{id:1,nome:'Bicada',custo:1}]}]});
const summon={id:'bird',nome:'Corvo',hp:40,hp_bonus:7,revealed:true,forca:8,ataques:[{id:1,nome:'Bicada',custo:1}]};
const render=async()=>{
if(params.has('knowledge')||params.has('header-check')){
 const tab=params.has('knowledge')?'livro':params.has('map')?'mapabatalha':'cronicas';
 createRoot(document.getElementById('root')).render(<AuthenticatedSession access={{role:master?'master':'player',sheetId:'necro'}} playerSheetId="necro" tab={tab} masterMode={master} quality="light" setQuality={()=>{}} atm={{bg:'#010207',accent:'#a855f7'}} logout={()=>{}} navigate={()=>{}} prefetch={()=>{}} lockPageScroll={false} ActivePage={tab==='livro'?Livro:tab==='mapabatalha'?BattleMap:Cronicas} setMasterMode={()=>{}} TAB_LABELS={{livro:'Livro da Mandíbula',cronicas:'Crônicas',mapabatalha:'Mapa de Batalha'}}/>);
 return;
}
if(params.has('gallery')){createRoot(document.getElementById('root')).render(<main style={{minHeight:'100vh',background:'#010207'}}>{params.get('gallery')==='bestiary'?<Bestiario masterMode={master}/>:<Personagens masterMode={master}/>}</main>);return;}
if(params.has('cameras')){const name=params.get('name')||'Jogador de teste';createRoot(document.getElementById('root')).render(<div style={{minHeight:'100vh',background:'#010207'}}><TableCameras access={{role:'player',sheetId:name}} selectedSheet={{id:name,nome:name}} masterMode={false}/></div>);return;}

if(params.has('abilities')){
 if(!window.__testStore.get('config/abilityFixture')){
  window.__testStore.set('sheets/necro',{id:'necro',nome:'Personagem de teste',classe:params.has('custom')?'personalizado':'fogo',nivel:22,hp:40,vigos:7,cooldowns:{'skill-1':2}});
  window.__testStore.set('config/customAbilities',{necro:[{id:'skill-1',nome:'Raio de teste',descricao:'Descrição original',custo:2,cooldown:'3 rodadas',dano:'1D8',req:1,tipoHab:'especial',lore:'Preservar'},{id:'skill-2',nome:'Aura de teste',descricao:'Passiva',tipoHab:'passiva',custo:0,req:1},{id:'skill-3',nome:'Golpe de teste',descricao:'Normal',tipoHab:'normal',custo:1,req:1}],other:[{id:'other',nome:'Não alterar'}]});
  window.__testStore.set('config/abilityFixture',{ready:true});
 }
 window.__roundAutomation=applyRoundAutomation;
 createRoot(document.getElementById('root')).render(<ExperienceProvider playerSheetId="necro" access={{role:master?'master':'player',sheetId:'necro'}} masterMode={master} tab="fichas"><SheetsSection masterMode={master} playerSheetId="necro" access={{role:master?'master':'player',sheetId:'necro'}}/></ExperienceProvider>);
 return;
}
if(params.has('artifact')){
 const sheet={id:'necro',nome:'Portador de teste',classe:'magos',nivel:10,hp:40,vigos:8,agilidade:8,percepcao:4,artefato_id:'artefato-2'};
 window.__testStore.set('sheets/necro',sheet);
 if(!window.__testStore.get('config/artefatos'))window.__testStore.set('config/artefatos',{unlocked:{'artefato-2':true}});
 window.__testStore.set('config/artefatos_habilidades',{'artefato-2':[{id:'flight',nome:'Voo de Serafim',custo:'0',descricao:'Movimentação de teste'},{id:'dodge',nome:'Intocável',custo:'3',cooldown:'3',descricao:'Esquiva de teste'}]});
 const ArtifactView=()=>{const {sheets,useQuickAbility}=useExperience();window.__artifactUse=useQuickAbility;return <ArtifactSheetPanel sheet={sheets.find(s=>s.id==='necro')||sheet} onChange={next=>window.__testStore.set('sheets/necro',next)} revealedArtefatos={window.__artifacts||[]}/>;};
 const {ARTEFATOS_DATA}=await import('../../src/data/gameData.jsx');window.__artifacts=ARTEFATOS_DATA.filter(a=>a.id==='artefato-2');
 createRoot(document.getElementById('root')).render(<ExperienceProvider playerSheetId="necro" access={{role:'player',sheetId:'necro'}} masterMode={false} tab="fichas"><main style={{padding:20,maxWidth:800,background:'#010207',minHeight:'100vh'}}>{params.has('book')?<Livro masterMode={false}/>:<ArtifactView/>}</main><GameExperience3 access={{role:'player',sheetId:'necro'}} masterMode={false} tab="session" onNavigate={()=>{}}/></ExperienceProvider>);
 return;
}
if(params.has('noite')){
 /* A NOITE DO ONE SHOT, para ver a barra do mestre.
    `ehNoite` sai do sistema da campanha ativa, então a bancada precisa
    entrar na campanha do one shot antes de montar a árvore. */
 const {setActiveCampaign}=await import('../../src/core/campaign');
 setActiveCampaign({id:'relatos-do-macabro',nome:'Depois da Meia-Noite',sistema:'oneshot'});
}
if(params.has('itens')){
 /* A BOLSA DA NOITE. `uid` é sempre o mesmo para todo mundo, de propósito:
    é assim que a mesa principal funciona — ela existe desde antes do login
    e entrega o mesmo membro fingido a qualquer visitante. O que separa as
    pessoas aqui é a FICHA, que é a identidade que a mesa de fato tem. */
 const {default:ItensDaNoite}=await import('../../src/features/oneshot/ItensDaNoite.jsx');
 const ficha=params.get('ficha')||'';
 window.__testStore.set('sheets/haru',{id:'haru',nome:'Haru',audience:'oneshot'});
 window.__testStore.set('sheets/sakai',{id:'sakai',nome:'Sakai',audience:'oneshot'});
 window.__testStore.set('sheets/lee',{id:'lee',nome:'Lee',audience:'oneshot'});
 const guardar=(id,titulo,alcance,plateia)=>window.__testStore.set('aparicoes/'+id,{
  id,tipo:'item',titulo,alcance,plateia,
  liberadoParaTodos:alcance==='mesa',
  liberadoPara:alcance==='alguns'?plateia:[]});
 guardar('copo','Copinho de comunicação','alguns',['lee']);
 guardar('lencol','Lençol','alguns',['lee']);
 guardar('chave','Chave enferrujada','alguns',['haru']);
 guardar('mapa','Mapa da casa','mesa',[]);
 guardar('segredo','Carta do avô','ninguem',[]);
 createRoot(document.getElementById('root')).render(
  <ItensDaNoite membro={{uid:'dinastia-e',nome:'',papel:'mestre'}} mestre={master}
    fichas={[{id:'haru',nome:'Haru'},{id:'sakai',nome:'Sakai'},{id:'lee',nome:'Lee'}]}
    fichaDoJogador={ficha} aoFechar={()=>{}}/>);
 return;
}
if(params.has('cena')){
 /* A ABA CENÁRIOS, isolada. O piloto entra LIGADO aqui porque é a aba
    que se quer medir; a prova de que ele nasce desligado é do teste de
    unidade e da checagem `piloto.cjs`, que abre sem semear nada. */
 const {default:CenasPage}=await import('../../src/features/cenas/CenasPage.jsx');
 const eu=params.get('uid')||(master?'mestre':'haru');
 window.__comoUid=eu;
 if(!params.has('sem-piloto'))window.__testStore.set('config/piloto',{cenas:['dinastia-e']});
 if(params.has('semear')){
  if(!params.has('manter-coleta')){window.__testStore.limpar('cena_coleta/');window.__testStore.limpar('cena_pressao/');}
  const {cenaDaPortaDoPorao,ARTE_DA_PORTA}=await import('../../src/features/cenas/portaDoPorao.mjs');
  const {partirCena}=await import('../../src/features/cenas/cena.mjs');
  const base=cenaDaPortaDoPorao({mapaDeOrigem:'base'});
  const cena={...base,id:'porta',ponto:{mapaId:'base',x:42,y:58,publicoDoPonto:{quem:'todos',uids:[]}}};
  /* O amuleto é de quem a URL disser. Sem `dono`, é da mesa. */
  const dono=params.get('dono');
  if(dono)cena.areas=cena.areas.map(a=>a.id==='amuleto'
   ?{...a,publicoDoPonto:{quem:'escolhidos',uids:[dono]},publicoDoResultado:{quem:'escolhidos',uids:[dono]}}
   :a);
  const {documentoDaCena,documentosDeSegredo}=partirCena(cena);
  window.__testStore.set('cena_arte/porta',{...ARTE_DA_PORTA,liberadoParaTodos:true,liberadoPara:[]});
  for(const seg of documentosDeSegredo)window.__testStore.set('cena_segredos/'+seg.id,seg);
  window.__testStore.set('cenas/porta',{...documentoDaCena,liberadoParaTodos:true,liberadoPara:[]});
 }
 createRoot(document.getElementById('root')).render(<div style={{background:'#010207',minHeight:'100vh',color:'#eee'}}><CenasPage membro={{uid:eu,nome:eu,papel:master?'mestre':'jogador'}} mesaId="dinastia-e" mapas={[{id:'base',nome:'Mapa da bancada',img:''}]} pessoas={[{uid:'haru',nome:'Haru'},{uid:'sakai',nome:'Sakai'},{uid:'lee',nome:'Lee'}]}/></div>);
 return;
}
if(params.has('visitors')||params.has('visitor-admin')){
 window.__testStore.set('visitors/guest-a',{id:'guest-a',name:'Convidado A',active:true,authVersion:1,password:await passwordRecord('Senha123')});
 window.__testStore.set('visitors/guest-b',{id:'guest-b',name:'Convidado B',active:true,authVersion:1,password:await passwordRecord('Outra123')});
 window.__testStore.set('sheets/guest-1',{id:'guest-1',nome:'Cavaleiro visitante',audience:'visitor',visitorId:'guest-a',classe:'fogo',hp:20,vigos:5});
 window.__testStore.set('sheets/guest-2',{id:'guest-2',nome:'Maga visitante',audience:'visitor',visitorId:'guest-a',classe:'magos',hp:20,vigos:5});
 window.__testStore.set('sheets/guest-3',{id:'guest-3',nome:'Personagem secreto B',audience:'visitor',visitorId:'guest-b',classe:'fogo',hp:20,vigos:5});
 createRoot(document.getElementById('root')).render(params.has('visitor-admin')?<ExperienceProvider access={{role:'master'}} masterMode={true} tab='visitantes'><VisitorsPage masterMode={true}/></ExperienceProvider>:<App/>);
 return;
}
createRoot(document.getElementById('root')).render(<div className={'adventure-shell access-'+(master?'master':'player')} style={{background:'#010207',minHeight:'100vh',color:'#eee'}}>{hud?<ExperienceProvider tab={params.has('map')?'mapabatalha':'session'} masterMode={master} playerSheetId="necro"><ImmersiveNavigation tab="session" masterMode={master} onNavigate={()=>{}}/><main style={{marginLeft:params.has('map')?76:0,height:params.has('map')?'calc(100vh - 100px)':undefined,display:params.has('map')?'flex':undefined,flexDirection:'column',padding:'70px 12px 170px'}}>{params.has('map')?<BattleMap masterMode={master} playerSheetId="necro"/>:<SummonCard summon={summon} ownerSheet={{id:'necro'}} color="#a855f7" masterMode={false} onChange={()=>{}}/>}</main>{params.has('live-events')&&<><ExperienceLayer onNavigate={()=>{}}/><RealtimeBroadcasts/></>}<PreferenceSurface/><GameExperience3 access={{role:master?'master':'player',sheetId:'necro'}} masterMode={master} tab={params.has('map')?'mapabatalha':'session'} onNavigate={()=>{}}/></ExperienceProvider>:<Cronicas masterMode={true}/>}</div>);

};render();
