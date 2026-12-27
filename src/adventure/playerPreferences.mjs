export const DEFAULT_PREFERENCES = Object.freeze({ effects: 'normal', motion: 'full', textSize: 'standard', music: 50, ambience: 80, interface: 40 });
export const PREFERENCE_KEY = 'dinastia_player_preferences_v1';
let memoryPreferences = { ...DEFAULT_PREFERENCES };
export function normalizePreferences(input = {}) {
  if (!input || typeof input !== 'object') input = {};
  const value = { ...DEFAULT_PREFERENCES };
  value.effects = ['normal', 'subtle', 'reduced'].includes(input.effects) ? input.effects : value.effects;
  // Nasce em 'full': o movimento aqui é conteúdo, não enfeite. Ver movimento.mjs.
  value.motion = ['full', 'system', 'reduced'].includes(input.motion) ? input.motion : value.motion;
  value.textSize = ['standard', 'large'].includes(input.textSize) ? input.textSize : value.textSize;
  for (const key of ['music', 'ambience', 'interface']) {
    if (input[key] != null && Number.isFinite(Number(input[key]))) value[key] = Math.max(0, Math.min(100, Number(input[key])));
  }
  return value;
}
export function readPreferences() {
  try { const saved = localStorage.getItem(PREFERENCE_KEY); if (saved) memoryPreferences = normalizePreferences(JSON.parse(saved)); }
  catch { /* Private storage keeps preferences in memory. */ }
  return memoryPreferences;
}
export function savePreferences(patch) {
  const value = normalizePreferences({ ...readPreferences(), ...patch });
  memoryPreferences = value;
  try { localStorage.setItem(PREFERENCE_KEY, JSON.stringify(value)); } catch { /* Preference still applies to this tab. */ }
  window.dispatchEvent(new CustomEvent('dinastia:preferences', { detail: value }));
  return value;
}
/**
 * Por que a habilidade não pode ser usada agora. Texto vazio = pode.
 *
 * A RECARGA SAIU DAQUI. Esta função devolvia "Em recarga: N turno(s)" lendo
 * `sheet.cooldowns[key]`, e quem zerava esse contador era o console de
 * combate, que foi retirado: a rodada nunca chegava. Toda ficha que ainda
 * tiver recarga gravada do motor antigo ficaria com a habilidade negada para
 * sempre, sem botão nenhum na tela que a destravasse. O número continua
 * gravado no banco — nada sai de lá — e deixou de barrar qualquer uso.
 * Ver adventure/usoDeHabilidade.mjs.
 */
export function abilityAvailability(ability, sheet, { combat = false, myTurn = true, busy = false } = {}) {
  const cost = Math.max(0, Number(ability?.cost ?? ability?.custo ?? 0) || 0);
  if (busy) return 'Enviando ação';
  if (ability?.tipoHab === 'passiva') return 'Habilidade passiva';
  if (ability?._locked || Number(ability?.req || 1) > Number(sheet?.nivel || 1)) return 'Nível insuficiente';
  if (combat && !myTurn) return 'Aguarde seu turno';
  if (Number(sheet?.vigos || 0) < cost) return 'VC insuficiente';
  return '';
}
export function isTyping(event) {
  return !!event.target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"]');
}
