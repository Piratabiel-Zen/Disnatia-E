import { useEffect, useRef, useState } from 'react';
import { MOMENTOS } from './vigiaDoEsconderijo.mjs';
import { linhaDaEspera } from './esperaNoEscuro.mjs';
import './esconderijo.css';

/**
 * DENTRO DO ARMÁRIO
 *
 * Esta é a única tela do sistema que BLOQUEIA de propósito, e o motivo é o
 * oposto do habitual: quem se escondeu não está mais vendo a casa. A fresta
 * entre as portas é tudo o que sobra — e é por ela que a sombra passa.
 *
 * Os três segundos e meio de espera são o recurso inteiro. Durante eles a
 * pessoa não pode fazer nada, não sabe o que vai acontecer, e vê uma sombra
 * atravessar a fresta devagar. Dar o resultado na hora transformaria a
 * decisão mais tensa da noite num aviso de sistema.
 *
 * QUEM DECIDE MUDOU, E ISSO MUDA A ESPERA
 *
 * O resultado era sorteado aqui, no começo, por um dado. Agora quem diz
 * é o MESTRE, pelo painel do vigia: ele sabe onde a coisa está, e o dado
 * não sabe. Esta tela deixou de perguntar ao acaso e passou a esperar
 * uma resposta — que é, por acaso, uma espera melhor: a pessoa não está
 * esperando um número cair, está esperando alguém do outro lado da porta
 * decidir se a encontrou.
 *
 * Enquanto o Mestre não responde, fica em "esperando". Não há tempo
 * máximo de propósito: a caçada tem o relógio dela, e inventar aqui um
 * segundo relógio faria a pessoa sair do armário sozinha no meio de uma
 * cena que o Mestre ainda está narrando. Sair continua possível pelo
 * botão — mas é uma escolha dela, não do sistema.
 *
 * ──────────────────────────────────────────────────────────────────────
 * A SAÍDA, QUE ESTAVA PROMETIDA NO PARÁGRAFO ACIMA E NÃO EXISTIA
 *
 * O botão de sair só era desenhado em "passou" e em "pego". Em
 * "esperando" — que é onde a pessoa fica enquanto o Mestre não decide,
 * ou seja, a maior parte do tempo — não havia botão nenhum. E o botão
 * "Sair do esconderijo" do mapa fica atrás de `!escondido`, então também
 * não estava lá.
 *
 * O efeito na mesa: o jogador apertava "Esconder", a tela fechava sobre
 * tudo e ele ficava preso até o Mestre responder. Recarregar o site era
 * a única saída, e recarregar no meio de uma cena é o oposto de imersão.
 * Pior: o comentário aqui em cima afirmava que a saída existia, então
 * quem lesse o código antes de rodá-lo não procuraria o defeito.
 *
 * Agora a saída existe em toda fase em que faz sentido, e o Escape
 * também serve. Ela continua discreta de propósito: sair é romper o
 * esconderijo, e tem de parecer uma decisão, não um "voltar".
 */
export default function Esconderijo({ registro, imagem = '', aoFechar }) {
  /* A fase vem do documento, não de um dado. `entrando` é a animação das
     portas; depois dela a tela espera o Mestre. */
  const estado = String(registro?.estado || '');
  const [entrou, setEntrou] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const tempos = useRef([]);

  useEffect(() => {
    tempos.current.push(setTimeout(() => setEntrou(true), 700));
    return () => tempos.current.forEach(clearTimeout);
  }, []);

  /* O Escape sai do armário. Esta tela cobre tudo com `position: fixed`,
     então sem uma tecla de saída ela é a única do site de onde não se sai
     pelo teclado — e numa mesa onde alguém joga de notebook com o mouse
     ocupado no mapa, isso basta para prender a pessoa. */
  useEffect(() => {
    const aoTeclar = (evento) => {
      if (evento.key !== 'Escape') return;
      evento.stopPropagation();
      aoFechar?.({ passou: null, porEscape: true });
    };
    window.addEventListener('keydown', aoTeclar, true);
    return () => window.removeEventListener('keydown', aoTeclar, true);
  }, [aoFechar]);

  const fase = !entrou ? 'entrando'
    : estado === MOMENTOS.ESCONDIDO ? 'passou'
    : estado === MOMENTOS.PEGO ? 'pego'
    : 'esperando';

  /* O relógio da espera. Um segundo de cada vez e só enquanto se espera:
     não existe tempo máximo, porque a caçada tem o relógio dela e um
     segundo relógio aqui tiraria a pessoa do armário no meio de uma cena
     que o Mestre ainda está narrando. Isto conta para ESCREVER, não para
     decidir — nada aqui resolve nada. */
  useEffect(() => {
    if (fase !== 'esperando') return undefined;
    const relogio = setInterval(() => setSegundos(s => s + 1), 1000);
    return () => clearInterval(relogio);
  }, [fase]);

  return (
    <div className="esc" data-fase={fase} role="dialog" aria-label="Escondido">
      {/* As duas portas. Fecham sobre a tela e deixam a fresta no meio. */}
      <i className="esc-porta esc-porta-e" aria-hidden="true" />
      <i className="esc-porta esc-porta-d" aria-hidden="true" />

      <div className="esc-fresta" aria-hidden="true">
        {/* DUAS SOMBRAS, E ELAS NÃO SE ALINHAM.
            Uma sombra só atravessava a fresta e sumia para sempre — era o
            que fazia a tela morrer. Agora passam duas, em 9s e em 13s: os
            dois ritmos só coincidem de novo depois de quase dois minutos,
            então o que se vê é alguém andando lá fora em intervalos
            irregulares, e não um pisca-pisca.
            Nenhuma delas sabe o fim: quem sabe é o Mestre. */}
        <i className="esc-sombra esc-sombra-a" />
        <i className="esc-sombra esc-sombra-b" />
      </div>

      {/* O QUADRO DO SUSTO.
          As portas abrindo para o nada era o momento mais fraco da cena:
          abriam, e não havia nada ali. Agora o que se vê é a coisa — a
          imagem que o Mestre escolheu, se escolheu alguma, e senão a
          silhueta desenhada. Ela vem de longe e chega perto rápido. */}
      {fase === 'pego' && (
        <div className="esc-coisa" aria-hidden="true">
          {imagem
            ? <img src={imagem} alt="" loading="lazy" decoding="async" />
            : (
              <svg viewBox="0 0 120 200" preserveAspectRatio="xMidYMax meet">
                <path
                  d="M60 14c13 0 21 11 21 25 0 9-3 15-7 20 14 7 24 21 26 41
                     l8 98H12l8-98c2-20 12-34 26-41-4-5-7-11-7-20 0-14 8-25 21-25Z"
                  fill="#0A0A0C"
                />
              </svg>
            )}
        </div>
      )}
      {fase === 'pego' && <i className="esc-clarao" aria-hidden="true" />}
      {/* UMA MÃO. Não a coisa inteira: uma mão só, do lado de fora,
          procurando a beirada da porta. O que não se vê é o que a mesa
          completa sozinha, e sempre com algo pior. */}
      {fase === 'pego' && (
        <svg className="esc-mao" viewBox="0 0 160 150" aria-hidden="true" preserveAspectRatio="xMinYMid meet">
          {/* Dedos apontando para DENTRO da tela, que é de onde a porta
              está sendo procurada. Formas separadas em vez de um contorno
              só: um contorno fechado nesta escala vira luva. */}
          <g>
            <rect x="0" y="40" width="74" height="70" rx="26" />
            <rect x="60" y="44" width="78" height="15" rx="7.5" />
            <rect x="60" y="63" width="92" height="16" rx="8" />
            <rect x="60" y="83" width="86" height="15" rx="7.5" />
            <rect x="58" y="101" width="66" height="14" rx="7" />
            {/* O polegar, embaixo e aberto: é ele que diz "mão" num
                vulto escuro. */}
            <rect x="26" y="96" width="62" height="17" rx="8.5"
              transform="rotate(26 26 96)" />
          </g>
        </svg>
      )}

      {/* A respiração: um clarão fraquíssimo no ritmo de quem prende o ar e
          solta devagar. É o único movimento durante a espera. */}
      <i className="esc-folego" aria-hidden="true" />

      <div className="esc-texto">
        {fase === 'entrando' && <p>Você entra e puxa a porta.</p>}
        {fase === 'esperando' && (
          <>
            {/* A `key` é o que faz a troca de linha ser VISTA.
                Sem ela o React só troca o texto dentro do mesmo nó, a
                animação não reinicia, e a frase muda entre dois piscares —
                ou seja, a prova de que a tela está viva passaria
                despercebida, que é o problema inteiro. */}
            <p className="esc-quieto" key={linhaDaEspera(segundos)}>
              {linhaDaEspera(segundos)}
            </p>
            {/* A SAÍDA DURANTE A ESPERA.
                Discreta, porque sair é romper o esconderijo e isso tem de
                parecer uma decisão. Mas presente, porque a alternativa —
                que era o que acontecia — é a pessoa recarregar o site no
                meio da cena. */}
            <button
              type="button" className="esc-sair-quieto"
              onClick={() => aoFechar?.({ passou: null })}
            >
              Empurrar a porta e sair
            </button>
          </>
        )}
        {fase === 'passou' && (
          <>
            <p className="esc-fim">Os passos se afastam. Nada vem.</p>
            <button type="button" onClick={() => aoFechar?.({ passou: true })}>Sair do armário</button>
          </>
        )}
        {fase === 'pego' && (
          <>
            {/* Duas linhas, e a segunda demora a aparecer: "Que pena…" é
                quase gentil, e é o silêncio depois dele que assusta. */}
            <p className="esc-pena">Que pena…</p>
            <p className="esc-achado" data-pego="">Você foi encontrado</p>
            <button type="button" onClick={() => aoFechar?.({ passou: false })}>Encarar</button>
          </>
        )}
      </div>
    </div>
  );
}
