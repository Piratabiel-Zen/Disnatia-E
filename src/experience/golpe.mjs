/**
 * O GOLPE: QUANTO ELE PESA NA TELA
 *
 * ═══════════════════════════════════════════════════════════════════
 * ISTO NÃO INVENTA REGRA DE CRÍTICO
 * ═══════════════════════════════════════════════════════════════════
 *
 * É o eixo do desenho, e precisa estar na primeira linha do arquivo para
 * ninguém alterar isto achando que está mexendo numa regra.
 *
 * A regra da Dinastia E continua intacta: 1–10 falha, 11–20 sucesso. Um 20
 * não dá dano extra, não ignora defesa, não muda custo, recarga nem
 * condição. O jogo resolve exatamente a mesma coisa num 11 e num 20.
 *
 * O que este arquivo decide é só O QUANTO A MESA VÊ. Um 11 passou raspando
 * e parece que passou raspando; um 20 passou muito além do necessário e a
 * tela diz isso. Nenhum número do jogo depende destas funções, e nenhuma
 * delas recebe ou devolve dano, PV, custo ou recarga.
 *
 * Se um dia o 20 passar a valer mais EM REGRA, isso é decisão de mesa e
 * mora no módulo do sistema, não aqui.
 *
 * ═══════════════════════════════════════════════════════════════════
 * POR QUE UM NÚMERO SÓ GOVERNA A CENA INTEIRA
 * ═══════════════════════════════════════════════════════════════════
 *
 * A grossura da lança, o quanto o alvo é jogado, quantas fagulhas saltam,
 * o tamanho do anel e o corpo do número saem TODOS da mesma força.
 *
 * A alternativa — cada efeito com a própria regrinha — produz o golpe
 * forte que é só "o fraco com mais partícula": muita coisa acontecendo e
 * nenhuma hierarquia. Com uma fonte só, aumentar a força aumenta tudo
 * junto, na mesma proporção, e a cena cresce como uma cena.
 */

/** O peso que cada tipo de habilidade traz de berço. */
export const PESO_DA_HABILIDADE = Object.freeze({
  comum: 0.42,
  normal: 0.42,
  especial: 0.68,
  combinada: 0.84,
  ultimate: 1.0,
});

/** A faixa de sucesso da mesa. Vem do sistema, não daqui — ver `faixaDaMesa`. */
export const FAIXA_PADRAO = Object.freeze({ minimoParaAcertar: 11, maximo: 20 });

/**
 * A faixa de acerto desta mesa.
 *
 * Lê do módulo do sistema quando ele declara, e só cai no padrão da
 * Dinastia E quando não há nada declarado. Cada mesa mantém as próprias
 * regras, e a animação não pode ser quem decide isso.
 */
export function faixaDaMesa(sistema) {
  const dados = sistema?.dados || {};
  const maximo = Number(dados.maximoDaFace) || Number(String(dados.notacao || '').replace(/^d/i, '')) || 20;
  const minimo = Number(dados.minimoParaAcertar) || Math.floor(maximo / 2) + 1;
  return Object.freeze({ minimoParaAcertar: minimo, maximo });
}

/**
 * A força do golpe, de 0 a 1.
 *
 * `absurdo` é o valor máximo do dado — o que o Gabriel chamou de "algo
 * absurdo". Ele é um SALTO e não o topo de uma rampa: um 20 não é "o 19 um
 * pouco mais", é outro acontecimento, e a tela trata assim.
 */
export function intensidadeDoGolpe(habilidade, valorDoDado, faixa = FAIXA_PADRAO) {
  const base = PESO_DA_HABILIDADE[String(habilidade)] ?? PESO_DA_HABILIDADE.comum;
  const { minimoParaAcertar, maximo } = faixa;

  /* Sem dado ainda: a força é a da habilidade, sem tempero. Acontece
     quando a habilidade é usada sem rolagem, e a tela não pode ficar
     esperando um dado que não vem.

     `null` e `''` precisam ser pegos ANTES do Number(): `Number(null)` é
     zero, e zero é um valor de dado perfeitamente plausível — ele cairia
     na falha em vez de em "ainda não rolaram". O teste pegou isto. */
  if (valorDoDado === null || valorDoDado === undefined || valorDoDado === '') {
    return Object.freeze({ forca: base * 0.75, absurdo: false, acertou: null, perto: 1 });
  }
  const d = Number(valorDoDado);
  if (!Number.isFinite(d)) return Object.freeze({ forca: base * 0.75, absurdo: false, acertou: null, perto: 1 });

  /* Na falha a força cai junto com o dado: um 1 sai mais fraco que um 10.
     Serve para a mesa sentir a diferença entre "quase" e "nem perto" — e
     não muda nada no jogo, que trata os dois como falha igual. */
  if (d < minimoParaAcertar) {
    /*
      A FALHA TEM DE PESAR MENOS QUE QUALQUER ACERTO.

      A primeira versão ia de 0,12 a 0,32, e o acerto mais fraco — um 11
      com habilidade comum — vale 0,21. Ou seja: falhar com 10 aparecia na
      tela com mais força do que acertar com 11. O teste pegou, e é o tipo
      de inversão que ninguém nota olhando, porque as duas cenas nunca
      acontecem lado a lado.

      O teto da falha agora é a metade do acerto mais fraco que existe
      (habilidade comum no mínimo da faixa), com folga.
    */
    const acertoMaisFraco = PESO_DA_HABILIDADE.comum * 0.5;
    const quaoPerto = Math.max(0, d - 1) / Math.max(1, minimoParaAcertar - 1);
    const piso = acertoMaisFraco * 0.3;
    const teto = acertoMaisFraco * 0.8;
    /*
      `perto` É A FALHA EM ESTADO LEGÍVEL.

      A força da falha vive num pedaço minúsculo da escala (de 0,06 a
      0,17), e toda medida que sai dela chega à tela achatada: entre um 1
      e um 10 o corpo do número muda dois pixels, que ninguém enxerga. A
      diferença existe no modelo e morria na renderização.

      Então a falha devolve TAMBÉM onde ela caiu dentro da própria faixa,
      de 0 a 1. Não é outra curva nem outra regra: é a mesma conta, numa
      escala em que a tela consegue mostrá-la.
    */
    return Object.freeze({
      forca: piso + quaoPerto * (teto - piso), absurdo: false, acertou: false, perto: quaoPerto,
    });
  }

  if (d >= maximo) {
    return Object.freeze({ forca: Math.min(1, base * 1.35), absurdo: true, acertou: true, perto: 1 });
  }

  const dentroDaFaixa = (d - minimoParaAcertar) / Math.max(1, maximo - 1 - minimoParaAcertar);
  return Object.freeze({
    forca: base * (0.5 + dentroDaFaixa * 0.5),
    absurdo: false,
    acertou: true,
    perto: 1,
  });
}

/**
 * Os números da cena, todos saindo da mesma força.
 *
 * Devolve pixels e contagens prontos, para o componente não fazer conta no
 * meio da animação.
 */
export function medidasDoGolpe(forca, absurdo = false) {
  const f = Math.max(0, Math.min(1, Number(forca) || 0));
  return Object.freeze({
    /* A lança. Abaixo de 8px ela lê como arranhão de cabelo e não como
       fogo — medido na tela, não estimado. */
    grossuraDaLanca: Math.round(8 + f * 26),
    /* Quanto quem bate recua antes de sair. */
    recuo: 5 + f * 9,
    /* Quanto o alvo é jogado, NA DIREÇÃO do golpe. */
    empurrao: absurdo ? 46 : 9 + f * 22,
    /* Quantas fagulhas saltam. */
    fagulhas: Math.round(4 + f * 12),
    /* Até onde o anel do impacto abre. */
    anel: Number((2.6 + f * 3.4).toFixed(2)),
    /* O corpo do número do dano. */
    corpoDoNumero: Math.round(21 + f * 24),
  });
}

/**
 * A que altura o número flutua, acima da cabeça do alvo.
 *
 * Ele NÃO nasce em cima do rosto: um algarismo plantado sobre o retrato
 * esconde justamente quem levou o golpe, e esse erro já foi cometido e
 * corrigido uma vez neste projeto. Ele também não cai por baixo, que é
 * onde moram o nome e a vida do token — no "V I N T E" a sobreposição com
 * o nome só foi resolvida empurrando a peça para longe dele.
 *
 * Então: acima, com folga que cresce junto com o corpo do número.
 */
export function alturaDoNumero(corpoDoNumero, tamanhoDoToken = 70) {
  const t = Number(tamanhoDoToken);
  const meioDoToken = Number.isFinite(t) && t > 0 ? t / 2 : 35;
  const corpo = Math.max(0, Number(corpoDoNumero) || 0);
  return Math.round(meioDoToken + 22 + corpo * 0.62);
}

/**
 * Quanto tempo a apresentação inteira leva, em milissegundos.
 *
 * Existe para quem chama saber quando a cena acabou sem cronometrar na
 * mão, e para o teste poder cobrar que o ataque comum TERMINA RÁPIDO — o
 * pedido diz isso com todas as letras, e um ataque comum lento é o que
 * deixa a mesa mais devagar.
 */
export const TEMPOS = Object.freeze({
  antecipacao: 180,
  rastro: 260,
  ateOContato: 330,
  reacao: 420,
  resultado: 950,
  pausaDoAbsurdo: 90,
  ondaDoAbsurdo: 1150,
  esperaPeloDado: 620,
});

/**
 * O SEGUNDO REGISTRO DE TEMPO.
 *
 * Final Fantasy IX resolveu isto em 2000 e ninguém melhorou desde: a
 * invocação inteira na primeira vez, a versão curta nas seguintes. O que
 * cansa a mesa não é a cena ser longa — é o vigésimo golpe custar o mesmo
 * que o primeiro.
 *
 * Um número só comanda o encurtamento, aqui e na folha: a cena toda toca
 * nesta fração do tempo. Dois relógios separados (um na folha, outro no
 * componente) sairiam de sincronia na primeira vez que alguém mexesse num
 * deles, e o resultado seria a cena sumindo no meio do próprio quadro.
 */
export const RITMO_CURTO = 0.55;

export function duracaoDoGolpe({ absurdo = false, esperaDado = true, curto = false } = {}) {
  const base = TEMPOS.ateOContato + TEMPOS.resultado;
  const extra = absurdo ? TEMPOS.ondaDoAbsurdo - TEMPOS.resultado + TEMPOS.pausaDoAbsurdo : 0;
  /* O absurdo NUNCA encurta, e por uma razão de desenho: ele é raro por
     construção, então nunca é ele que cansa. Encurtar o 20 natural seria
     cortar exatamente o momento pelo qual a mesa esperou.

     A versão curta também não espera o dado: na segunda vez a mesa já
     sabe o que a habilidade faz, e o que ela quer é o resultado. */
  if (curto && !absurdo) return Math.round(base * RITMO_CURTO);
  return base + Math.max(0, extra) + (esperaDado ? TEMPOS.esperaPeloDado : 0);
}

/**
 * ═══════════════════════════════════════════════════════════════════
 * O QUE JÁ APARECEU NESTA ABA
 * ═══════════════════════════════════════════════════════════════════
 *
 * Memória de UMA aba, como em `alvoDoGolpe.mjs`, e pelo mesmo motivo: não
 * é sincronização. Nada disto vai para o banco, atravessa a rede ou
 * sobrevive a um F5 — e não deve. Se a pessoa recarregou, a cena completa
 * de novo é um presente, não um defeito; e se duas pessoas estão na mesa,
 * cada tela conta a própria história, porque quem cansa é quem OLHOU.
 */
const jaVistasNaSessao = new Set();

/**
 * Como esta habilidade é reconhecida da próxima vez.
 *
 * Pelo NOME, não por quem usou: o que cansa é ver a mesma cena, e a cena
 * é da habilidade. "Lâmina Cósmica" do Ignácio e a do Kenai são a mesma
 * apresentação, e a segunda já é repetição para quem assiste.
 */
export function assinaturaDaHabilidade(acao) {
  const nome = String(acao?.abilityName || '').trim().toLowerCase();
  const tipo = String(acao?.abilityType || '').trim().toLowerCase();
  return nome ? `${tipo}|${nome}` : '';
}

/**
 * Esta apresentação toca inteira ou na versão curta?
 *
 * Consulta E marca: quem pergunta está prestes a mostrar. Separar as duas
 * coisas convidaria a perguntar sem marcar, e aí a primeira vez nunca
 * acabaria.
 */
export function ritmoDoGolpe(acao, { absurdo = false } = {}) {
  const assinatura = assinaturaDaHabilidade(acao);
  /* Sem nome não há o que lembrar — e, na dúvida, a cena completa, que é
     o pior caso de tempo e o melhor de leitura. */
  if (!assinatura) return 'completo';
  const estreia = !jaVistasNaSessao.has(assinatura);
  /* O absurdo marca também: depois de um 20, o 15 seguinte já é
     repetição. O que ele não faz é encurtar a si mesmo. */
  jaVistasNaSessao.add(assinatura);
  if (jaVistasNaSessao.size > 400) {
    jaVistasNaSessao.delete(jaVistasNaSessao.values().next().value);
  }
  return estreia || absurdo ? 'completo' : 'curto';
}

/** Zera a memória da aba. Existe para o teste e para a troca de mesa. */
export function esquecerRitmos() { jaVistasNaSessao.clear(); }

/**
 * O vetor do golpe, de quem bate até o alvo.
 *
 * É o que faz o golpe ter LADO: o recuo, o empurrão e o leque de fagulhas
 * saem todos daqui. Sem isso o impacto vira uma explosão redonda que não
 * diz de onde veio.
 */
export function vetorDoGolpe(de, para) {
  const dx = Number(para?.x) - Number(de?.x);
  const dy = Number(para?.y) - Number(de?.y);
  const dist = Math.hypot(dx, dy);
  /* Mesmo ponto, ou ponto inválido: devolve um vetor neutro em vez de NaN.
     A cena fica sem direção, que é feio, mas não quebra — e quebrar no
     meio de uma sessão é bem pior. */
  if (!Number.isFinite(dist) || dist < 0.5) {
    return Object.freeze({ ux: 1, uy: 0, distancia: 0, angulo: 0, valido: false });
  }
  return Object.freeze({
    ux: dx / dist,
    uy: dy / dist,
    distancia: dist,
    angulo: Math.atan2(dy, dx),
    valido: true,
  });
}

/**
 * Esta apresentação já tocou?
 *
 * Recarregar, reconectar, trocar de aba ou receber o mesmo resultado duas
 * vezes não pode duplicar nada. O projeto já tem portões para isso
 * (`createLiveEventGate`, `createLiveSnapshotGate`) e eles continuam sendo
 * a primeira linha; esta função é a segunda, dentro do componente, porque
 * um golpe é a junção de DOIS eventos — a habilidade e o dado — e a
 * dupla pode chegar repetida mesmo com cada metade passando pelo portão.
 */
export function chaveDoGolpe(acao, rolagem) {
  const a = String(acao?.id || '');
  const r = String(rolagem?.id || rolagem?._feedId || rolagem?.publishedAt || '');
  return a && r ? `${a}::${r}` : '';
}

/**
 * A rolagem pertence a esta habilidade?
 *
 * Junta os dois eventos sem inventar camada de sincronização: a rolagem
 * conta para a habilidade quando é do mesmo personagem e caiu numa janela
 * curta depois dela.
 *
 * A janela é generosa de propósito. Numa mesa real a pessoa aperta a
 * habilidade, fala, e só então joga o dado; apertado demais, o golpe
 * tocaria sem o resultado e a mesa veria uma coisa contradizer a outra.
 */
export const JANELA_DO_DADO = 25000;

export function rolagemDaAcao(acao, rolagem, janela = JANELA_DO_DADO) {
  if (!acao?.id || !rolagem) return false;
  const mesmaPessoa = String(rolagem.actorId || rolagem.sheetId || rolagem.autorId || '')
    === String(acao.actorId || '');
  if (!mesmaPessoa) return false;
  const tAcao = Number(acao.ts) || 0;
  const tDado = Number(rolagem.publishedAt) || Number(rolagem.ts) || 0;
  if (!tAcao || !tDado) return false;
  const atraso = tDado - tAcao;
  return atraso >= 0 && atraso <= janela;
}
