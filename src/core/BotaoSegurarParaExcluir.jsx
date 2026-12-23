import { useCallback, useEffect, useReducer, useRef } from 'react';
import Icone from './Icone.jsx';
import {
  DURACAO_PADRAO, ENCHENDO, ESTADO_INICIAL, FEITO,
  marcasDoBotao, proximoEstado,
} from './segurarParaExcluir.mjs';
import './segurarParaExcluir.css';

/**
 * O BOTÃO QUE PRECISA SER SEGURADO
 *
 * ═══════════════════════════════════════════════════════════════════
 * O QUE ELE SUBSTITUI
 * ═══════════════════════════════════════════════════════════════════
 *
 * Um `✕` sem rótulo que apagava conteúdo na hora, do lado de um `✕` sem
 * rótulo que só fechava o painel. Agora é ícone de lixeira, palavra ao
 * lado, e 1,2 segundo de dedo em cima — os três juntos, porque cada um
 * sozinho já falhou em algum lugar: só o tempo não diz o que o botão faz,
 * e só o ícone não impede o toque por acidente.
 *
 * ═══════════════════════════════════════════════════════════════════
 * COMO USAR
 * ═══════════════════════════════════════════════════════════════════
 *
 *     <BotaoSegurarParaExcluir rotulo="Apagar página" aoExcluir={() => del(p.id)} />
 *
 * `aoExcluir` é chamado UMA VEZ, e só quando o tempo inteiro passou. Não
 * há `onClick`: um clique seco neste botão não faz absolutamente nada, de
 * propósito.
 *
 * ═══════════════════════════════════════════════════════════════════
 * DETALHES QUE PARECEM DETALHE E NÃO SÃO
 * ═══════════════════════════════════════════════════════════════════
 *
 * · O estado inteiro vive em `segurarParaExcluir.mjs`, puro. A garantia
 *   "soltar antes não apaga" é cobrada sem navegador, em `node --test`.
 *
 * · `preventDefault` no `keydown` existe por dois motivos de uma vez:
 *   Espaço rolaria a página, e tanto Espaço quanto Enter gerariam um
 *   `click` sintético no botão — ou seja, o teclado teria uma porta dos
 *   fundos que o dedo não tem.
 *
 * · `stopPropagation` no ponteiro E no clique. A linha da página do Livro
 *   abre e fecha quando se clica nela; sem isto, apagar também abriria o
 *   acordeão embaixo, e o conteúdo apareceria no mesmo quadro em que
 *   sumiu.
 */
export default function BotaoSegurarParaExcluir({
  aoExcluir,
  rotulo = 'Apagar',
  titulo = '',
  duracao = DURACAO_PADRAO,
  compacto = false,
  icone = 'lixeira',
  className = '',
  disabled = false,
}) {
  const [estado, despachar] = useReducer(proximoEstado, ESTADO_INICIAL);

  /* Quantos disparos já viraram chamada. O contador é do estado; este ref
     é a memória de quais já foram atendidos, para que nem um `useEffect`
     repetido nem uma remontagem do StrictMode apaguem a mesma coisa duas
     vezes. */
  const jaAtendidos = useRef(0);
  const excluirRef = useRef(aoExcluir);
  excluirRef.current = aoExcluir;

  const comecar = useCallback((evento) => {
    if (disabled) return;
    evento.stopPropagation();
    evento.preventDefault();
    despachar({
      tipo: evento.type === 'keydown' ? 'tecla' : 'pressionar',
      agora: evento.timeStamp || Date.now(),
      key: evento.key,
      repeat: evento.repeat,
      duracao,
    });
  }, [disabled, duracao]);

  const soltar = useCallback((evento) => {
    despachar({ tipo: 'soltar', agora: evento?.timeStamp || Date.now() });
  }, []);

  /* O relógio. Nasce quando a fase vira `enchendo` e morre com ela — sair
     da tela no meio do aperto não pode deixar um timer vivo apagando
     coisa depois. E mesmo que deixasse, `completar` fora de `enchendo`
     não conta: a máquina pura fecha essa porta de novo, por dentro. */
  useEffect(() => {
    if (estado.fase !== ENCHENDO) return undefined;
    const relogio = setTimeout(
      () => despachar({ tipo: 'completar', agora: Date.now() }),
      estado.duracao,
    );
    return () => clearTimeout(relogio);
  }, [estado.fase, estado.comecouEm, estado.duracao]);

  /* Encheu: avisa o aparelho, chama quem pediu, e marca o assentar para
     sair em seguida. A vibração é curta de propósito — 18ms é o toque que
     confirma sem virar alarme. */
  useEffect(() => {
    if (estado.disparos <= jaAtendidos.current) return undefined;
    jaAtendidos.current = estado.disparos;
    try { navigator.vibrate?.(18); } catch { /* aparelho sem vibração */ }
    excluirRef.current?.();
    const limpar = setTimeout(() => despachar({ tipo: 'assentou' }), 380);
    return () => clearTimeout(limpar);
  }, [estado.disparos]);

  const marcas = marcasDoBotao(estado);
  const nome = String(rotulo || 'Apagar');

  return (
    <button
      type="button"
      className={`segurar-excluir ${className}`.trim()}
      data-enchendo={marcas.enchendo}
      data-feito={marcas.feito}
      data-tamanho={compacto ? 'compacto' : 'normal'}
      style={{ '--tempo': marcas['--tempo'], '--drenar': marcas['--drenar'] }}
      disabled={disabled}
      title={titulo || `${nome} — segure para confirmar`}
      aria-label={`${nome}. Segure para confirmar.`}
      onPointerDown={comecar}
      onKeyDown={comecar}
      onPointerUp={soltar}
      onPointerLeave={soltar}
      onPointerCancel={soltar}
      onKeyUp={soltar}
      onBlur={soltar}
      onClick={e => { e.stopPropagation(); e.preventDefault(); }}
    >
      <Icone nome={icone} tamanho={compacto ? 14 : 16} />
      <span className="segurar-excluir-rotulo">{nome}</span>
    </button>
  );
}

export { ENCHENDO, FEITO };
