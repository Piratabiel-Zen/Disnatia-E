// QUEM ESTÁ ABRINDO O ARQUIVO
//
// O Arquivo nasceu dentro do CAIN e por isso pergunta a identidade a um lugar
// só: `useMembro()`, que lê `campaigns/{mesa}/membros/{uid}`. Ligar a aba na
// Dinastia E sem passar por aqui NÃO funcionaria — funcionaria ao contrário,
// que é pior, porque a tela abriria bonita e entregaria tudo.
//
// ───────────────────────────────────────────────────────────────────────
// A RAZÃO TÉCNICA DE A ABA ESTAR PRESA NO CAIN
// ───────────────────────────────────────────────────────────────────────
//
// Não é escopo de coleção. `col('documentos')` já funciona nas duas mesas: a
// Dinastia E usa o caminho sem prefixo e o CAIN usa `c__arquivo-de-veneza__`.
// São dois problemas de PAPEL e de ENDEREÇO, nesta ordem de gravidade:
//
// 1. NA DINASTIA E, COM A CHAVE DE CONTAS DESLIGADA, TODO MUNDO É MESTRE.
//    `useMembro` devolve `{ uid: 'dinastia-e', papel: 'mestre' }` para
//    qualquer visitante — está escrito no cabeçalho dele, e é o mesmo motivo
//    que já tinha feito os itens aparecerem para a mesa inteira. Com isso,
//    `ehMestre(membro)` seria verdade para cada jogador: a gaveta abriria no
//    modo Mestre, com os botões de liberar e com os documentos GUARDADOS à
//    vista. A revelação progressiva não existe numa mesa onde todos são o
//    Mestre.
//
//    A Dinastia E tem papel de verdade, só que em outro lugar: `masterMode`
//    (a senha de Mestre) e `access.role`, que o App já entrega como prop para
//    cada página. É daí que o papel sai aqui.
//
// 2. O ENDEREÇO DE ENTREGA NÃO É O MESMO NAS DUAS MESAS.
//    No CAIN a liberação por pessoa é gravada pelo `dono` da ficha — o uid da
//    conta amarrada a ela. A ficha da Dinastia E (coleção `sheets`) NÃO TEM
//    campo `dono`: `dono` só existe em `fichaCain.mjs`. Quem entra na Dinastia
//    E escolhe uma ficha na porta e fica com `access.sheetId`. Então ali o
//    endereço é o ID DA FICHA.
//
//    Sem isto, a lista "quem recebe" do Mestre abriria vazia (nenhuma ficha
//    tem dono) e `liberadoPara` seria preenchido com `'dinastia-e'`, que é a
//    mesma string para todos — liberar "só para o Jansen" liberaria para a
//    mesa inteira sem dizer.
//
// ───────────────────────────────────────────────────────────────────────
// O QUE ESTE ARQUIVO NÃO RESOLVE, E É PRECISO DIZER
// ───────────────────────────────────────────────────────────────────────
//
// Na Dinastia E o servidor NÃO guarda o segredo. `firestore.rules` restringe
// `documentos` por documento apenas quando a coleção casa com
// `c__[a-z0-9-]+__documentos`; a coleção sem prefixo cai no bloco aberto da
// Dinastia E, e regras se somam — a estreita ao lado da larga não restringe
// nada. Quem abrir o console lê o arquivo inteiro.
//
// Isso é a dívida já documentada do bloco aberto, e NÃO se conserta daqui:
// trancar a coleção exigiria `membro('dinastia-e')`, ou seja, login — e a
// Dinastia E não exige login hoje. Com a chave de contas desligada não existe
// Mestre cadastrado, então a mesma regra que protegeria o segredo trancaria o
// Gabriel fora do próprio arquivo. A ordem segura é: girar a chave de contas,
// cadastrar o Mestre, depois apertar a regra.
//
// Até lá o Arquivo da Dinastia E esconde na tela e avisa o Mestre disso, em
// vez de prometer o que não cumpre.

/**
 * O papel e a identidade de quem abriu o Arquivo nesta mesa.
 *
 * `membro` vem de `useMembro()`; `masterMode` e `access` vêm das props que o
 * App já passa para toda página. Fora da campanha principal nada muda: o CAIN
 * continua com o registro de membro, que lá é real.
 */
export function quemAbreOArquivo({ membro = null, primaria = false, masterMode = false, access = null } = {}) {
  if (!primaria) return membro;
  if (!membro) return null;

  // A senha de Mestre é o que faz Mestre na Dinastia E. `access.role` sozinho
  // não basta: o App só considera a sessão pronta com `masterMode` ligado, e
  // exigir os dois aqui impede que um `access` velho guardado no navegador
  // reabra a gaveta do Mestre sem a senha.
  const mestre = masterMode === true && access?.role === 'master';

  // O endereço: a ficha para quem joga, o registro de visitante para quem
  // assiste. Nunca o uid, que nesta mesa é a mesma string para todos.
  const endereco = access?.role === 'player' ? String(access.sheetId || '')
    : access?.role === 'visitor' ? `v:${String(access.visitorId || '')}`
    : String(membro.uid || 'dinastia-e');

  return {
    ...membro,
    uid: mestre ? String(membro.uid || 'dinastia-e') : endereco,
    papel: mestre ? 'mestre' : 'jogador',
    nome: access?.name || membro.nome || '',
  };
}

/**
 * Para que endereço esta ficha recebe documento.
 *
 * Devolve vazio quando não há para onde entregar — no CAIN, ficha sem conta
 * amarrada. Quem chama filtra por isso: oferecer ao Mestre um nome que não
 * recebe nada é prometer uma entrega que não acontece.
 */
export function enderecoDaFicha(ficha, primaria = false) {
  if (!ficha) return '';
  return primaria ? String(ficha.id || '') : String(ficha.dono || '').trim();
}

/** Nome por endereço, para o resumo "Só para o Jansen" sair legível. */
export function nomesPorEndereco(fichas = [], primaria = false, semNome = 'sem nome') {
  const mapa = {};
  for (const f of (Array.isArray(fichas) ? fichas : [])) {
    const endereco = enderecoDaFicha(f, primaria);
    if (endereco) mapa[endereco] = f.nome || semNome;
  }
  return mapa;
}
