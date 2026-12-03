/** Só para ver se o motor de som monta e toca sem estourar. */
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { useSomDaMesa } from '../../src/features/oneshot/useSomDaMesa.js';

function Bancada() {
  const [som, setSom] = useState({ ambiente: 'chuva', toque: '', tocadoEm: 0, tensao: 0 });
  window.__som = setSom;
  const { esperandoToque } = useSomDaMesa({ ligado: true, ...som });
  return <p id="estado" style={{ color: '#ccc', fontFamily: 'system-ui', padding: 20 }}>
    {esperandoToque ? 'esperando toque' : 'tocando'}
  </p>;
}
createRoot(document.getElementById('root')).render(<Bancada />);
