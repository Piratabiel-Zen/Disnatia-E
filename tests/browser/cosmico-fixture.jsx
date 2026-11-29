/**
 * O FUNDO DO IMERSIVO, MEDIDO
 *
 * É o que o botão "Imersivo" liga, e era o canto mais caro do projeto:
 * três camadas do tamanho da tela com desfoque, movidas pela paralaxe do
 * mouse. `?mexer=1` simula a mexida do mouse, que é quando doía.
 */
import { createRoot } from 'react-dom/client';
import CosmicLivingBackground from '../../src/experience/CosmicLivingBackground.jsx';

createRoot(document.getElementById('root')).render(
  <CosmicLivingBackground variant="world" quality="cinematic" />
);
