/* QUANDO A MESA PAROU
 *
 * Quem volta depois de um mês abre a Sessão Atual procurando uma coisa antes
 * de todas: quando foi a última vez. A tela mostrava título, local e objetivo,
 * todos escritos à mão, e nenhuma data — enquanto `config/session` já gravava
 * `updatedAt` e `startedAt` (ExperienceKit.jsx). O dado existia e ninguém o
 * mostrava.
 *
 * Este módulo só traduz o carimbo em uma linha de texto. Ele não busca nada e
 * não escreve nada.
 *
 * O CASO QUE MAIS IMPORTA É O DA DATA QUE NÃO EXISTE. Mesa nova, mesa que
 * nunca abriu sessão, documento sem o campo, carimbo em segundos em vez de
 * milissegundos, string vazia: em todos, isto devolve `null` e a tela não
 * desenha linha nenhuma. Nada de "Invalid Date", nada de "31 de dezembro de
 * 1969", nada de data inventada.
 */

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const DIA_MS = 24 * 60 * 60 * 1000;

/* Carimbo anterior a 2015 não é desta mesa. O caso real desse erro é o
   carimbo em SEGUNDOS: 1763000000 vira 21 de janeiro de 1970, e uma tela que
   acredita nele anuncia que a mesa parou há 56 anos. */
const CARIMBO_MAIS_ANTIGO_ACEITO = Date.UTC(2015, 0, 1);

const carimboValido = valor => {
  const n = Number(valor);
  return Number.isFinite(n) && n >= CARIMBO_MAIS_ANTIGO_ACEITO ? n : 0;
};

/** Meia-noite local do dia desse instante — para "ontem" ser o dia de ontem,
    e não "mais de 24 horas atrás". */
const inicioDoDia = data => new Date(data.getFullYear(), data.getMonth(), data.getDate()).getTime();

function distanciaEmPalavras(dias) {
  if (dias <= 0) return 'hoje';
  if (dias === 1) return 'ontem';
  if (dias <= 60) return `há ${dias} dias`;
  if (dias < 365) {
    const meses = Math.max(2, Math.round(dias / 30));
    return `há ${meses} meses`;
  }
  const anos = Math.floor(dias / 365);
  return anos === 1 ? 'há 1 ano' : `há ${anos} anos`;
}

function dataPorExtenso(data, referencia) {
  const dia = data.getDate();
  const mes = MESES[data.getMonth()];
  // O ano só aparece quando não é o ano corrente: dizer "de 2026" em dezembro
  // de 2026 é ruído, e omiti-lo em 2025 esconde o que importa.
  return data.getFullYear() === referencia.getFullYear()
    ? `${dia} de ${mes}`
    : `${dia} de ${mes} de ${data.getFullYear()}`;
}

/**
 * A linha de tempo da Sessão Atual, ou `null` quando não há data para mostrar.
 *
 * Sessão parada usa `updatedAt` (o último toque) e cai para `startedAt`.
 * Sessão aberta usa `startedAt`, porque o que interessa nela é desde quando.
 *
 * @returns {{iso:string,dia:string,distancia:string,texto:string,ativa:boolean}|null}
 */
export function quandoAMesaParou(session, agora = Date.now()) {
  const ativa = session?.active === true;
  const carimbo = ativa
    ? (carimboValido(session?.startedAt) || carimboValido(session?.updatedAt))
    : (carimboValido(session?.updatedAt) || carimboValido(session?.startedAt));
  if (!carimbo) return null;

  const data = new Date(carimbo);
  const referencia = new Date(agora);
  const dias = Math.round((inicioDoDia(referencia) - inicioDoDia(data)) / DIA_MS);
  const dia = dataPorExtenso(data, referencia);
  // Carimbo no futuro acontece por relógio errado. A data ainda é informação;
  // "há −3 dias" não é. Então mostra-se a data, sem a distância.
  const distancia = dias < 0 ? '' : distanciaEmPalavras(dias);

  let texto;
  if (ativa) {
    texto = distancia === 'hoje' || distancia === 'ontem'
      ? `Esta sessão está aberta desde ${distancia}`
      : `Esta sessão está aberta desde ${dia}${distancia ? `, ${distancia}` : ''}`;
  } else {
    texto = distancia === 'hoje' || distancia === 'ontem'
      ? `A mesa parou aqui ${distancia}`
      : `A mesa parou aqui em ${dia}${distancia ? `, ${distancia}` : ''}`;
  }

  return { iso: data.toISOString(), dia, distancia, texto, ativa };
}

export default quandoAMesaParou;
