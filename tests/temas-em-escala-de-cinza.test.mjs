/**
 * AS MESAS PRECISAM SE DISTINGUIR SEM COR
 *
 * "A diferença deve ser perceptível mesmo em escala de cinza."
 *
 * Por que isso não é preciosismo: matiz é a primeira coisa que some num
 * monitor ruim, num projetor de sala e nos olhos de quem não distingue
 * vermelho de verde — uma pessoa em doze. Uma identidade que depende de
 * matiz é uma identidade que parte da mesa não recebe.
 *
 * Medido antes do conserto: onze dos quinze pares de fundo ficavam a menos
 * de 0,005 de luminância um do outro, `mortalha` e `veneziano` eram
 * idênticos (0,0000), e os seis temas usavam a MESMA letra de display. Em
 * escala de cinza, uma mesa de CAIN e uma de One Shot eram a mesma tela.
 *
 * E a correção não cabia só no fundo: seis telas quase pretas não entram
 * numa escada de luminância sem que três delas deixem de ser escuras. Daí
 * os três eixos abaixo, e a exigência de dois.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAMPAIGN_THEMES } from '../src/core/temas.mjs';

const nomes = Object.keys(CAMPAIGN_THEMES);

function luminancia(hex) {
  const limpo = String(hex || '').replace('#', '');
  if (limpo.length !== 6) return null;
  const canais = [0, 2, 4].map((i) => {
    const v = parseInt(limpo.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * canais[0] + 0.7152 * canais[1] + 0.0722 * canais[2];
}

const contraste = (a, b) => {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

/** Família principal da letra, sem as alternativas. */
const familia = valor => String(valor || '').split(',')[0].trim().replace(/['"]/g, '');

/*
  Os três eixos que sobrevivem à perda de cor. A claridade usa CONTRASTE
  entre os dois fundos, e não a diferença bruta de luminância: no extremo
  escuro a luminância é comprimida, e 0,0013 contra 0,0053 é uma diferença
  enorme para o olho e minúscula na conta. Foi a primeira versão deste
  teste que errou nisso, e ela reprovava fundos visivelmente diferentes.
*/
function eixosQueDiferem(a, b) {
  const [x, y] = [CAMPAIGN_THEMES[a], CAMPAIGN_THEMES[b]];
  return {
    claridade: contraste(x.bg, y.bg) >= 1.12,
    letra: familia(x.display) !== familia(y.display),
    forma: x.canto !== y.canto && x.regua !== y.regua,
  };
}

test('todo tema declara os três eixos', () => {
  for (const nome of nomes) {
    const t = CAMPAIGN_THEMES[nome];
    assert.match(String(t.bg), /^#[0-9A-Fa-f]{6}$/, `${nome}: fundo inválido`);
    assert.ok(familia(t.display), `${nome}: sem letra de display`);
    assert.match(String(t.canto), /^\d+px$/, `${nome}: sem canto`);
    assert.match(String(t.regua), /^\d+px$/, `${nome}: sem régua`);
  }
});

test('cada par de mesas difere em pelo menos dois eixos sem cor', () => {
  const fracos = [];
  for (let i = 0; i < nomes.length; i++) {
    for (let j = i + 1; j < nomes.length; j++) {
      const e = eixosQueDiferem(nomes[i], nomes[j]);
      const quantos = [e.claridade, e.letra, e.forma].filter(Boolean).length;
      if (quantos < 2) {
        fracos.push(`${nomes[i]} x ${nomes[j]} (claridade:${e.claridade} letra:${e.letra} forma:${e.forma})`);
      }
    }
  }
  assert.deepEqual(fracos, [],
    `pares que somem juntos em escala de cinza:\n  ${fracos.join('\n  ')}`);
});

test('nenhuma letra de display se repete', () => {
  /* É o eixo mais barato e o mais visível: a letra aparece em todo título
     da mesa, e não custa um pixel a mais. */
  const vistas = new Map();
  for (const nome of nomes) {
    const f = familia(CAMPAIGN_THEMES[nome].display);
    assert.ok(!vistas.has(f), `${nome} e ${vistas.get(f)} usam a mesma letra: ${f}`);
    vistas.set(f, nome);
  }
});

test('nenhum canto nem régua se repete', () => {
  for (const campo of ['canto', 'regua']) {
    const vistos = new Map();
    for (const nome of nomes) {
      const v = CAMPAIGN_THEMES[nome][campo];
      assert.ok(!vistos.has(v), `${nome} e ${vistos.get(v)} têm o mesmo ${campo}: ${v}`);
      vistos.set(v, nome);
    }
  }
});

test('o texto continua legível em todas elas', () => {
  /* Identidade não pode custar leitura: 4,5:1 é o piso de corpo de texto.
     Este teste é o freio do anterior — sem ele, "espalhe a claridade" vira
     "clareie o fundo até o texto sumir". */
  for (const nome of nomes) {
    const t = CAMPAIGN_THEMES[nome];
    const c = contraste(t.bg, t.ink);
    assert.ok(c >= 4.5, `${nome}: contraste de ${c.toFixed(2)}:1 entre fundo e tinta`);
  }
});

test('as letras usadas são as que o site já carrega', () => {
  /* Uma família nova significa um arquivo novo para baixar, e a mesa roda
     em desktop fraco com conexão de casa. */
  const carregadas = ['Cinzel', 'Cinzel Decorative', 'Crimson Text',
    'IM Fell English', 'IM Fell English SC', 'IBM Plex Mono'];
  for (const nome of nomes) {
    const f = familia(CAMPAIGN_THEMES[nome].display);
    assert.ok(carregadas.includes(f), `${nome} pede uma letra que o site não carrega: ${f}`);
  }
});
