/**
 * O QUE O MESTRE PÔS, DESENHADO SOBRE O MAPA
 *
 * Cada peça é um `<span>` posicionado em porcentagem, pintado só com CSS.
 * Nenhuma imagem: um tufo de grama em PNG seria mais um arquivo para
 * baixar, e em gradiente ele acompanha o tamanho sem borrar.
 *
 * O tamanho e a força entram como variáveis CSS em vez de estilo pronto.
 * Assim a folha de estilo decide o que cada tipo FAZ com eles — uma vela
 * cresce pouco e brilha muito, uma pedra cresce e não brilha nada — sem
 * que este arquivo precise saber de nenhum dos dois.
 */
import React from 'react';
import { pecasDoMapa, ehLuz, brilhoDasLuzes } from './ambientacao.mjs';
import './camada-de-ambientacao.css';

export default function CamadaDeAmbientacao({ pecas, mapaId, ajuste, selecionada, editando }) {
  const visiveis = pecasDoMapa(pecas, mapaId);
  const brilho = brilhoDasLuzes(ajuste);
  if (!visiveis.length) return null;

  /* UMA CAMADA DE LUZ, NÃO QUARENTA
     Cada luz misturava em `screen` contra o que estivesse atrás dela.
     Isso obriga o compositor a LER o fundo da página embaixo de cada
     peça, a cada quadro. Com quarenta peças, quarenta leituras — e o
     editor permite quarenta por mapa. Medido: 40 peças dobravam o tempo
     de quadro sozinhas, e o ajuste de intensidade por cima dobrava de
     novo (50ms por quadro num fundo VAZIO).
     Agora as luzes vão juntas dentro de um grupo que mistura UMA vez.
     Entre elas a soma acontece dentro do grupo, que já é uma superfície
     na memória de vídeo, em vez de contra a página inteira. É a mesma
     correção que a atmosfera da casa recebeu em `.atm-luzes`. */
  /* Só a luz ACESA entra no grupo que soma. A apagada é uma forma
     ESCURA — o marco da lâmpada que a mesa precisa ter visto antes de
     alguém ligar o gerador — e somar escuro a um fundo escuro não
     desenha nada: dentro do grupo ela sumiria. Fica de fora, misturando
     normal, e não custa quase nada porque não anima. */
  const luzesAcesas = visiveis.filter(p => ehLuz(p) && p.ligada);
  const soltas = visiveis.filter(p => (ehLuz(p) && !p.ligada) || (!ehLuz(p) && p.ligada));

  /* As duas metades saem IRMÃS, não aninhadas. Filho não escapa da
     altura do pai: com o grupo das luzes dentro da `.amb`, pôr a `.amb`
     abaixo dos tokens levaria a luz junto. Lado a lado, cada uma fica na
     sua altura — as coisas embaixo das pessoas, a luz por cima de todos.
     Ver camada-de-ambientacao.css. */
  const marca = editando ? ' amb-editando' : '';
  return (
    <>
      {soltas.length > 0 && (
        <div className={`amb${marca}`} aria-hidden="true">
          {soltas.map(p => desenhar(p, selecionada, 1))}
        </div>
      )}
      {luzesAcesas.length > 0 && (
        <div className={`amb amb-luzes${marca}`} aria-hidden="true">
          {luzesAcesas.map(p => desenhar(p, selecionada, brilho))}
        </div>
      )}
    </>
  );
}

function desenhar(p, selecionada, brilho) {
  return (
    <span
      key={p.id || `${p.tipo}-${p.x}-${p.y}`}
      className={[
        'amb-peca', `amb-${p.tipo}`,
        p.ligada ? 'amb-on' : 'amb-off',
        selecionada === p.id ? 'amb-escolhida' : '',
      ].filter(Boolean).join(' ')}
      style={{
        left: `${p.x}%`,
        top: `${p.y}%`,
        '--amb-t': p.tamanho ?? 1,
        /* O brilho do ajuste entra aqui, multiplicando a força: para um
           halo que SOMA luz, clarear e aumentar a força são a mesma
           coisa, e isto não cria camada nenhuma. */
        '--amb-f': p.ligada ? (p.forca ?? 1) * brilho : 0,
      }}
    />
  );
}
