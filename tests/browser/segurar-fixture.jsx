// Bancada do botão de segurar para excluir. Dados fictícios, nenhuma
// campanha de verdade: o que se mede aqui é pixel e tempo, não conteúdo.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import BotaoSegurarParaExcluir from '../../src/core/BotaoSegurarParaExcluir.jsx';

function Demo() {
  /* Um contador, não um booleano: "apagou duas vezes" tem de aparecer. */
  const [apagados, setApagados] = useState([]);
  const [movimento, setMovimento] = useState('full');

  const trocar = (valor) => {
    document.documentElement.dataset.motion = valor;
    setMovimento(valor);
  };

  return (
    <div style={{ padding: 16, minHeight: '100vh', color: '#EDE6F5', fontFamily: 'Cinzel, serif' }}>
      <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
        <button id="motion-full" onClick={() => trocar('full')} aria-pressed={movimento === 'full'}
          style={{ padding: '6px 10px', fontSize: 11, background: '#1B1230', color: '#EDE6F5', border: '1px solid #3A2E50' }}>
          movimento normal
        </button>
        <button id="motion-reduced" onClick={() => trocar('reduced')} aria-pressed={movimento === 'reduced'}
          style={{ padding: '6px 10px', fontSize: 11, background: '#1B1230', color: '#EDE6F5', border: '1px solid #3A2E50' }}>
          movimento reduzido
        </button>
        <button id="zerar" onClick={() => setApagados([])}
          style={{ padding: '6px 10px', fontSize: 11, background: '#1B1230', color: '#EDE6F5', border: '1px solid #3A2E50' }}>
          zerar
        </button>
      </div>

      {/* O caso real: a linha da página do Livro abre e fecha quando é
          clicada. Se o botão deixar o clique subir, apagar também abriria
          o acordeão da página que acabou de sumir. */}
      <div
        id="linha" onClick={() => setApagados(l => [...l, 'A LINHA ABRIU'])}
        style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 10, border: '1px solid #2A2140', marginBottom: 14 }}
      >
        <span style={{ flex: 1, fontSize: 13 }}>Página: O Pacto com o Homem Água</span>
        <BotaoSegurarParaExcluir
          compacto rotulo="Apagar página"
          aoExcluir={() => setApagados(l => [...l, 'pagina'])}
        />
      </div>

      <BotaoSegurarParaExcluir
        rotulo="Apagar criatura"
        aoExcluir={() => setApagados(l => [...l, 'criatura'])}
      />

      <pre id="apagados" style={{ marginTop: 16, fontSize: 12, fontFamily: 'monospace' }}>
        {JSON.stringify(apagados)}
      </pre>
      <div id="conta" style={{ fontSize: 12 }}>{apagados.length}</div>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<Demo />);
