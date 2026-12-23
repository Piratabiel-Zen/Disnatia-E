/**
 * A MESA DE SOM E A VOZ — só na tela do Mestre.
 *
 * Duas coisas no mesmo painel porque são o mesmo gesto: enquanto ele
 * narra, ele dispara. Separar em dois cantos da tela faria o Mestre
 * procurar o botão no meio da frase, e a frase é o que importa.
 *
 * A NARRAÇÃO É CURTA DE PROPÓSITO
 *
 * O campo tem limite de uma linha. Não é economia: um parágrafo na tela
 * tira a pessoa da cena para LER, e quem narra é ele, com a voz. O que
 * aparece na tela é o que a voz não consegue entregar — um cheiro, um
 * som no corredor, a sensação de estar sendo olhado — e isso cabe numa
 * linha.
 */
import React, { useState } from 'react';
import Icone from '../../core/Icone.jsx';
import { AMBIENTES, TOQUES } from './som.mjs';
import './mesa-de-som.css';

export default function MesaDeSom({
  ambiente = 'silencio', aoTrocarAmbiente, aoTocar,
  fichas = [], aoSussurrar,
}) {
  const [aberto, setAberto] = useState(false);
  const [frase, setFrase] = useState('');
  const [paraQuem, setParaQuem] = useState('');

  const mandar = () => {
    const texto = frase.trim();
    if (!texto) return;
    aoSussurrar?.(texto, paraQuem);
    setFrase('');
  };

  if (!aberto) {
    return (
      <button type="button" className="msom-abrir" onClick={() => setAberto(true)}>
        Som e voz
      </button>
    );
  }

  return (
    <aside className="msom" aria-label="Som e narração">
      <header className="msom-topo">
        <h4>Som e voz</h4>
        <button type="button" onClick={() => setAberto(false)} aria-label="Fechar"><Icone nome="fechar" tamanho={15} /></button>
      </header>

      <div className="msom-bloco">
        <span className="msom-rotulo">O fundo</span>
        <div className="msom-linha">
          {AMBIENTES.map(a => (
            <button
              key={a.id} type="button" title={a.resumo}
              data-ligado={ambiente === a.id ? 'sim' : 'nao'}
              onClick={() => aoTrocarAmbiente?.(a.id)}
            >{a.nome}</button>
          ))}
        </div>
      </div>

      <div className="msom-bloco">
        <span className="msom-rotulo">Agora</span>
        <div className="msom-linha">
          {TOQUES.map(t => (
            <button key={t.id} type="button" title={t.resumo}
              onClick={() => aoTocar?.(t.id)}>{t.nome}</button>
          ))}
        </div>
      </div>

      <div className="msom-bloco">
        <span className="msom-rotulo">Uma linha na tela</span>
        <div className="msom-voz">
          <input
            value={frase}
            maxLength={120}
            placeholder="Você ouve passos no corredor."
            onChange={e => setFrase(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') mandar(); }}
          />
          <select value={paraQuem} onChange={e => setParaQuem(e.target.value)}
            aria-label="Para quem">
            <option value="">A mesa</option>
            {fichas.filter(f => f.dono).map(f => (
              <option key={f.id} value={f.id}>{f.nome || 'personagem'}</option>
            ))}
          </select>
          <button type="button" onClick={mandar} disabled={!frase.trim()}>Mandar</button>
        </div>
      </div>
    </aside>
  );
}
