// A MARCA DE NOVIDADE DO ARQUIVO
//
// O problema que isto resolve não é técnico, é de mesa: o Mestre libera um
// documento, ninguém fica sabendo, e na sessão seguinte alguém diz "liberei" e
// outro alguém diz "não chegou nada". A conversa mais repetida da mesa.
//
// A resposta é um ponto ao lado do que chegou desde a última vez que você
// olhou. E a resposta mora NO NAVEGADOR, de propósito:
//
//   - não custa nenhuma leitura nem escrita no Firestore;
//   - não precisa de push, e-mail nem servidor;
//   - é reversível: apagar a chave devolve o estado de antes;
//   - e um erro aqui não tem como perder dado da mesa, porque não há dado da
//     mesa aqui dentro — só ids e um carimbo de tempo.
//
// ───────────────────────────────────────────────────────────────────────
// POR QUE A CONTA NÃO É "liberado depois da sua última visita"
// ───────────────────────────────────────────────────────────────────────
//
// Essa era a ideia óbvia, e ela não fecha com os dados que existem. Um
// documento guarda `criadoEm`, nunca uma data de LIBERAÇÃO: `liberarParaTodos`
// e `alternarPessoa` mudam quem vê e não carimbam quando. Então comparar
// datas responderia "foi criado depois da sua visita", que é outra pergunta —
// o Mestre escreve a carta em março e entrega em julho.
//
// Carimbar a liberação resolveria, e custaria um campo novo escrito pelo
// Mestre. Mesmo assim continuaria errado em dois pontos:
//
//   1. `Date.now()` é o relógio de QUEM GRAVOU. O Mestre com o celular 40s
//      adiantado carimba o futuro, e aí nada mais parece novo para ninguém.
//   2. Liberar e DEPOIS guardar de volta, ou tirar uma pessoa da lista e
//      recolocar: a data vira sopa.
//
// Então a conta aqui é outra, e é mais direta: **novo é o que apareceu na SUA
// lista e você ainda não abriu.** Não depende de relógio nenhum, funciona para
// os documentos que já existem, e é exatamente a promessa que o ponto faz ao
// jogador — "isto você não leu".
//
// A data da última visita continua guardada, e tem um trabalho só, que é o
// mais importante de todos: distinguir a PRIMEIRA visita das outras.

/** Prefixo da chave. Versionado: um formato novo não lê o antigo torto. */
export const CHAVE_BASE = 'dinastia_arquivo_visita_v1';

/**
 * A chave é por MESA e por PESSOA.
 *
 * Por mesa porque o Arquivo de Veneza e a Dinastia E são gavetas diferentes, e
 * o `storageSuffix` do escopo já separa cache por mesa pelo mesmo motivo.
 *
 * Por pessoa porque o mesmo navegador atende mais de um jogador nesta mesa —
 * é o caso real do computador da sala. Duas pessoas no mesmo aparelho com a
 * MESMA identidade (a Dinastia E com a chave de contas desligada entrega
 * `uid: 'dinastia-e'` para todo mundo) compartilham a marca, e não há como
 * evitar isso sem conta de verdade. Fica registrado aqui em vez de virar
 * surpresa: é limite conhecido, não defeito escondido.
 */
export function chaveDaVisita(mesaId, quemId) {
  return `${CHAVE_BASE}:${String(mesaId || 'mesa')}:${String(quemId || 'anon')}`;
}

/** O estado de quem nunca abriu o Arquivo. `ultimaVisita: 0` é o sentinela. */
export const visitaVazia = () => ({ ultimaVisita: 0, vistos: [] });

/**
 * Lê o que veio do localStorage sem confiar em nada.
 *
 * Chave de localStorage é texto que qualquer coisa escreveu: versão velha do
 * site, outra aba, a extensão do navegador, o dedo no console. Um `JSON.parse`
 * direto aqui derruba a aba inteira do Arquivo por causa de uma vírgula. Lixo
 * vira primeira visita, que é o estado seguro: sem marca nenhuma.
 */
export function normalizarVisita(bruto) {
  if (!bruto || typeof bruto !== 'object') return visitaVazia();
  const ultima = Number(bruto.ultimaVisita);
  const vistos = Array.isArray(bruto.vistos)
    ? [...new Set(bruto.vistos.map(String).filter(Boolean))]
    : [];
  return {
    ultimaVisita: Number.isFinite(ultima) && ultima > 0 ? ultima : 0,
    vistos,
  };
}

export const primeiraVisita = visita => normalizarVisita(visita).ultimaVisita === 0;

/**
 * Quais documentos desta lista merecem o ponto.
 *
 * Recebe a lista JÁ FILTRADA pelo que esta pessoa pode ver. Nunca filtra
 * acesso aqui: quem decide quem-vê-o-quê é `core/acesso.mjs` e, de verdade, o
 * servidor. Esta função só decide o que é NOVO dentro do que já chegou.
 *
 * Os dois casos que apagariam o ponto se fossem decididos errado:
 *
 * PRIMEIRA VISITA → nada é novo.
 *   A tentação é marcar tudo, porque tecnicamente a pessoa não viu nada ainda.
 *   Mas uma lista inteira de pontos na primeira abertura não informa nada: o
 *   ponto vira enfeite, o jogador aprende que ele não quer dizer "chegou algo"
 *   e na terceira vez nem repara. O ponto só vale se for raro. Na primeira
 *   visita o Arquivo é o acervo, não a caixa de entrada.
 *
 * O MESTRE → nada é novo, nunca.
 *   Ele liberou. Marcar para quem acabou de liberar é avisar a pessoa do que
 *   ela mesma fez — e como ele mexe no Arquivo mais que todo mundo, seria
 *   justamente na tela dele que o ponto perderia o sentido primeiro. A gaveta
 *   dele já se organiza pelo que importa a ele: `ordenarParaMestre` põe o que
 *   ainda está guardado em cima.
 */
export function documentosNovos({ documentos = [], visita = null, mestre = false } = {}) {
  if (mestre) return [];
  const estado = normalizarVisita(visita);
  if (estado.ultimaVisita === 0) return [];
  const vistos = new Set(estado.vistos);
  return (Array.isArray(documentos) ? documentos : [])
    .map(d => String(d?.id || ''))
    .filter(id => id && !vistos.has(id));
}

/**
 * Primeira abertura: carimba a visita e dá por visto tudo que já estava lá.
 *
 * QUEM CHAMA ISTO PRECISA ESPERAR O PRIMEIRO RETRATO DO FIRESTORE. Chamar
 * antes, com a lista ainda vazia por não ter chegado, grava `vistos: []` e no
 * instante seguinte a lista inteira aparece como novidade — o defeito exato
 * que a decisão de cima existe para evitar, entrando pela porta dos fundos.
 * Por isso a página só chama depois que a escuta entregou alguma coisa, mesmo
 * que essa coisa seja uma lista vazia de verdade.
 *
 * Gaveta vazia na primeira visita é caso legítimo e fica correto: `vistos`
 * nasce vazio, a visita fica carimbada, e o primeiro documento que o Mestre
 * liberar depois disso ganha o ponto.
 */
export function assentarPrimeiraVisita(documentos = [], agora = Date.now()) {
  return {
    ultimaVisita: Number(agora) || 1,
    vistos: (Array.isArray(documentos) ? documentos : [])
      .map(d => String(d?.id || '')).filter(Boolean),
  };
}

/**
 * A pessoa abriu o documento: o ponto dele sai.
 *
 * QUANDO A MARCA SOME — a decisão, e as duas que foram recusadas:
 *
 *   ao ABRIR o documento  ← esta.
 *     É o único momento em que a pessoa de fato leu aquilo. O ponto promete
 *     "você não leu isto"; some quando a promessa deixa de valer, um a um.
 *
 *   ao SAIR da aba (recusada).
 *     Bater o olho na lista não é ler. O jogador abre o Arquivo no ônibus, vê
 *     três pontos, não tem tempo, fecha — e perderia os três. Pior: perderia
 *     exatamente na situação em que mais precisava deles.
 *
 *   NUNCA (recusada).
 *     O ponto se acumularia para sempre e viraria decoração permanente, que é
 *     o mesmo que não existir.
 */
export function marcarComoVisto(visita, id) {
  const estado = normalizarVisita(visita);
  const alvo = String(id || '');
  if (!alvo || estado.vistos.includes(alvo)) return estado;
  return { ...estado, vistos: [...estado.vistos, alvo] };
}

/**
 * Já foi visto?
 *
 * Existe para a tela saber se há o que gravar ANTES de gravar. Comparar as
 * referências de `marcarComoVisto` não serve: ela normaliza, então devolve um
 * objeto novo até quando não mudou nada — e cada clique num documento já lido
 * viraria uma escrita no localStorage.
 */
export function jaVisto(visita, id) {
  const alvo = String(id || '');
  return Boolean(alvo) && normalizarVisita(visita).vistos.includes(alvo);
}

/**
 * Fecha a visita: adianta o carimbo e PODA os ids que não existem mais.
 *
 * A poda é o que impede a chave de crescer para sempre. Sem ela, todo
 * documento que o Mestre tirar do arquivo deixaria o id para trás, e depois de
 * dois anos de mesa a chave seria uma lista de fantasmas. Com ela, o tamanho
 * fica preso ao tamanho do arquivo. Medido com ids do formato que
 * `documentoNovo` gera: 2 931 bytes para 200 documentos e 14 931 para 1 000,
 * contra o teto de 5 MiB do localStorage — 0,28% e 1,4%.
 *
 * `ultimaVisita` NÃO zera `vistos`, e é esse o ponto: sair da aba não apaga
 * marca nenhuma. Quem apaga é abrir o documento.
 */
export function fecharVisita(visita, documentos = [], agora = Date.now()) {
  const estado = normalizarVisita(visita);
  const existentes = new Set(
    (Array.isArray(documentos) ? documentos : []).map(d => String(d?.id || '')).filter(Boolean),
  );
  return {
    ultimaVisita: Number(agora) || estado.ultimaVisita || 1,
    vistos: estado.vistos.filter(id => existentes.has(id)),
  };
}

/* ───────────────────────── o depósito ───────────────────────── */

/**
 * O localStorage, ou um balde de memória quando ele não existe.
 *
 * APARELHO NOVO, NAVEGAÇÃO ANÔNIMA, WEBVIEW COM ARMAZENAMENTO BLOQUEADO: nos
 * três o `localStorage` some ou LANÇA ao ser tocado — e lançar dentro de um
 * `useEffect` apaga a tela, não só a marca. O balde de memória faz o Arquivo
 * se comportar como primeira visita a cada abertura: nenhum ponto, nunca um
 * ponto errado, e nunca uma tela branca.
 *
 * A degradação é sempre nessa direção, e é escolha: marca de menos é um
 * incômodo, marca de mais é uma mentira que ensina a ignorar o aviso.
 */
export function depositoDoNavegador(raiz = (typeof globalThis !== 'undefined' ? globalThis : null)) {
  try {
    // A LEITURA DA PROPRIEDADE FICA DENTRO DO `try`, e isso não é arrumação.
    //
    // No Safari em navegação privada `window.localStorage` não é undefined: é
    // um getter que LANÇA. Com esta linha um passo acima do try, a exceção
    // escapava da função inteira e levava a aba junto. Foi o teste de aparelho
    // sem depósito que encontrou — a primeira versão deste arquivo tinha o
    // defeito que ela existe para pegar.
    const loja = raiz && raiz.localStorage;
    // Toca de verdade: em alguns navegadores o objeto existe e só o ESCRITO
    // lança. Perguntar `if (localStorage)` não descobre isso.
    const sonda = `${CHAVE_BASE}:sonda`;
    loja.setItem(sonda, '1');
    loja.removeItem(sonda);
    return {
      duravel: true,
      ler(chave) {
        try { return JSON.parse(loja.getItem(chave) || 'null'); } catch (_) { return null; }
      },
      gravar(chave, valor) {
        // Cota estourada por outra coisa do site não pode derrubar o Arquivo.
        try { loja.setItem(chave, JSON.stringify(valor)); } catch (_) {}
      },
    };
  } catch (_) {
    const balde = new Map();
    return {
      duravel: false,
      ler: chave => (balde.has(chave) ? balde.get(chave) : null),
      gravar: (chave, valor) => { balde.set(chave, valor); },
    };
  }
}
