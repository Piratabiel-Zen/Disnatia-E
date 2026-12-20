import './codex-cards.css';
import Icone from '../core/Icone.jsx';

// A native button keeps the entire card usable by pointer, touch and keyboard.
export default function CodexCard({name,photo,color='#a855f7',category,meta,description,badge,action='Abrir registro',onClick,preservePhoto=false}) {
  return <button type="button" className={'codex-card'+(preservePhoto?' codex-card-natural-photo':'')} style={{'--codex-color':color}} onClick={onClick} aria-label={name||'Sem nome'}>
    <span className="codex-card-art">
      {photo?<img src={photo} alt="" loading="lazy" decoding="async"/>:<span className="codex-card-placeholder" aria-hidden="true">{name?.[0]||'\u25C7'}</span>}
      <span className="codex-card-shade" aria-hidden="true"/>
      <span className="codex-card-category">{category}</span>
      {badge&&<span className="codex-card-badge">{badge}</span>}
      <span className="codex-card-identity"><strong>{name||'Sem nome'}</strong>{meta&&<small>{meta}</small>}</span>
    </span>
    <span className="codex-card-body"><span className="codex-card-description">{description||'Um novo registro aguarda para ser descoberto.'}</span><span className="codex-card-action">{action}<Icone nome="depois" tamanho={15}/></span></span>
  </button>;
}
