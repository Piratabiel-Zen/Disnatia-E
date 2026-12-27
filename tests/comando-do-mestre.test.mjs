/**
 * UM F5 NÃO PODE DERRUBAR O MESTRE NO MEIO DA NARRAÇÃO
 *
 * `access` e `campaign` eram restaurados do localStorage; `masterMode` nascia
 * `false` em todo carregamento. E como a porta expulsa quem tem
 * `role:'master'` sem `masterMode` (PlayerAccess.jsx), o estrago era duplo: o
 * Mestre caía na tela de entrada E o acesso guardado era apagado. Bastava um
 * recarregamento sem querer, o notebook dormindo ou uma aba restaurada pelo
 * navegador, e ele digitava a senha de novo com cinco pessoas esperando.
 *
 * Mas isto é credencial de poder, então o que se guarda tem prazo e cai
 * quando a senha muda. Os testes abaixo cobrem as duas pontas: não derrubar
 * quem acabou de entrar, e não deixar valendo o que já não deveria valer.
 *
 * O que ISTO NÃO É: autorização. Quem decide o que o Mestre escreve são as
 * regras do Firestore, pelo papel em `campaigns/{id}/membros/{uid}`.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { semComentarios } from './ajuda/semComentarios.mjs';
import {
  VALIDADE_DO_COMANDO_MS, comandoDeMestreAindaVale, motivoDaQuedaDoComando,
  senhaDeMestreMudouDepois,
} from '../src/experience/comandoDaMesa.mjs';

const AGORA = Date.UTC(2026, 11, 27, 22, 0, 0);
const MINUTO = 60 * 1000;
const mesa = extra => ({ id: 'estrela-de-absinto', name: 'Estrela de Absinto', ...extra });
const mestreDesde = quando => ({ role: 'master', name: 'Mestre', ts: quando });

test('o Mestre que recarregou a página continua Mestre', () => {
  // Meia sessão depois de digitar a senha: o caso de todo dia.
  assert.equal(comandoDeMestreAindaVale(mestreDesde(AGORA - 90 * MINUTO), mesa(), AGORA), true);
  // E no instante seguinte à senha, que é o F5 acidental logo na entrada.
  assert.equal(comandoDeMestreAindaVale(mestreDesde(AGORA - 2), mesa(), AGORA), true);
});

test('só o papel de Mestre volta como Mestre', () => {
  for (const papel of ['player', 'visitor', undefined, 'mestre', 'MASTER']) {
    assert.equal(
      comandoDeMestreAindaVale({ role: papel, ts: AGORA - MINUTO }, mesa(), AGORA), false,
      `${papel} virou Mestre ao recarregar`,
    );
  }
  assert.equal(comandoDeMestreAindaVale(null, mesa(), AGORA), false);
});

test('o comando vence, e vence num prazo que cobre a sessão inteira', () => {
  // Uma sessão que vara a madrugada ainda está dentro.
  assert.ok(VALIDADE_DO_COMANDO_MS >= 8 * 60 * MINUTO, 'prazo curto demais para uma sessão');
  // E o aparelho esquecido na casa de alguém não amanhece Mestre.
  assert.ok(VALIDADE_DO_COMANDO_MS <= 24 * 60 * MINUTO, 'prazo longo demais para credencial de poder');

  const dentro = AGORA - VALIDADE_DO_COMANDO_MS + MINUTO;
  const fora = AGORA - VALIDADE_DO_COMANDO_MS - MINUTO;
  assert.equal(comandoDeMestreAindaVale(mestreDesde(dentro), mesa(), AGORA), true);
  assert.equal(comandoDeMestreAindaVale(mestreDesde(fora), mesa(), AGORA), false);
});

test('trocar a senha de Mestre derruba o comando dado pela senha velha', () => {
  const concedido = AGORA - 30 * MINUTO;

  // Trocada depois: aquele comando valia pela senha que não existe mais.
  assert.equal(
    comandoDeMestreAindaVale(mestreDesde(concedido), mesa({ masterPinUpdatedAt: concedido + MINUTO }), AGORA),
    false,
  );
  // Trocada antes: a senha digitada já era a nova.
  assert.equal(
    comandoDeMestreAindaVale(mestreDesde(concedido), mesa({ masterPinUpdatedAt: concedido - MINUTO }), AGORA),
    true,
  );
  // Mesa que nunca trocou de senha não guarda o carimbo, e isso não derruba.
  assert.equal(comandoDeMestreAindaVale(mestreDesde(concedido), mesa(), AGORA), true);
});

test('a senha trocada em outro aparelho vence o que está guardado aqui', () => {
  // O buraco que o prazo sozinho não fecha: o registro da mesa guardado neste
  // aparelho é anterior à troca, então só o snapshot sabe dela. Quando ele
  // chega, App marca o acesso guardado com `ts: 0` — e aí nem o comando vale
  // nem o carregamento seguinte o aceita.
  const concedido = AGORA - 30 * MINUTO;
  const mesaNova = mesa({ masterPinUpdatedAt: concedido + MINUTO });

  assert.equal(senhaDeMestreMudouDepois(mestreDesde(concedido), mesaNova), true);
  assert.equal(senhaDeMestreMudouDepois(mestreDesde(concedido), mesa()), false);
  assert.equal(senhaDeMestreMudouDepois({ role: 'player', ts: concedido }, mesaNova), false,
    'jogador não tem comando para perder');

  const marcado = { ...mestreDesde(concedido), ts: 0 };
  assert.equal(comandoDeMestreAindaVale(marcado, mesaNova, AGORA), false);
  assert.equal(comandoDeMestreAindaVale(marcado, mesa(), AGORA), false,
    'o acesso marcado não ressuscita nem numa mesa sem carimbo');

  // E App precisa mesmo marcar: é a linha que fecha o buraco.
  const app = semComentarios(readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8'));
  assert.match(app, /senhaDeMestreMudouDepois\([^)]*\)\s*\)\s*saveStoredAccess\(/);
});

test('carimbo ausente, zerado ou vindo do futuro não vale comando', () => {
  for (const ts of [undefined, 0, null, -1, 'ontem', NaN]) {
    assert.equal(comandoDeMestreAindaVale({ role: 'master', ts }, mesa(), AGORA), false, `ts=${ts}`);
  }
  // Relógio de aparelho erra por minutos, não por dias.
  assert.equal(comandoDeMestreAindaVale(mestreDesde(AGORA + 2 * MINUTO), mesa(), AGORA), true);
  assert.equal(comandoDeMestreAindaVale(mestreDesde(AGORA + 48 * 60 * MINUTO), mesa(), AGORA), false);
});

test('quem cai sabe por que caiu, e quem fica não recebe aviso nenhum', () => {
  const concedido = AGORA - 30 * MINUTO;
  assert.equal(motivoDaQuedaDoComando(mestreDesde(concedido), mesa(), AGORA), '');
  assert.match(
    motivoDaQuedaDoComando(mestreDesde(concedido), mesa({ masterPinUpdatedAt: concedido + MINUTO }), AGORA),
    /senha de Mestre/i,
  );
  assert.match(
    motivoDaQuedaDoComando(mestreDesde(AGORA - VALIDADE_DO_COMANDO_MS - MINUTO), mesa(), AGORA),
    /expirou/i,
  );
  // Jogador nenhum recebe recado sobre comando de Mestre.
  assert.equal(motivoDaQuedaDoComando({ role: 'player', ts: concedido }, mesa(), AGORA), '');
});

test('nada parecido com senha é copiado para o aparelho', () => {
  // O carimbo de troca já responde a pergunta "esta senha ainda é a mesma?".
  // Guardar o resumo da senha no localStorage responderia igual e deixaria
  // um alvo de dicionário parado no aparelho — e localStorage fica lá.
  const modulo = semComentarios(readFileSync(new URL('../src/experience/comandoDaMesa.mjs', import.meta.url), 'utf8'));
  for (const proibido of ['masterPinHash', 'passwordHash', 'senhaHash', 'requiredMasterHash']) {
    assert.ok(!modulo.includes(proibido), `o comando passou a mexer com ${proibido}`);
  }
});

test('App restaura o modo Mestre em vez de nascer com ele desligado', () => {
  /* Esta é a linha que causou o defeito — `useState(false)` — e por isso o
     teste proíbe a FORMA dela. Os testes acima guardam a regra; este guarda
     a ligação entre a regra e a tela, que teste de unidade não renderiza. */
  const app = semComentarios(readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8'));
  assert.ok(
    !/setMasterMode\s*\]\s*=\s*useState\(\s*false\s*\)/.test(app),
    'o modo Mestre voltou a nascer desligado em todo carregamento',
  );
  assert.match(app, /setMasterMode\s*\]\s*=\s*useState\(\s*\(\)\s*=>\s*comandoDeMestreAindaVale\(/);
  // Trocar de mesa também recupera o comando daquela mesa, e só dela.
  const trocaDeMesa = app.slice(app.indexOf('const chooseCampaign'));
  assert.match(trocaDeMesa.slice(0, trocaDeMesa.indexOf('},[]);')), /comandoDeMestreAindaVale\(/);
});
