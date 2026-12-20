// Isolated browser fixture. Never connects to Firebase or campaign data.
export const db={};
/* O `core/firebase` de verdade também publica o app, e o `core/auth` e o
   `liveChannel` importam ele por nome. Sem este export o módulo falso não
   satisfazia o import e a página inteira morria em branco — o teste então
   acusava a tela, não a dublagem. Objeto vazio basta: nada aqui conversa
   com o Firebase. */
export const firebaseApp={};
const baseline=[
 ['sheets/necro',{id:'necro',nome:'Necromante',classe:'magos',nivel:10,hp:40,vigos:8}],
 ['cronicas/1',{id:1,titulo:'A torre',sessao:'1',conteudo:'Uma história para verificar o leitor.',imagens:[]}],
 ['ovas/2',{id:2,titulo:'A jornada paralela',episodio:'2',conteudo:'Uma história paralela.',imagens:[]}],
];
const rows=new Map(baseline),listeners=new Set();
const bus=new BroadcastChannel('dinastia-isolated-fixture');
const storageKey='dinastia-isolated-store';
function restore(){try{const saved=localStorage.getItem(storageKey);if(saved){rows.clear();JSON.parse(saved).forEach(([k,v])=>rows.set(k,v));}}catch{}}
restore();
function publish(key){try{localStorage.setItem(storageKey,JSON.stringify([...rows]));}catch{}notify(key);bus.postMessage(key);}
bus.onmessage=event=>{restore();notify(event.data)};
/* O canal entre abas perde aviso: sob disputa de `navigator.locks` ele
   chegava a não entregar, e o teste acusava a tela — a faixa "não
   aparecia" porque a aba vizinha nunca soube da escrita. O evento
   `storage` cobre o mesmo caminho por outra via e é entregue a todas as
   abas da mesma origem. Os dois juntos: quem chegar primeiro avisa, e
   avisar duas vezes só custa um retrato repetido. */
if (typeof window !== 'undefined') {
  window.addEventListener('storage', evento => {
    if (evento.key && evento.key !== storageKey) return;
    restore();
    for (const { name, fn } of listeners) { void name; queueMicrotask(fn); }
  });
}
/* Quem está ouvindo, para os testes.
   O canal entre abas (BroadcastChannel) não guarda mensagem: se uma aba
   escreve enquanto a outra ainda está montando, o aviso cai no vazio e a
   segunda aba fica com o retrato velho. O Firestore de verdade não tem
   esse problema — listener novo recebe o estado atual. Em vez de fingir
   isso aqui, a bancada expõe quem já está ouvindo, e o teste espera. */
if (typeof window !== 'undefined') window.__ouvintes = () => [...listeners].map(l => l.name);

export const collection=(_db,name)=>name;
export const doc=(_db,...parts)=>parts.join('/');
/* O OPERADOR IMPORTA. A primeira versao disto guardava so campo e valor e
   comparava sempre por igualdade — entao `where('liberadoPara',
   'array-contains', uid)` nunca casava com `['haru']`, e NENHUM documento
   liberado por pessoa chegava a NENHUM jogador.

   O estrago era pior que um teste falhando: o teste de permissao PASSAVA,
   porque "o jogador sem direito nao recebe o documento" e verdade quando
   ninguem recebe documento nenhum. Uma dublagem incompleta nao faz um
   teste falhar — faz ele mentir. */
export const where=(field,op,value)=>({field,op:op||'==',value});
export const query=(ref,...filters)=>({ref,filters:filters.filter(filter=>filter?.field)});
/* Um retrato de DOCUMENTO não tem `docs`; um de COLEÇÃO não tem `exists`.
   A dublagem entregava os dois sempre, e `docs` vinha como lista VAZIA —
   então todo código que faz `Array.isArray(snap.docs)?…:snap.exists()?…`
   caía no lado da coleção e recebia nada. A ficha do jogador assinada por
   documento chegava vazia e a tela dizia "Escolha sua ficha" para sempre.
   O número de trechos do caminho separa os dois, como no Firestore: ímpar
   é coleção ('sheets'), par é documento ('sheets/necro'). */
const ehDocumento=caminho=>caminho.split('/').filter(Boolean).length%2===0;
function snap(ref){
  const name=typeof ref==='string'?ref:ref.ref;
  const base={metadata:{fromCache:false,hasPendingWrites:false}};
  if(ehDocumento(name))return {...base,id:name.split('/').pop(),exists:()=>rows.has(name),data:()=>rows.get(name)};
  return {...base,docs:[...rows]
    .filter(([key,row])=>key.startsWith(name+'/')&&(ref.filters||[]).every(filter=>{
      const campo=row[filter.field];
      if(filter.op==='array-contains')return Array.isArray(campo)&&campo.includes(filter.value);
      if(filter.op==='in')return Array.isArray(filter.value)&&filter.value.includes(campo);
      if(filter.op==='!=')return campo!==filter.value;
      return campo===filter.value;
    }))
    .map(([key,row])=>({id:key.slice(name.length+1),data:()=>row,metadata:{fromCache:false,hasPendingWrites:false}}))};
}
export function onSnapshot(ref,...args){const callback=args.find(value=>typeof value==='function');let previous=new Map();const fn=()=>{const snapshot=snap(ref);if(!snapshot.docs){callback(snapshot);return;}const next=new Map(snapshot.docs.map(d=>[d.id,JSON.stringify(d.data())]));snapshot.docChanges=()=>[...snapshot.docs.filter(d=>previous.get(d.id)!==next.get(d.id)).map(d=>({type:previous.has(d.id)?'modified':'added',doc:d})),...[...previous.keys()].filter(id=>!next.has(id)).map(id=>({type:'removed',doc:{id,data:()=>({})}}))];callback(snapshot);previous=next;};const listener={name:typeof ref==='string'?ref:ref.ref,fn};listeners.add(listener);queueMicrotask(()=>{if(window.__fixtureCachedStart){const cached=snap(ref);cached.metadata.fromCache=true;if(cached.docs)cached.docChanges=()=>cached.docs.map(doc=>({type:'added',doc}));callback(cached);}fn();});return()=>listeners.delete(listener);}
export const getDoc=async ref=>snap(ref);
export const getDocFromServer=getDoc;
export const updateDoc=setDoc;
export const serverTimestamp=()=>Date.now();
export const limit=()=>({});export const orderBy=()=>({});
export const runTransaction=async(_db,callback)=>navigator.locks.request('dinastia-fixture-transaction',async()=>{restore();const operations=[];const result=await callback({get:getDoc,set:(key,data,options)=>operations.push([key,data,options])});for(const args of operations)await setDoc(...args);return result;});
export async function getDocs(ref){window.__reads=(window.__reads||[]).concat(typeof ref==='string'?ref:ref.ref);return snap(ref);}
function notify(key){listeners.forEach(({name,fn})=>{if(name===key||name===key.split('/')[0])queueMicrotask(fn);});}
function merge(left,right){const next={...left};for(const [key,value] of Object.entries(right)){next[key]=value&&typeof value==='object'&&!Array.isArray(value)?merge(next[key]||{},value):value;}return next;}
/*
  A REGRA DE COLETA, MODELADA AQUI

  Este dublê não é o Firestore: ele aceita qualquer escrita. Para quase
  tudo isso serve, porque o que se testa é a tela. Para a coleta de item,
  não serve nada — a entrega única VEM da regra do banco (`allow create`,
  que o Firestore recusa quando o documento já existe). Testar dois
  cliques contra um dublê que sobrescreve calado provaria que a tela
  escreve duas vezes, e chamaria isso de aprovação.

  Então o dublê modela essa regra, e só essa, e só nesta coleção:

    · escrever em `cena_coleta/*` sobre documento existente é recusado com
      `permission-denied`, igual ao servidor;
    · o `uid` gravado tem de ser o de quem grava (`window.__comoUid`);
    · o mestre apaga (devolver o item), e apagar é liberado.

  E a CHAVE DAS CONTAS da Dinastia E, pelo mesmo motivo exato: o pedido diz
  que "o sistema precisa autorizar e registrar a ação, não só esconder o
  botão". Um dublê que aceita tudo provaria apenas que a tela esconde o
  botão — e chamaria isso de governança. Então o dublê modela:

    · com a chave desligada (`governanca/dinastia-e` ausente ou
      `contas: false`), tudo passa: é o estado de hoje;
    · com ela ligada, escrever em coleção da Dinastia E exige que
      `window.__comoUid` esteja em `window.__membros`; visitante leva
      `permission-denied`, inclusive escrevendo por fora da tela;
    · no degrau fechado, LER também exige membro;
    · girar a chave exige ser Mestre cadastrado — a trava contra se trancar
      do lado de fora, conferida aqui como o servidor a confere.

  O QUE ISTO NÃO PROVA, e o relatório precisa dizer: que o texto da regra
  publicada está certo. Isso só o emulador do Firestore prova, e ele não
  está disponível nesta bancada. O que é provado aqui é o lado do cliente
  diante de um servidor que se comporta como a regra manda — que é a
  metade que costuma estar errada.
*/
const ehColeta=key=>/(^|__)cena_coleta\//.test(key);

/* ── A CHAVE DAS CONTAS ────────────────────────────────────────────────
   `window.__membros` é a lista de quem está cadastrado, e `window.__comoUid`
   quem está agindo. Sem a chave, nada disto é consultado. */
const COL_GOVERNANCA='governanca/dinastia-e';
const daDinastia=key=>{const c=String(key).split('/')[0];
 return !/^c__/.test(c)&&c!=='campaigns'&&c!=='users'&&c!=='governanca';};
const chaveLigada=()=>{const d=rows.get(COL_GOVERNANCA);return !!d&&d.contas===true;};
const visitantesEntram=()=>{const d=rows.get(COL_GOVERNANCA);return !d||d.visitantes!==false;};
const souMembro=()=>{const uid=window.__comoUid;if(!uid)return false;
 return (window.__membros||[]).some(m=>String(m?.uid)===String(uid));};
const souMestreCadastrado=()=>{const uid=window.__comoUid;if(!uid)return false;
 return (window.__membros||[]).some(m=>String(m?.uid)===String(uid)&&String(m?.papel)==='mestre');};
const negado=motivo=>{const e=new Error(motivo);e.code='permission-denied';return e;};

/** A regra de escrita da Dinastia E, do jeito que o servidor a aplica. */
function conferirChaveNaEscrita(key){
 if(key===COL_GOVERNANCA){
  /* Girar exige ser Mestre CADASTRADO. É a trava: sem isto, qualquer um
     liga a chave e tranca o dono fora da própria campanha — e a tela que
     desfaria isso fica trancada junto. */
  if(!souMestreCadastrado())throw negado('só o Mestre cadastrado gira a chave');
  return;
 }
 if(!daDinastia(key))return;
 if(!chaveLigada())return;              // desligada: o de hoje
 if(!souMembro())throw negado('visitante não escreve com a chave ligada');
}

/** A regra de leitura: só o degrau fechado exige membro. */
export function podeLerPelaChave(key){
 if(!daDinastia(key))return true;
 if(!chaveLigada())return true;
 return souMembro()||visitantesEntram();
}
export async function setDoc(key,data,options){if(key==='config/customAbilities'&&window.__failNextCustomWrite){window.__failNextCustomWrite=false;throw new Error('Falha simulada de conexão');}
 conferirChaveNaEscrita(key);
 /* A conferência vai DENTRO da trava, como no servidor. Fora dela, dois
    cliques no mesmo instante passariam os dois pelo `rows.has` antes de
    qualquer um gravar — e o teste de disputa daria um falso positivo
    justamente no caso que ele existe para pegar. */
 return navigator.locks.request('dinastia-fixture-write',()=>{restore();
  if(ehColeta(key)){
   if(rows.has(key)){const erro=new Error('Já existe');erro.code='permission-denied';throw erro;}
   const comoUid=window.__comoUid;
   if(comoUid&&data?.uid&&data.uid!==comoUid){const erro=new Error('uid alheio');erro.code='permission-denied';throw erro;}
   /* A AUTORIZAÇÃO, modelada como na regra: o documento de segredo daquela
      área precisa existir E liberar esta pessoa. Faltou isto na primeira
      versão, e a checagem acusou na hora — uma escrita feita por fora da
      tela passava, que é o oposto de "o sistema precisa autorizar e
      registrar a ação, não só esconder o botão".

      O `exists` vem antes, como na regra: área sem documento de segredo
      não entrega nada, em vez de derrubar a avaliação inteira. */
   const segredo=rows.get('cena_segredos/'+key.split('/').pop());
   const liberado=segredo&&(segredo.liberadoParaTodos===true
     ||(Array.isArray(segredo.liberadoPara)&&segredo.liberadoPara.includes(comoUid||data?.uid)));
   if(!liberado){const erro=new Error('Sem autorização na área');erro.code='permission-denied';throw erro;}
   if(window.__negarColeta){const erro=new Error('Sem autorização na área');erro.code='permission-denied';throw erro;}
   if(window.__quedaDeRede){const erro=new Error('Rede');erro.code='unavailable';throw erro;}
  }
  rows.set(key,options?.merge?merge(rows.get(key)||{},data):data);window.__writes=(window.__writes||[]).concat(key);publish(key);});}
export async function deleteDoc(key){
 /* Apagar a chave é DESLIGÁ-LA, e só o Mestre desliga — senão apagar vira
    o atalho para reabrir a mesa por fora. A regra publicada diz o mesmo. */
 if(key===COL_GOVERNANCA&&!souMestreCadastrado())throw negado('só o Mestre desliga a chave');
 return navigator.locks.request('dinastia-fixture-write',()=>{restore();rows.delete(key);publish(key);});}
export function writeBatch(){const changes=[];return {set:(key,data)=>changes.push([key,data]),commit:async()=>{for(const [key,data] of changes)await setDoc(key,data);}};}
window.__testStore={set:(key,value)=>{rows.set(key,value);publish(key)},get:key=>rows.get(key),
 /* Apagar por prefixo. A bancada guarda as linhas no localStorage, entao
    uma aba nova herda o que a anterior escreveu — util quase sempre, e
    ruim para um teste de disputa, que precisa comecar com o item na
    parede. Sem isto, o caso 4 abria com o amuleto ja coletado no caso 1 e
    falhava acusando a tela. */
 limpar:prefixo=>{for(const key of [...rows.keys()])if(key.startsWith(prefixo)){rows.delete(key);publish(key);}}};

/* A porta por onde o teste da chave escreve POR FORA DA TELA.
   É exatamente o ponto do teste: distinguir "o sistema autoriza" de "a tela
   esconde o botão" exige escrever sem passar por clique nenhum, como faria
   alguém com o console aberto. */
window.__firestore={setDoc,deleteDoc,podeLerPelaChave};
/* Três peças que o app passou a usar e a dublagem não acompanhou. Faltando
   qualquer uma, o módulo falso não satisfaz o import e a tela nasce em
   branco: o teste acusa a interface quando o defeito é aqui. */
export const getFirestore=()=>db;
export const enableMultiTabIndexedDbPersistence=async()=>{};
export async function addDoc(ref,data){
  const nome=typeof ref==='string'?ref:ref.ref;
  const id='fix-'+Math.random().toString(36).slice(2,10);
  await setDoc(nome+'/'+id,data);
  return {id};
}

export const queryEqual=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const refEqual=(a,b)=>a===b;
