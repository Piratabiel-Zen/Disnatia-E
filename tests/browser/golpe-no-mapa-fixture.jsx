/**
 * BANCADA DO GOLPE NO MAPA
 *
 * `olhar.jsx` não monta o mapa de batalha, então o `GolpeNoMapa` não
 * podia ser visto por lá — e um golpe só se julga vendo. Esta bancada
 * monta O COMPONENTE DE VERDADE, com a folha de verdade, sobre um mapa
 * falso de dois tokens, e alimenta os DOIS canais que ele escuta
 * (`combat_action_events` e `public_dice_events`) pela dublagem isolada
 * do Firestore.
 *
 * Por que não desenhar a marcação à mão, como `golpe-acontece.cjs` faz:
 * aquele teste prova a FOLHA, e para isso a marcação à mão basta. Aqui o
 * que está sob prova é o COMPONENTE — se ele desenha o número, com que
 * corpo, e por quanto tempo a cena fica viva na segunda vez da mesma
 * habilidade. Marcação à mão não prova nada disso: provaria o que o teste
 * escreveu.
 *
 * Nada aqui encosta em campanha publicada. Os dois tokens são fictícios e
 * a dublagem do Firestore nunca sai da aba.
 */
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { scopedPath } from '../../src/core/campaign';
import GolpeNoMapa from '../../src/experience/GolpeNoMapa.jsx';
import '../../src/experience/golpe-no-mapa.css';

const MOLDURA = { largura: 900, altura: 520 };
const TOKENS = [
  { id: 'atacante', nome: 'Ignácio', tipo: 'personagem', x: 17, y: 50, size: 70 },
  { id: 'alvo', nome: 'Carniçal da Ravina', tipo: 'inimigo', x: 69, y: 50, size: 70 },
];

/* A bancada começa limpa: a dublagem guarda as linhas no localStorage, e
   um golpe de uma execução anterior faria o componente abrir com a lista
   de vistos cheia — ou, pior, entregaria um retrato de cena velha. */
for (const canal of ['combat_action_events', 'public_dice_events']) {
  window.__testStore.limpar(scopedPath(canal) + '/');
}

/* Quando o contato foi avisado, para o teste medir o ritmo sem cronometrar
   na mão. O mapa de verdade faz a mesma coisa: marca o token e desmarca. */
window.__contatos = [];

/* Fora do componente de propósito: dentro, ele voltaria a zero a cada
   renderização e dois golpes no mesmo milissegundo sairiam com o mesmo
   id — que é exatamente o caso que o componente trata como repetição. */
let contador = 0;

function Bancada() {
  const [atingido, setAtingido] = useState(null);
  const [ultimo, setUltimo] = useState(null);

  const reagir = ({ id, acertou }) => {
    window.__contatos.push(performance.now());
    setAtingido({ id: String(id), como: acertou ? 'atingido' : 'esquivou' });
    window.setTimeout(() => setAtingido(null), 760);
  };

  /* O disparo: escreve os DOIS eventos, como a mesa escreveria. O
     componente junta os dois sozinho — é o caminho real, não um atalho. */
  window.golpear =({ habilidade = 'Lâmina Cósmica', tipo = 'ultimate', dado = 20, alvo = 'alvo' } = {}) => {
    contador += 1;
    const agora = Date.now();
    const id = `acao_${agora}_${contador}`;
    const idDado = `dado_${agora}_${contador}`;
    setUltimo({ habilidade, tipo, dado });
    window.__testStore.set(`${scopedPath('combat_action_events')}/${id}`, {
      id, ts: agora, type: 'combat_action', source: 'bancada',
      actorId: 'atacante', actorName: 'Ignácio',
      abilityName: habilidade, abilityType: tipo, icon: '✦', color: '#A855F7',
      targetId: alvo, targetName: 'Carniçal da Ravina', targetType: 'inimigo',
      targetX: 69, targetY: 50,
    });
    window.__testStore.set(`${scopedPath('public_dice_events')}/${idDado}`, {
      id: idDado, actorId: 'atacante', publishedAt: agora + 1, total: dado, notacao: 'd20',
    });
    return id;
  };

  /* Quanto tempo a cena fica VIVA na tela, medido no DOM: de quando o nó
     do golpe nasce até ele sumir. É assim que "a segunda vez é mais
     curta" vira um número em vez de uma impressão. */
  window.medirCena = () => new Promise(resolve => {
    const palco = document.getElementById('mapa');
    let inicio = 0;
    const observador = new MutationObserver(() => {
      const viva = !!palco.querySelector('.gnm');
      if (viva && !inicio) inicio = performance.now();
      else if (!viva && inicio) {
        observador.disconnect();
        resolve({ inicio, duracao: performance.now() - inicio });
      }
    });
    observador.observe(palco, { childList: true, subtree: true });
    window.setTimeout(() => { observador.disconnect(); resolve(null); }, 9000);
  });

  return (
    <div style={{ padding: 16 }}>
      <div
        id="mapa"
        style={{
          position: 'relative', width: MOLDURA.largura, height: MOLDURA.altura,
          background: 'radial-gradient(circle at 30% 40%,#161026,#09070f 70%)',
          border: '1px solid rgba(255,255,255,.08)', borderRadius: 12, overflow: 'hidden',
        }}
      >
        {TOKENS.map(t => (
          <div
            key={t.id}
            data-token-id={t.id}
            data-golpe={atingido?.id === t.id ? atingido.como : undefined}
            style={{
              position: 'absolute', left: `${t.x}%`, top: `${t.y}%`,
              /* O MESMO transform inline do mapa de verdade: é ele que
                 obriga o recuo a entrar por variável. */
              transform: 'translate(-50%, -50%) translate(var(--golpe-x, 0px), var(--golpe-y, 0px))',
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3,
              zIndex: 5,
            }}
          >
            <span
              data-token-corpo={t.id}
              style={{
                width: t.size, height: t.size, borderRadius: '50%',
                border: `2px solid ${t.tipo === 'inimigo' ? '#E8193C' : '#A855F7'}`,
                background: t.tipo === 'inimigo'
                  ? 'radial-gradient(circle at 40% 30%,#5a1724,#1b0810)'
                  : 'radial-gradient(circle at 40% 30%,#3b1b5e,#120725)',
                display: 'grid', placeItems: 'center',
                fontFamily: 'Cinzel,serif', fontSize: 11, color: '#d9c7e8',
              }}
            >
              {t.nome.slice(0, 2).toUpperCase()}
            </span>
            <b
              data-token-nome={t.id}
              style={{
                fontFamily: 'Cinzel,serif', fontSize: 10, color: '#b7a6c0',
                background: 'rgba(5,2,11,.8)', padding: '2px 6px', borderRadius: 5, whiteSpace: 'nowrap',
              }}
            >
              {t.nome}
            </b>
          </div>
        ))}
        <GolpeNoMapa
          moldura={MOLDURA}
          tokens={TOKENS}
          sistema={{ dados: { notacao: 'd20' } }}
          aoAtingir={reagir}
        />
      </div>

      <div style={{ marginTop: 12, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {[
          ['Comum d12', { habilidade: 'Golpe de Lâmina', tipo: 'comum', dado: 12 }],
          ['Especial d16', { habilidade: 'Corte Espiral', tipo: 'especial', dado: 16 }],
          ['Ultimate d20', { habilidade: 'Lâmina Cósmica', tipo: 'ultimate', dado: 20 }],
          ['Falha d10 (raspou)', { habilidade: 'Golpe de Lâmina', tipo: 'comum', dado: 10 }],
          ['Falha d1 (nem perto)', { habilidade: 'Golpe de Lâmina', tipo: 'comum', dado: 1 }],
        ].map(([rotulo, args]) => (
          <button
            key={rotulo}
            id={'b-' + rotulo.split(' ')[0].toLowerCase() + '-' + args.dado}
            type="button"
            onClick={() => window.golpear(args)}
            style={{
              border: '1px solid rgba(168,85,247,.3)', background: 'rgba(168,85,247,.08)',
              color: '#b999d0', borderRadius: 8, padding: '7px 11px',
              fontFamily: 'Cinzel,serif', fontSize: 10, cursor: 'pointer',
            }}
          >
            {rotulo}
          </button>
        ))}
      </div>
      <pre id="ultimo" style={{ color: '#6b6276', fontSize: 11 }}>{JSON.stringify(ultimo)}</pre>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<Bancada />);
