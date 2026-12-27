import { copiaFunda } from '../cenas/biblioteca.mjs';

/**
 * REAPROVEITAR INIMIGO
 *
 * Três capangas do mesmo tipo custavam, hoje, o formulário inteiro três
 * vezes — inclusive cada habilidade, com nome, dano, custo em VC,
 * cooldown e descrição. E a mesma criatura era digitada de novo no
 * bestiário, com a foto comprimida e guardada duas vezes.
 *
 * Este arquivo é a lógica dessas três coisas, sem React e sem Firestore,
 * para poder ser provada com `node --test`. O molde é
 * `src/features/cenas/biblioteca.mjs`, que é o único lugar do site onde
 * reaproveitar já tinha sido pensado a sério: cópia funda, id novo,
 * públicos zerados.
 *
 * ═══════════════════════════════════════════════════════════════════
 * 1. A CÓPIA
 *
 * As três armadilhas da biblioteca valem aqui igual:
 *
 * CÓPIA RASA. `{...inimigo}` compartilha o array `habilidades`. Mudar o
 * dano de uma habilidade do capanga 2 mudaria a do capanga 1, porque é o
 * mesmo objeto. Não dá erro: dá um defeito que só aparece na mesa.
 *
 * ID REPETIDO. Cópia com o mesmo id grava por cima do original. Ganham
 * id novo: a ficha e CADA habilidade própria — os cooldowns são
 * indexados por id de habilidade, então id repetido também significa
 * cooldown de um caindo no outro.
 *
 * ESTADO HERDADO. É o "público herdado" daqui. O que a ficha copiada não
 * pode trazer é o que pertence à LUTA que já aconteceu, não à criatura:
 *
 *  - `hp`: o original está com 4 de 30 porque apanhou na sessão passada.
 *    O capanga novo nasce inteiro, no máximo. HP máximo e bônus são da
 *    criatura e vêm junto.
 *  - `vigos`: mesmo motivo. Nasce com o vigor cheio.
 *  - `cooldowns`: recarga é de quem usou a habilidade. A cópia não usou.
 *  - `status`: veneno, sangramento e atordoamento são da luta.
 *  - `artefato_id`: os artefatos são relíquias únicas e reveladas uma a
 *    uma pelo Mestre. Duplicar a ficha entregaria uma segunda cópia da
 *    mesma relíquia sem ninguém pedir, e isso não se vê na tela — se o
 *    capanga novo deve portar algo, o Mestre escolhe de novo, em dois
 *    cliques.
 *
 * POSIÇÃO NO MAPA não precisa ser zerada aqui, e vale escrever por quê
 * para ninguém "consertar" isso depois: a posição do token não mora no
 * documento do inimigo, mora em `battlemap_tokens`. A ficha copiada
 * simplesmente ainda não tem token nenhum, em mapa nenhum.
 * ═══════════════════════════════════════════════════════════════════
 */

/** Campos que pertencem à luta e não à criatura. A cópia nasce sem eles. */
export const CAMPOS_DE_ESTADO = ['hp', 'vigos', 'cooldowns', 'status', 'artefato_id'];

const idNovo = (prefixo) => `${prefixo}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

/** O HP cheio de uma ficha: base mais bônus, igual ao que a tela calcula. */
export function hpCheio(inimigo) {
  const base = Number(inimigo?.hp_max ?? Math.max(10, Number(inimigo?.hp || 10)));
  return Math.max(1, base + Math.max(0, Number(inimigo?.hp_bonus || 0)));
}

/** O vigor cheio: o limite da mesa é 10. */
export function vigorCheio(inimigo) {
  return Math.max(0, Math.min(10, Number(inimigo?.vigos_max ?? 10)));
}

/**
 * O nome da cópia. "Capanga" vira "Capanga (2)"; com "Capanga (2)" já na
 * lista, vira "Capanga (3)". É o jeito de três capangas do mesmo tipo
 * ficarem distinguíveis na tira de ícones sem o Mestre digitar nada.
 */
export function nomeDaCopia(nomeOriginal, nomesExistentes = []) {
  const limpo = String(nomeOriginal || '').trim();
  const raiz = (limpo.replace(/\s*\((\d+)\)\s*$/, '') || 'Inimigo').trim();
  const usados = new Set(nomesExistentes.map((n) => String(n || '').trim().toLowerCase()));
  for (let n = 2; n < 999; n += 1) {
    const tentativa = `${raiz} (${n})`;
    if (!usados.has(tentativa.toLowerCase())) return tentativa;
  }
  return `${raiz} (${Date.now().toString(36)})`;
}

/**
 * Copia uma ficha de inimigo.
 *
 * `nomeBase` e `nomesExistentes` são os nomes COMO APARECEM na tela, que
 * para uma ficha vinculada não são os que estão gravados nela — o nome
 * vem do bestiário. Sem isso, duplicar três vezes a mesma criatura
 * vinculada daria três ícones com o mesmo nome na tira, que é
 * exatamente o problema de "três capangas do mesmo tipo".
 */
export function copiarInimigo(original, { nome, nomeBase, nomesExistentes = [], id } = {}) {
  const copia = copiaFunda(original || {});

  copia.id = id || idNovo('inimigo');
  copia.nome = nome || nomeDaCopia(nomeBase ?? original?.nome, nomesExistentes);
  copia.copiadoDe = original?.id ?? null;
  copia.criadoEm = Date.now();

  /* Ficha vinculada: o vínculo continua (a foto segue vindo do
     bestiário, sem ser copiada), mas o nome numerado passa a ser desta
     ficha. É o único campo que precisa divergir para o Mestre saber
     qual capanga é qual. */
  if (copia.bestiarioId) copia.sobrescritos = { ...(copia.sobrescritos || {}), nome: true };

  /* Cada habilidade própria ganha id novo. As de classe não entram aqui:
     elas são derivadas da classe na hora de desenhar, nunca gravadas. */
  copia.habilidades = (copia.habilidades || []).map((hab) => ({
    ...hab,
    id: idNovo('enemy_ab'),
    copiadaDe: hab.id ?? null,
  }));

  /* O estado da luta não vem junto. A ficha nasce inteira e descansada. */
  copia.hp = hpCheio(copia);
  copia.vigos = vigorCheio(copia);
  copia.cooldowns = {};
  copia.status = {};
  copia.artefato_id = '';

  return copia;
}

/**
 * ═══════════════════════════════════════════════════════════════════
 * 2. O VÍNCULO COM O BESTIÁRIO
 *
 * `enemies` e `bestiario` nasceram separadas e guardam quatro campos
 * iguais: nome, tipo, nível e foto. A foto é o caro — ela vai em base64
 * DENTRO do documento (ver `src/core/media.js`), então a mesma criatura
 * digitada nos dois lugares paga o peso da imagem duas vezes.
 *
 * O vínculo é um campo só, `bestiarioId`, e nada de dado existente se
 * move. Inimigo sem o campo continua funcionando exatamente como hoje:
 * `inimigoResolvido` devolve a ficha intacta quando não há vínculo.
 *
 * ACOMPANHA OU CONGELA? Acompanha, e o motivo é direto: se congelasse,
 * a foto continuaria copiada para dentro do inimigo e as duas cópias
 * começariam a divergir no primeiro retoque — que é exatamente o
 * problema que o vínculo existe para acabar. Quem corrige o nome da
 * criatura no bestiário quer o nome corrigido na ficha também.
 *
 * MAS CONGELA ONDE O MESTRE MANDAR. Um inimigo pode ser uma instância
 * diferente do tipo: "Besta das Sombras (ferida)", nível 3 de uma
 * criatura catalogada no 12 — e o nível mexe em mecânica, porque as
 * habilidades especiais de classe são filtradas por `req <= nivel`. Por
 * isso cada campo herdado pode ser SOBRESCRITO de propósito: ao editar
 * um campo herdado na ficha, o valor passa a ser dela e `sobrescritos`
 * registra isso. Os outros campos continuam seguindo o bestiário.
 *
 * O que NÃO fazemos, e é a armadilha do listener que grava de volta o
 * que acabou de ler: `inimigoResolvido` é só para DESENHAR. O objeto
 * salvo é sempre a ficha crua. Se o resultado resolvido fosse passado
 * para a gravação, o nome e a foto da criatura seriam copiados para
 * dentro do inimigo na primeira edição — a duplicação voltaria sozinha,
 * pela porta dos fundos.
 * ═══════════════════════════════════════════════════════════════════
 */

/** Os quatro campos que as duas coleções guardavam em dobro. */
export const CAMPOS_HERDADOS = ['nome', 'tipo', 'nivel', 'foto'];

const vazio = (valor) => valor === null || valor === undefined || valor === '';

/**
 * A ficha como ela deve APARECER: os campos herdados vindos da criatura,
 * menos os que a ficha sobrescreveu de propósito.
 *
 * Sem vínculo, ou com a criatura ainda não carregada, devolve a ficha
 * exatamente como está — é isso que mantém os inimigos antigos de pé.
 */
export function inimigoResolvido(inimigo, criatura) {
  if (!inimigo?.bestiarioId || !criatura) return inimigo;
  if (String(criatura.id) !== String(inimigo.bestiarioId)) return inimigo;

  const sobrescritos = inimigo.sobrescritos || {};
  const visao = { ...inimigo };
  const herdados = [];
  for (const campo of CAMPOS_HERDADOS) {
    if (sobrescritos[campo]) continue;
    if (vazio(criatura[campo])) continue;
    visao[campo] = criatura[campo];
    herdados.push(campo);
  }
  visao.camposHerdados = herdados;
  return visao;
}

/** Este campo está vindo do bestiário agora? Serve para a tela avisar. */
export function herdadoAgora(inimigo, criatura, campo) {
  const visao = inimigoResolvido(inimigo, criatura);
  return (visao?.camposHerdados || []).includes(campo);
}

/**
 * Edita um campo herdado: grava o valor NA FICHA e registra que ele não
 * segue mais o bestiário. Devolve a ficha crua, pronta para gravar.
 */
export function comSobrescrito(inimigo, campo, valor) {
  if (!CAMPOS_HERDADOS.includes(campo)) return { ...inimigo, [campo]: valor };
  return {
    ...inimigo,
    [campo]: valor,
    sobrescritos: { ...(inimigo?.sobrescritos || {}), [campo]: true },
  };
}

/** Volta a seguir o bestiário neste campo. */
export function voltarASeguir(inimigo, campo) {
  const sobrescritos = { ...(inimigo?.sobrescritos || {}) };
  delete sobrescritos[campo];
  return { ...inimigo, sobrescritos };
}

/**
 * Liga a ficha a uma criatura. Não apaga nada: o que já estava gravado
 * continua gravado (nada sai do Firebase), só deixa de ser o que aparece
 * na tela. A economia vem das fichas NOVAS, que nascem sem foto própria.
 */
export function vincularAoBestiario(inimigo, criatura) {
  if (!criatura) return inimigo;
  const sobrescritos = { ...(inimigo?.sobrescritos || {}) };
  for (const campo of CAMPOS_HERDADOS) delete sobrescritos[campo];
  return { ...inimigo, bestiarioId: String(criatura.id), sobrescritos };
}

/** Solta a ficha da criatura, mantendo na tela o que ela estava mostrando. */
export function desvincularDoBestiario(inimigo, criatura) {
  const visao = inimigoResolvido(inimigo, criatura);
  const solta = { ...inimigo, bestiarioId: null, sobrescritos: {} };
  for (const campo of CAMPOS_HERDADOS) {
    if (!vazio(visao?.[campo])) solta[campo] = visao[campo];
  }
  return solta;
}

/**
 * Uma ficha nova já vinculada a uma criatura do bestiário. É aqui que a
 * foto deixa de ser guardada duas vezes: a ficha nasce com `foto: ''` e
 * desenha a imagem da criatura.
 */
export function inimigoDoBestiario(criatura, novaFicha) {
  const base = { ...novaFicha };
  base.bestiarioId = String(criatura?.id ?? '');
  base.sobrescritos = {};
  /* Nome, tipo, nível e foto não são gravados: vêm do bestiário. Ficam
     vazios no documento de propósito, e não por esquecimento. */
  base.nome = '';
  base.tipo = '';
  base.foto = '';
  /* `perigo` é da ficha (quatro degraus) e o bestiário usa cinco nomes
     diferentes; `ameacaEquivalente` traduz o que dá para traduzir. */
  base.perigo = ameacaEquivalente(criatura?.nivelAmeaca) || base.perigo;
  return base;
}

/**
 * O bestiário tem cinco níveis de ameaça (Baixo, Médio, Alto, Supremo,
 * Catastrófico) e a ficha tem quatro (Baixo, Médio, Alto, Extremo). Os
 * dois últimos do bestiário caem em Extremo. Não unifico as escalas: são
 * duas telas vivas e mexer nos valores gravados é mudar dado existente.
 */
export function ameacaEquivalente(nivelAmeaca) {
  const mapa = {
    Baixo: 'Baixo', Médio: 'Médio', Alto: 'Alto',
    Supremo: 'Extremo', Catastrófico: 'Extremo',
  };
  return mapa[String(nivelAmeaca || '')] || '';
}

/**
 * ═══════════════════════════════════════════════════════════════════
 * 3. O TETO DE FICHAS
 *
 * `if (enemies.length >= 15) return;` — o botão não fazia nada e não
 * dizia por quê.
 *
 * O teto protege o CARREGAMENTO, não o banco. Quatro telas escutam a
 * coleção `enemies` inteira ao vivo (a ficha do inimigo, a dos
 * personagens, o mapa de batalha e a experiência de jogo), e cada
 * documento pode carregar uma foto em base64 de até ~635 KiB (o teto que
 * `src/core/media.js` persegue). Quinze fichas com retrato grande são
 * alguns megabytes baixados em cada uma dessas telas, no celular do
 * jogador inclusive. O mesmo 15 está em `sheets` e no mapa.
 *
 * Por isso aqui não se sobe o teto sozinho: subir é barato no código e
 * caro na mesa. O que se faz é AVISAR antes e EXPLICAR quando chega —
 * apagar ficha para criar outra contraria a regra de que nada sai do
 * Firebase.
 *
 * E há um caminho que faz o teto importar menos sem custar banda: ficha
 * vinculada ao bestiário não guarda foto própria. Vinte fichas
 * vinculadas pesam menos que dez com retrato embutido.
 * ═══════════════════════════════════════════════════════════════════
 */

export const LIMITE_DE_INIMIGOS = 15;
export const AVISAR_A_PARTIR_DE = 12;

/**
 * O estado do teto em palavras, para a tela não precisar decidir nada.
 */
export function estadoDoLimite(quantidade, limite = LIMITE_DE_INIMIGOS) {
  const quantas = Math.max(0, Number(quantidade) || 0);
  const restam = Math.max(0, limite - quantas);
  const podeCriar = restam > 0;
  let aviso = '';
  if (!podeCriar) {
    aviso = `Teto de ${limite} fichas de inimigo atingido. O teto existe porque `
      + 'quatro telas carregam todas as fichas ao vivo, e cada retrato embutido pesa. '
      + 'Vincule fichas ao bestiário para elas pararem de guardar foto própria, ou '
      + 'peça para subir o teto — nenhuma ficha precisa ser apagada.';
  } else if (restam <= limite - AVISAR_A_PARTIR_DE) {
    aviso = restam === 1
      ? 'Resta 1 ficha antes do teto de inimigos.'
      : `Restam ${restam} fichas antes do teto de inimigos.`;
  }
  return { quantas, limite, restam, podeCriar, aviso };
}
