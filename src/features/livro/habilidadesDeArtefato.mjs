/**
 * PODERES DE ARTEFATO: GRAVAR A CHAVE, NUNCA O DOCUMENTO INTEIRO
 *
 * `config/artefatos_habilidades` é um documento só, com uma chave por
 * artefato. O Livro o recebia por `onSnapshot` num estado que nasce
 * `{}`, e gravava esse estado inteiro de volta, sem `merge`. Dois jeitos
 * de perder trabalho do Gabriel:
 *
 * 1. Inscrever um poder antes do primeiro retrato chegar manda `{}` com
 *    uma chave só — e apaga os poderes de todos os outros artefatos.
 * 2. Mesmo com o retrato já na mão, a gravação sem `merge` é
 *    substituição total. Duas abas do Mestre abertas: a segunda a salvar
 *    grava o retrato que tinha quando carregou e desfaz a inscrição da
 *    primeira.
 *
 * A correção é a mesma que `SheetsPage` já faz em
 * `config/customAbilities`: mandar `{[artefatoId]: lista}` com
 * `{merge:true}`. Só a chave tocada viaja; as outras cinco ficam onde
 * estão, venha o que vier de outra aba.
 *
 * Aqui mora só o cálculo do patch, sem React e sem Firestore, para poder
 * ser testado. `null` quer dizer "não grave" — é a guarda de
 * carregamento e a recusa de formulário vazio, no mesmo lugar.
 */

const CAMPOS_DO_FORMULARIO = { nome: '', descricao: '', custo: '', dano: '', cooldown: '' };

/** Formulário limpo depois de inscrever, para a próxima inscrição. */
export const formularioVazio = () => ({ ...CAMPOS_DO_FORMULARIO });

/**
 * Patch de inscrição de um poder novo.
 *
 * @param habs      estado vindo do snapshot
 * @param artefatoId chave do artefato dentro do documento
 * @param nova      campos digitados
 * @param carregado se o primeiro snapshot já chegou
 * @returns `{[artefatoId]: lista}` para `setDoc(..., {merge:true})`, ou
 *          `null` quando a gravação tem de ser recusada
 */
export function patchAoInscrever(habs, artefatoId, nova, carregado) {
  if (!carregado) return null;
  if (!artefatoId) return null;
  if (!nova || !String(nova.nome || '').trim()) return null;
  const atuais = Array.isArray(habs?.[artefatoId]) ? habs[artefatoId] : [];
  return { [artefatoId]: [...atuais, { ...nova, id: Date.now() }] };
}

/**
 * Patch de remoção de um poder.
 *
 * Remover antes do snapshot chegar gravaria lista vazia por cima do que
 * existe: também é `null`. E remover um id que não está na lista não
 * gera escrita nenhuma — sem isso, um clique duplo gravaria duas vezes.
 */
export function patchAoRemover(habs, artefatoId, habId, carregado) {
  if (!carregado) return null;
  if (!artefatoId) return null;
  const atuais = Array.isArray(habs?.[artefatoId]) ? habs[artefatoId] : [];
  const restantes = atuais.filter(h => h?.id !== habId);
  if (restantes.length === atuais.length) return null;
  return { [artefatoId]: restantes };
}
