/** A tela de quem foi encontrado — as duas linhas e a mão. */
import { createRoot } from 'react-dom/client';
import Esconderijo from '../../src/features/oneshot/Esconderijo.jsx';
import { MOMENTOS } from '../../src/features/oneshot/vigiaDoEsconderijo.mjs';

const estado = new URLSearchParams(location.search).get('estado') || MOMENTOS.PEGO;
createRoot(document.getElementById('root')).render(
  <Esconderijo registro={{ quem: 'a', estado, em: Date.now() }} aoFechar={() => {}} />
);
