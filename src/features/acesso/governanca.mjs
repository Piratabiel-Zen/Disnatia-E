/**
 * A CHAVE DAS CONTAS NA DINASTIA E
 *
 * O pedido: contas e cadastro de participante na Dinastia E, "sim, mas
 * atrás de uma chave" — desligado por padrão, por mesa, com modo
 * convidado, de forma que a Dinastia E continue funcionando como hoje até
 * o Gabriel virar a chave.
 *
 * ONDE ESTÁ O PROBLEMA DE VERDADE, escrito sem enfeite: hoje a Dinastia E
 * não está protegida por regra nenhuma. O bloco dela em `firestore.rules`
 * libera leitura e escrita de tudo que não é de campanha nova — e nem
 * exige login. Isso está documentado lá como dívida conhecida, não como
 * descuido: as coleções são de quando o site tinha uma campanha só, e
 * trancá-las no meio da campanha derrubaria a mesa.
 *
 * Também é por isso que os itens vazavam. Não era bug da tela de itens:
 * `useMembro` devolve papel de Mestre para TODO visitante da campanha
 * primária, porque não há a quem perguntar. Conserto de tela ali esconde;
 * não impede.
 *
 * POR QUE UMA CHAVE E NÃO SIMPLESMENTE LIGAR: porque ligar sem chave é
 * migração destrutiva. Quem está no meio de uma sessão perde a mesa no
 * instante em que as regras sobem. A chave desligada é o estado de hoje,
 * byte por byte.
 *
 * ═══════════════════════════════════════════════════════════════════
 * A ESCADA, E POR QUE SÃO TRÊS DEGRAUS E NÃO DOIS
 * ═══════════════════════════════════════════════════════════════════
 *
 *   ABERTA        `contas` desligado. Exatamente o de hoje. É o padrão, e
 *                 é o que vale enquanto o documento não existir.
 *
 *   CONVIDADO     `contas` ligado, `visitantes` ligado. Qualquer um LÊ a
 *                 mesa; só quem está cadastrado ESCREVE. É o degrau que
 *                 o pedido chama de modo convidado, e é o que serve uma
 *                 mesa de primos que não quer criar conta: eles entram e
 *                 veem, e ninguém de fora mexe.
 *
 *   FECHADA       `contas` ligado, `visitantes` desligado. Só cadastrado
 *                 lê ou escreve.
 *
 * O degrau do meio existe porque sem ele a escolha seria entre "aberto
 * para o mundo" e "todo primo cria conta hoje à noite", e nenhuma das
 * duas é a mesa dele.
 *
 * ═══════════════════════════════════════════════════════════════════
 * A TRAVA CONTRA SE TRANCAR DO LADO DE FORA
 * ═══════════════════════════════════════════════════════════════════
 *
 * Este é o erro que eu precisaria cometer uma vez só para estragar a mesa
 * dele: ligar a chave sem que exista registro de Mestre. Aí o dono perde a
 * própria campanha, e não há tela que o deixe voltar — a tela que o
 * deixaria voltar também está trancada.
 *
 * Então ligar exige, nas REGRAS e não só na tela, que quem liga já esteja
 * cadastrado como Mestre. Não é conferência de cortesia: é a ordem dos
 * passos virada em condição. Primeiro você vira membro, depois a chave
 * aceita girar. Na ordem contrária, o servidor recusa.
 *
 * E o documento da chave continua LEGÍVEL em qualquer degrau. Sem isso, a
 * tela não teria como saber se deve pedir login — ela precisaria estar
 * logada para descobrir que precisa estar logada.
 */

/**
 * Onde a chave mora: COLEÇÃO PRÓPRIA, não um documento dentro de `config`.
 *
 * `config` cai no bloco aberto da Dinastia E nas regras, e regras se
 * SOMAM — uma regra estreita ao lado de uma larga não restringe nada. A
 * chave dentro de `config` seria uma chave que qualquer um gira, inclusive
 * para trancar o dono do lado de fora. É a mesma lição que já tinha feito
 * a pressão da cena sair de `config`, escrita lá no firestore.rules.
 */
export const COLECAO_GOVERNANCA = 'governanca';
export const DOC_GOVERNANCA = `${COLECAO_GOVERNANCA}/dinastia-e`;

/** O estado de hoje, e o que vale quando o documento não existe. */
export const GOVERNANCA_ABERTA = Object.freeze({ contas: false, visitantes: true });

export const DEGRAUS = Object.freeze({
  ABERTA: 'aberta',
  CONVIDADO: 'convidado',
  FECHADA: 'fechada',
});

/** O que cada degrau significa, em português, para a tela não inventar. */
export const EXPLICACAO = Object.freeze({
  aberta: {
    titulo: 'Aberta',
    resumo: 'Qualquer pessoa com o endereço lê e escreve. É como a mesa está hoje.',
    aviso: 'Sem cadastro, o site não tem a quem perguntar quem é Mestre — então ele trata todo mundo como Mestre.',
  },
  convidado: {
    titulo: 'Com convidado',
    resumo: 'Qualquer pessoa lê a mesa. Só quem você cadastrar escreve.',
    aviso: 'Serve para quem não quer criar conta: entra e vê, mas não mexe.',
  },
  fechada: {
    titulo: 'Fechada',
    resumo: 'Só quem você cadastrar lê ou escreve.',
    aviso: 'Quem não estiver cadastrado não vê a mesa — nem as crônicas.',
  },
});

/** Lê o documento com valores de reserva. Documento ausente = aberta. */
export function doBanco(dados) {
  if (!dados || typeof dados !== 'object') return { ...GOVERNANCA_ABERTA };
  return {
    contas: dados.contas === true,
    /* Reserva LIGADA de propósito: se o campo sumir, o degrau cai para o
       mais permissivo dos dois com conta, e não para o mais trancado.
       Campo faltando nunca deve trancar ninguém para fora. */
    visitantes: dados.visitantes !== false,
  };
}

export function paraOBanco(governanca) {
  const g = doBanco(governanca);
  return { contas: g.contas, visitantes: g.visitantes };
}

export function degrauDe(governanca) {
  const g = doBanco(governanca);
  if (!g.contas) return DEGRAUS.ABERTA;
  return g.visitantes ? DEGRAUS.CONVIDADO : DEGRAUS.FECHADA;
}

export function governancaDoDegrau(degrau) {
  if (degrau === DEGRAUS.CONVIDADO) return { contas: true, visitantes: true };
  if (degrau === DEGRAUS.FECHADA) return { contas: true, visitantes: false };
  return { ...GOVERNANCA_ABERTA };
}

/* ═══════════════════════════════════════════════════════════════════
   QUEM É QUEM, EM CADA DEGRAU
   ═══════════════════════════════════════════════════════════════════ */

export const PAPEIS = Object.freeze({
  MESTRE: 'mestre',
  JOGADOR: 'jogador',
  VISITANTE: 'visitante',
});

/**
 * O papel efetivo de alguém na Dinastia E.
 *
 * Com a chave desligada, todo mundo é Mestre — não por escolha, mas
 * porque é o que acontece hoje e mudar isso sem a chave É a migração
 * destrutiva que o pedido proíbe. A função devolve isso declarado em vez
 * de deixar implícito num `if` perdido num hook.
 */
export function papelNaDinastia(governanca, registro) {
  const g = doBanco(governanca);
  if (!g.contas) return PAPEIS.MESTRE;
  const papel = String(registro?.papel || '').trim();
  if (papel === PAPEIS.MESTRE || papel === PAPEIS.JOGADOR) return papel;
  return PAPEIS.VISITANTE;
}

/** Pode ler a mesa? */
export function podeLer(governanca, registro) {
  const g = doBanco(governanca);
  if (!g.contas) return true;
  if (papelNaDinastia(g, registro) !== PAPEIS.VISITANTE) return true;
  return g.visitantes;
}

/** Pode escrever na mesa? Visitante nunca escreve — é o que o modo é. */
export function podeEscrever(governanca, registro) {
  const g = doBanco(governanca);
  if (!g.contas) return true;
  return papelNaDinastia(g, registro) !== PAPEIS.VISITANTE;
}

/**
 * Pode girar a chave?
 *
 * A trava contra se trancar do lado de fora. Enquanto a chave está
 * desligada não há a quem perguntar, então a tela pede o cadastro ANTES —
 * e a regra do servidor cobra o mesmo, para que a ordem não dependa da
 * tela ter sido escrita direito.
 */
export function podeGirarAChave(governanca, registro) {
  const g = doBanco(governanca);
  const ehMestreCadastrado = String(registro?.papel || '') === PAPEIS.MESTRE;
  if (!g.contas) {
    return ehMestreCadastrado
      ? { pode: true }
      : {
        pode: false,
        motivo: 'Antes de ligar, cadastre-se como Mestre desta mesa. '
          + 'Ligar sem isso trancaria você para fora da sua própria campanha, '
          + 'e a tela que desfaria isso também ficaria trancada.',
      };
  }
  return ehMestreCadastrado
    ? { pode: true }
    : { pode: false, motivo: 'Só o Mestre cadastrado muda isto.' };
}

/**
 * O que muda para quem está na mesa agora, em palavras, antes de girar.
 *
 * Ninguém deve descobrir o efeito de uma chave depois de girá-la. Devolve
 * uma lista de frases, não um parágrafo, porque a tela mostra uma por
 * linha e o Gabriel precisa poder ler item por item.
 */
export function oQueMudaAoGirar(de, para) {
  const antes = degrauDe(de);
  const depois = degrauDe(para);
  if (antes === depois) return [];
  const frases = [];

  const abriaConta = antes === DEGRAUS.ABERTA;
  if (abriaConta) {
    frases.push('Quem estiver com a mesa aberta agora passa a precisar de conta para escrever.');
    frases.push('Os papéis passam a valer: quem não for cadastrado deixa de ser tratado como Mestre.');
  }
  if (depois === DEGRAUS.ABERTA) {
    frases.push('A mesa volta a aceitar qualquer pessoa com o endereço, lendo e escrevendo.');
    frases.push('Os papéis param de valer: todo visitante volta a ser tratado como Mestre.');
  }
  if (depois === DEGRAUS.FECHADA) {
    frases.push('Quem não estiver cadastrado deixa de ver a mesa, inclusive as crônicas.');
  }
  if (depois === DEGRAUS.CONVIDADO && antes === DEGRAUS.FECHADA) {
    frases.push('Qualquer pessoa com o endereço volta a poder ler a mesa, sem escrever.');
  }

  /* O que NÃO muda, e precisa ser dito: a pergunta que vem depois de
     "fecha a mesa?" é sempre "e some alguma coisa?". */
  frases.push('Nada é apagado: fichas, crônicas, mapas e personagens ficam onde estão.');
  return frases;
}

/* ═══════════════════════════════════════════════════════════════════
   O CADASTRO
   ═══════════════════════════════════════════════════════════════════ */

/** Onde os membros da Dinastia E moram — o mesmo lugar das outras mesas. */
export const CAMPANHA_PRIMARIA = 'dinastia-e';

export function caminhoDoMembro(uid) {
  return `campaigns/${CAMPANHA_PRIMARIA}/membros/${String(uid || '').trim()}`;
}

export function membroNovo({ uid, nome, papel = PAPEIS.JOGADOR, fichaId = '' } = {}) {
  const id = String(uid || '').trim();
  if (!id) return null;
  const limpo = String(papel) === PAPEIS.MESTRE ? PAPEIS.MESTRE : PAPEIS.JOGADOR;
  return {
    uid: id,
    nome: String(nome || '').trim().slice(0, 80),
    papel: limpo,
    /* O vínculo com a ficha é o que faz os itens chegarem a quem é dono
       dela. Sem conta, a tela de itens identifica pela ficha justamente
       porque é a identidade que a mesa tem hoje; com conta, o vínculo
       passa a existir de verdade e os dois caminhos se encontram. */
    fichaId: String(fichaId || '').trim(),
  };
}

/**
 * A mesa ficaria sem Mestre se este membro saísse ou virasse jogador?
 *
 * Mesma família de erro da chave: uma mesa sem Mestre é uma mesa que
 * ninguém reabre.
 */
export function ficariaSemMestre(membros, uid, papelNovo = null) {
  const lista = Array.isArray(membros) ? membros : [];
  const mestres = lista.filter(m => String(m?.papel) === PAPEIS.MESTRE);
  const saindo = mestres.some(m => String(m?.uid) === String(uid));
  if (!saindo) return false;
  if (papelNovo === PAPEIS.MESTRE) return false;
  return mestres.length <= 1;
}
