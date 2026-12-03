/**
 * O MOTOR DE SOM — sintetiza tudo no navegador.
 *
 * Por que Web Audio e não arquivos: ver som.mjs. Aqui está só o como.
 *
 * O NAVEGADOR NÃO DEIXA TOCAR SOZINHO
 *
 * Nenhum som sai antes de a pessoa tocar na página — é regra do
 * navegador e é uma regra boa: ninguém quer um site gritando ao abrir.
 * Então o motor nasce suspenso e acorda no primeiro clique em qualquer
 * lugar. Enquanto isso, a tela mostra que o som está esperando.
 *
 * TUDO ENTRA E SAI COM RAMPA
 *
 * Ligar um oscilador na marra estala — o alto-falante sai do zero para o
 * valor cheio num quadro, e o ouvido lê isso como um "toc". Toda mudança
 * de volume aqui passa por `setTargetAtTime` ou por uma rampa, inclusive
 * o desligar.
 */
import { useEffect, useRef, useState } from 'react';
import { volumeDoAmbiente, coracao } from './som.mjs';

/** Ruído branco de um segundo, reaproveitado por todas as camadas. */
function bufferDeRuido(ctx) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const dados = buffer.getChannelData(0);
  for (let i = 0; i < dados.length; i += 1) dados[i] = Math.random() * 2 - 1;
  return buffer;
}

/* Cada ambiente é ruído passado por um filtro diferente. Chuva é ruído
   agudo e constante; vento é ruído grave que ondula; porão é quase nada,
   com uma gota de vez em quando. O que distingue não é a fonte, é o
   filtro — como na casa de verdade. */
const AJUSTE_DO_AMBIENTE = {
  silencio: { tipo: 'lowpass', corte: 220, ganho: 0.10, ondula: 0.02 },
  chuva: { tipo: 'highpass', corte: 1400, ganho: 0.5, ondula: 0.06 },
  vento: { tipo: 'lowpass', corte: 520, ganho: 0.42, ondula: 0.5 },
  porao: { tipo: 'bandpass', corte: 340, ganho: 0.22, ondula: 0.12 },
};

export function useSomDaMesa({ ligado, ambiente = 'silencio', toque, tocadoEm, tensao = 0 }) {
  const [esperandoToque, setEsperandoToque] = useState(false);
  const motor = useRef(null);
  const ultimoToque = useRef(0);

  // Acorda no primeiro gesto da pessoa, em qualquer lugar da página.
  useEffect(() => {
    if (!ligado) return undefined;
    const ctx = motor.current?.ctx;
    if (ctx && ctx.state !== 'suspended') return undefined;
    const acordar = () => {
      motor.current?.ctx?.resume?.().then(() => setEsperandoToque(false)).catch(() => {});
    };
    window.addEventListener('pointerdown', acordar, { once: true });
    window.addEventListener('keydown', acordar, { once: true });
    return () => {
      window.removeEventListener('pointerdown', acordar);
      window.removeEventListener('keydown', acordar);
    };
  }, [ligado, esperandoToque]);

  // Monta e desmonta o motor inteiro.
  useEffect(() => {
    if (!ligado) return undefined;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return undefined;
    const ctx = new Ctx();
    const mestre = ctx.createGain();
    mestre.gain.value = 0.9;
    mestre.connect(ctx.destination);

    const ruido = ctx.createBufferSource();
    ruido.buffer = bufferDeRuido(ctx);
    ruido.loop = true;
    const filtro = ctx.createBiquadFilter();
    const ganhoAmbiente = ctx.createGain();
    ganhoAmbiente.gain.value = 0;
    ruido.connect(filtro).connect(ganhoAmbiente).connect(mestre);
    ruido.start();

    /* A ondulação é o que separa "ambiente" de "chiado": um ruído de
       volume fixo o ouvido descarta em dez segundos. */
    const onda = ctx.createOscillator();
    onda.frequency.value = 0.08;
    const ondaGanho = ctx.createGain();
    onda.connect(ondaGanho).connect(ganhoAmbiente.gain);
    onda.start();

    motor.current = { ctx, mestre, filtro, ganhoAmbiente, ondaGanho, coracaoTimer: 0 };
    if (ctx.state === 'suspended') setEsperandoToque(true);

    return () => {
      try { onda.stop(); ruido.stop(); } catch { /* já parado */ }
      window.clearInterval(motor.current?.coracaoTimer);
      ctx.close().catch(() => {});
      motor.current = null;
    };
  }, [ligado]);

  // Ambiente e tensão.
  useEffect(() => {
    const m = motor.current;
    if (!m) return;
    const ajuste = AJUSTE_DO_AMBIENTE[ambiente] || AJUSTE_DO_AMBIENTE.silencio;
    const agora = m.ctx.currentTime;
    m.filtro.type = ajuste.tipo;
    m.filtro.frequency.setTargetAtTime(ajuste.corte, agora, 0.6);
    const alvo = ajuste.ganho * volumeDoAmbiente(tensao);
    // Seis segundos de rampa: ambiente que troca de uma vez vira efeito.
    m.ganhoAmbiente.gain.setTargetAtTime(alvo, agora, 2);
    m.ondaGanho.gain.setTargetAtTime(alvo * ajuste.ondula, agora, 2);
  }, [ambiente, tensao]);

  // O coração, só no aperto.
  useEffect(() => {
    const m = motor.current;
    if (!m) return undefined;
    const { batendo, porMinuto, volume } = coracao(tensao);
    window.clearInterval(m.coracaoTimer);
    if (!batendo) return undefined;
    const bater = () => {
      const ctx = m.ctx;
      if (ctx.state !== 'running') return;
      // Duas batidas, a segunda mais fraca: um coração não faz "tum", faz
      // "tum-tum".
      [0, 0.17].forEach((atraso, i) => {
        const t = ctx.currentTime + atraso;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.frequency.setValueAtTime(64, t);
        osc.frequency.exponentialRampToValueAtTime(34, t + 0.14);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(volume * (i ? 0.6 : 1), t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
        osc.connect(g).connect(m.mestre);
        osc.start(t); osc.stop(t + 0.24);
      });
    };
    bater();
    m.coracaoTimer = window.setInterval(bater, (60 / porMinuto) * 1000);
    return () => window.clearInterval(m.coracaoTimer);
  }, [tensao]);

  // Os toques do Mestre.
  useEffect(() => {
    const m = motor.current;
    if (!m || !toque || !tocadoEm || tocadoEm === ultimoToque.current) return;
    ultimoToque.current = tocadoEm;
    /* Toque antigo não toca: quem abre a tela cinco minutos depois não
       pode levar o susto que já aconteceu. */
    if (Date.now() - Number(tocadoEm) > 12000) return;
    if (m.ctx.state !== 'running') return;
    tocar(m, toque);
  }, [toque, tocadoEm]);

  return { esperandoToque };
}

/** Cada toque é uma receita curta de osciladores e ruído. */
function tocar(m, qual) {
  const ctx = m.ctx;
  const t0 = ctx.currentTime;
  const saida = (no, quando, dur) => { no.start(quando); no.stop(quando + dur); };

  if (qual === 'passo') {
    // Quatro passos irregulares: passo humano não é metrônomo.
    [0, 0.44, 0.95, 1.36].forEach((atraso, i) => {
      const t = t0 + atraso + (i * 0.013);
      const fonte = ctx.createBufferSource();
      fonte.buffer = bufferDeRuido(ctx);
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.setValueAtTime(260, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.3, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
      fonte.connect(f).connect(g).connect(m.mestre);
      saida(fonte, t, 0.2);
    });
    return;
  }

  if (qual === 'porta') {
    /* O rangido é frequência subindo devagar com ruído por cima — é o que
       a madeira faz quando cede aos poucos. */
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(90, t0);
    osc.frequency.linearRampToValueAtTime(320, t0 + 1.5);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.Q.value = 9; f.frequency.setValueAtTime(600, t0);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.11, t0 + 0.25);
    g.gain.setTargetAtTime(0.0001, t0 + 1.2, 0.3);
    osc.connect(f).connect(g).connect(m.mestre);
    saida(osc, t0, 1.9);
    return;
  }

  if (qual === 'batida') {
    [0, 0.33, 0.62].forEach(atraso => {
      const t = t0 + atraso;
      const fonte = ctx.createBufferSource();
      fonte.buffer = bufferDeRuido(ctx);
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass'; f.Q.value = 2.5; f.frequency.setValueAtTime(180, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.42, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
      fonte.connect(f).connect(g).connect(m.mestre);
      saida(fonte, t, 0.3);
    });
    return;
  }

  if (qual === 'sussurro') {
    // Ruído estreito que varre: não diz palavra nenhuma, e é por isso que
    // cada um ouve a palavra que mais lhe assusta.
    const fonte = ctx.createBufferSource();
    fonte.buffer = bufferDeRuido(ctx);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.Q.value = 14;
    f.frequency.setValueAtTime(900, t0);
    f.frequency.linearRampToValueAtTime(2200, t0 + 0.9);
    f.frequency.linearRampToValueAtTime(1100, t0 + 1.8);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.2, t0 + 0.3);
    g.gain.setTargetAtTime(0.0001, t0 + 1.3, 0.35);
    fonte.connect(f).connect(g).connect(m.mestre);
    saida(fonte, t0, 2.1);
    return;
  }

  // Estalo: a casa se ajeitando. Curto, seco, grave.
  const fonte = ctx.createBufferSource();
  fonte.buffer = bufferDeRuido(ctx);
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.setValueAtTime(900, t0);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.34, t0 + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
  fonte.connect(f).connect(g).connect(m.mestre);
  saida(fonte, t0, 0.16);
}

export default useSomDaMesa;
