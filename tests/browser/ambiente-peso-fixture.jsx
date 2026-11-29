/**
 * QUANTO CUSTA CADA PEÇA QUE O MESTRE PÕE NO CENÁRIO
 *
 * `?pecas=40` desenha quarenta peças de ambientação como a mesa desenha.
 * É o número que o editor permite por mapa, e é o cenário que o Gabriel
 * relata como injogável.
 */
import { createRoot } from 'react-dom/client';
import CamadaDeAmbientacao from '../../src/features/oneshot/CamadaDeAmbientacao.jsx';
import '../../src/features/oneshot/camada-de-ambientacao.css';

const params = new URLSearchParams(location.search);
const quantas = Number(params.get('pecas') || 0);
const TIPOS = ['amb-lampiao', 'lampada', 'vela', 'brasa', 'luz-fria', 'lampiao'];

const pecas = Array.from({ length: quantas }, (_, i) => ({
  id: `p${i}`, mapa: 'm', tipo: ['lampiao', 'lampada', 'vela', 'brasa', 'luz-fria'][i % 5],
  x: (i * 37) % 96 + 2, y: (i * 53) % 92 + 4,
  tamanho: 1 + (i % 5) * 0.4, forca: 1 + (i % 3) * 0.3, ligada: true,
}));
void TIPOS;

createRoot(document.getElementById('root')).render(
  <div style={{ position: 'absolute', inset: 0, background: '#1b1510' }}>
    <div style={{ position: 'absolute', inset: 0,
      background: 'repeating-linear-gradient(45deg,#2a2118 0 40px,#332818 40px 80px)' }} />
    <CamadaDeAmbientacao
      pecas={pecas} mapaId="m"
      ajuste={params.has('ajuste') ? { brilho: 1.2, contraste: 1.1, saturacao: 1.05 } : null}
      selecionada={null} editando={false} />
  </div>
);
