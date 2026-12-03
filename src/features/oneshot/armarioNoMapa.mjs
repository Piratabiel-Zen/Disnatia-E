/**
 * QUEM ESTÁ NO ARMÁRIO, SEGUNDO O MAPA
 *
 * O token sumir era decidido por um campo no próprio token (`hidden`). Na
 * mesa isso falhou em silêncio: quem aperta "Esconder" e não tem token
 * ligado à ficha via a tela do armário abrir normalmente, enquanto o
 * boneco continuava plantado no mapa para todo mundo. A pessoa achava que
 * estava escondida e não estava — o pior erro possível neste jogo.
 *
 * Agora o sumiço tem duas fontes, e basta uma:
 *
 *   - o campo do token, que o Mestre também usa para esconder um token
 *     qualquer na mão dele;
 *   - o REGISTRO do esconderijo, que nasce no clique e é o mesmo
 *     documento que o painel do vigia lê.
 *
 * O registro é por ficha, e o token sabe de que ficha é. Então, mesmo que
 * a gravação do token falhe ou o token nem esteja ligado, a mesa toda vê
 * a pessoa sumir — porque o que manda é o ato de se esconder, não o
 * estado de um campo.
 */
import { MOMENTOS } from './vigiaDoEsconderijo.mjs';

export const VISTA = Object.freeze({
  NORMAL: 'normal',
  FECHANDO: 'fechando',
  SUMIDO: 'sumido',
});

/** O registro de esconderijo de uma ficha, se houver. */
export function registroDaFicha(registros, fichaId) {
  const chave = String(fichaId || '');
  if (!chave) return null;
  return (registros || []).find(r => r && String(r.quem || '') === chave) || null;
}

/**
 * Como este token aparece nesta tela.
 *
 * `ehMinhaFicha` entra de fora: este módulo não sabe quem está olhando, e
 * não deveria saber. Quem se escondeu continua vendo o próprio boneco —
 * esconder-se de si mesma não é regra, é bug.
 */
export function vistaDoToken({ token, registro, ehMinhaFicha = false } = {}) {
  const estado = String(registro?.estado || '');
  const noArmario = estado === MOMENTOS.ENTRANDO || estado === MOMENTOS.ESCONDIDO;
  if (!token?.hidden && !noArmario) return VISTA.NORMAL;
  if (ehMinhaFicha) return VISTA.NORMAL;

  /* Enquanto entra, as portas correm por cima do boneco — é a cena que o
     Mestre narra por cima, e o tempo em que ainda dá para ser pega.
     Depois não sobra nada: nem porta, nem peça. Quem olha o mapa não sabe
     em que armário ela entrou, e é disso que o jogo vive. */
  if (estado === MOMENTOS.ENTRANDO) return VISTA.FECHANDO;
  return VISTA.SUMIDO;
}

/** Há quanto tempo as portas começaram a fechar, em segundos. */
export function segundosFechando(registro, agora = Date.now()) {
  const inicio = Number(registro?.em);
  if (!Number.isFinite(inicio) || !inicio) return 0;
  return Math.max(0, ((Number(agora) || Date.now()) - inicio) / 1000);
}
