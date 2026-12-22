/**
 * A NAVEGACAO AVISA ANTES DE SER CLICADA?
 *
 * App.jsx sempre teve uma funcao prefetch(id) que baixa o pedaco da tela
 * antes da hora. AuthenticatedSession sempre a passou como onPrefetch. E
 * ImmersiveNavigation nunca a recebeu: a prop entrava na chamada e era
 * descartada em silencio, porque a assinatura nao a desestruturava.
 *
 * Nada quebrava — so ficava lento. Por isso ninguem viu.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const kit = readFileSync(new URL('../src/experience/ExperienceKit.jsx', import.meta.url), 'utf8');
const sessao = readFileSync(new URL('../src/AuthenticatedSession.jsx', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');

test('a corrente do prefetch esta inteira, ponta a ponta', () => {
  /* Os tres elos. O do meio foi o que faltou por tanto tempo. */
  assert.match(app, /const prefetch = id =>/, 'App.jsx: a funcao existe');
  assert.match(sessao, /onPrefetch=\{prefetch\}/, 'AuthenticatedSession: a passa adiante');
  assert.match(kit, /export function ImmersiveNavigation\(\{[^}]*onPrefetch/,
    'ImmersiveNavigation: PRECISA desestruturar onPrefetch, senao a prop morre aqui');
});

test('os tres lugares onde se escolhe aba avisam antes', () => {
  /* Desktop, barra do celular e menu do celular. Ligar so um deixaria
     duas das tres portas lentas, e a do celular e a que mais importa. */
  const quantos = (kit.match(/\{\.\.\.aoAproximar\(item\.id\)\}/g) || []).length;
  assert.equal(quantos, 3, `${quantos} de 3 lugares avisam antes`);
});

test('avisa pelo dedo, pelo mouse e pelo teclado', () => {
  /* onTouchStart chega antes do clique subir, que e o ganho no celular.
     onPointerEnter cobre o mouse. onFocus cobre quem navega por Tab e
     nunca passa o ponteiro por cima de nada. */
  const i = kit.indexOf('const aoAproximar');
  const bloco = kit.slice(i, kit.indexOf('});', i));
  for (const evento of ['onPointerEnter', 'onTouchStart', 'onFocus']) {
    assert.ok(bloco.includes(evento), `falta ${evento}`);
  }
});

test('avisar de novo nao baixa de novo', () => {
  /* React.lazy guarda a promessa do modulo, entao prefetch repetido e de
     graca. Se alguem trocar por um fetch manual isso deixa de valer. */
  assert.match(app, /const loader = pageLoaders\[id\];/);
  assert.match(app, /loader\(\)\.catch\(\(\)=>\{\}\)/,
    'o prefetch tem de engolir o erro: falhar ao adiantar nao pode quebrar a tela');
});

test('o esqueleto so aparece se a espera for real', () => {
  /*
    "Abrindo registro..." montado na hora pisca e some num pedaco de
    20 KB que chega em 40ms. Texto rapido demais para ser lido le como
    falha, nao como carregamento.
  */
  const i = sessao.indexOf('function PageSkeleton');
  const bloco = sessao.slice(i, sessao.indexOf('\n}', i));
  assert.match(bloco, /setTimeout\(\(\)=>setVale\(true\),160\)/, 'falta o atraso de 160ms');
  assert.match(bloco, /if\(!vale\) return null;/, 'antes dos 160ms nao pode desenhar nada');
  assert.match(bloco, /clearTimeout\(t\)/, 'sem limpar, trocar de aba rapido deixa relogios soltos');
});
