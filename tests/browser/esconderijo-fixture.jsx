// O armário, com os dois finais forçados para dar para ver os dois.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import Esconderijo from '../../src/features/oneshot/Esconderijo.jsx';

function Demo(){
  const [dentro,setDentro]=useState(null);
  const [fim,setFim]=useState('');
  /* Quem decide agora é o MESTRE, pelo painel do vigia: a bancada
     simula isso trocando o estado do registro, que é o mesmo caminho
     que o documento do Firestore percorre na mesa. */
  const entrar=()=>{ setFim(''); setDentro({estado:'entrando',em:Date.now(),chave:Date.now()}); };
  const decidir=passou=>{ setFim(passou?'passou':'pego');
    setDentro(d=>d&&({...d,estado:passou?'escondido':'pego'})); };
  return <div style={{padding:12,color:'#D7CDBA',fontFamily:'system-ui'}}>
    <div style={{display:'flex',gap:6,marginBottom:10}}>
      <button id="entrar" onClick={entrar}
        style={{padding:'5px 9px',fontSize:11,background:'#1B1612',color:'#D7CDBA',border:'1px solid #3A2E22',cursor:'pointer'}}>entrar no armário</button>
      <button id="passou" onClick={()=>decidir(true)}
        style={{padding:'5px 9px',fontSize:11,background:'#1B1612',color:'#D7CDBA',border:'1px solid #3A2E22',cursor:'pointer'}}>mestre: conseguiu</button>
      <button id="pego" onClick={()=>decidir(false)}
        style={{padding:'5px 9px',fontSize:11,background:'#1B1612',color:'#D7CDBA',border:'1px solid #3A2E22',cursor:'pointer'}}>mestre: foi pego</button>
      <span id="fim" style={{fontSize:11,alignSelf:'center'}}>{fim}</span>
    </div>
    {dentro && <Esconderijo key={dentro.chave} registro={dentro}
      aoFechar={()=>setDentro(null)}/>}
  </div>;
}
createRoot(document.getElementById('root')).render(<Demo/>);
