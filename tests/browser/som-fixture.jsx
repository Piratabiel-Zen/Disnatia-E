/** A mesa de som aberta e a frase do Mestre na tela. */
import { createRoot } from 'react-dom/client';
import MesaDeSom from '../../src/features/oneshot/MesaDeSom.jsx';
import VozDoMestre from '../../src/features/oneshot/VozDoMestre.jsx';

const fichas = [
  { id: 'f1', nome: 'Haru', dono: 'u1' },
  { id: 'f2', nome: 'Sakai', dono: 'u2' },
];

createRoot(document.getElementById('root')).render(
  <div style={{ position: 'absolute', inset: 0,
    background: 'radial-gradient(circle at 50% 40%,#231b16,#0b0908)' }}>
    <VozDoMestre frase="Você ouve passos no andar de cima. Eles param." em={Date.now()} />
    <MesaDeSom ambiente="chuva" fichas={fichas}
      aoTrocarAmbiente={() => {}} aoTocar={() => {}} aoSussurrar={() => {}} />
  </div>
);
