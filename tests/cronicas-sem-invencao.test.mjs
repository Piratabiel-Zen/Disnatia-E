/**
 * A TELA DE CRÔNICAS NÃO INVENTA
 *
 * Crônicas é a tela que alguém abre para lembrar onde a campanha parou.
 * Ela já mostrou, em qualquer mesa, nomes de arco cravados no código,
 * um elenco de reserva, um mestre embutido e uma barra de progresso
 * presa num valor fixo. Numa mesa de terror isso vira elenco errado e
 * lugar errado — informação falsa com cara de registro.
 *
 * A garantia que estes testes seguram é uma só: TODO conteúdo da tela
 * de Crônicas vem do dado da crônica. O que está escrito no arquivo só
 * pode ser moldura (rótulo, aviso, placeholder) e nunca um fato da
 * campanha: nome de arco, de personagem, de pessoa ou medida.
 *
 * Como se varre, e por quê assim:
 *  - comentário sai antes da varredura. Um nome citado num comentário
 *    que explica a remoção não é conteúdo de tela, e sem esse corte a
 *    própria explicação reprovaria o arquivo;
 *  - linha de `import` sai: nome de módulo não é texto de tela;
 *  - dentro de template literal, `${...}` sai: ali é código;
 *  - toda palavra que começa com maiúscula no texto restante tem de
 *    estar declarada aqui embaixo. Nome próprio começa com maiúscula:
 *    é por isso que a peneira é essa. Palavra nova de moldura se
 *    declara em uma linha; nome de campanha não se declara nunca.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const CAMINHO = 'src/features/cronicas/CronicasPage.jsx';
const fonte = readFileSync(new URL('../' + CAMINHO, import.meta.url), 'utf8');

/** Tira comentário de bloco e de linha, preservando `://` de URL. */
const semComentarios = codigo => codigo
  .replace(/\/\*[\s\S]*?\*\//g, ' ')
  .replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');

const codigo = semComentarios(fonte)
  .split('\n').filter(linha => !/^\s*import\s/.test(linha)).join('\n');

/** Separa o texto escrito no arquivo do código em volta dele. */
function textoEscritoNoArquivo(origem) {
  const literais = [];
  const semLiterais = origem
    .replace(/`(?:[^`\\]|\\.)*`/g, m => {
      literais.push(m.slice(1, -1).replace(/\$\{[^}]*\}/g, ' '));
      return "''";
    })
    .replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g, m => {
      literais.push(m.slice(1, -1));
      return "''";
    })
    .replace(/=>/g, '\u2192');
  const textosJsx = [...semLiterais.matchAll(/>([^<>{}]+)</g)]
    .map(m => m[1])
    .filter(t => /\p{L}/u.test(t) && !/[(){};=]/.test(t));
  const corHex = t => /^#[0-9a-fA-F]{3,8}$/.test(t);
  return [...literais.filter(t => !corHex(t)), ...textosJsx];
}

/* Moldura: rótulo, aviso e placeholder que a tela mostra por conta
   própria. Nada aqui é fato de campanha. */
const VOCABULARIO_DE_TELA = `
  ARCO ATUAL Arco Arquivo Ato
  CRÔNICA Crônica Crônicas Conectando Confira
  DA Duração EDIÇÃO Editar Edite Enviando Episódio Erro Escolha Esta Excluir
  Adicionar Ampliar Falha Fechar Frase Imagem
  LOCALIZAÇÃO Local MEMÓRIAS Memória Mestre Máximo
  Nenhuma Nova Não OVA
  PERSONAGENS PRESENTES Personagens Preparando Registros
  SESSÃO Sem Sessão Título Upload
`;

/* Técnico: nome de fonte, de campo do banco, unidade e código de
   idioma. Não é conteúdo nem moldura, mas aparece em literal. */
const VOCABULARIO_TECNICO = `
  BR Cinzel Crimson Decorative Georgia Text
  Id MB NFD
`;

const DECLARADAS = new Set(
  (VOCABULARIO_DE_TELA + VOCABULARIO_TECNICO).split(/\s+/).filter(Boolean),
);

/** Palavras com inicial maiúscula no texto escrito no arquivo. */
function palavrasFixasNaTela(origem) {
  const achadas = new Map();
  for (const trecho of textoEscritoNoArquivo(origem)) {
    for (const palavra of trecho.match(/\p{Lu}[\p{L}]+/gu) || []) {
      if (!achadas.has(palavra)) achadas.set(palavra, trecho.trim());
    }
  }
  return achadas;
}

test('nenhuma palavra fixa na tela além do vocabulário declarado', () => {
  const achadas = palavrasFixasNaTela(codigo);
  const intrusas = [...achadas].filter(([palavra]) => !DECLARADAS.has(palavra));
  assert.deepEqual(intrusas, [],
    'palavra com inicial maiúscula não declarada em ' + CAMINHO +
    ': nome de arco, personagem ou pessoa nunca; moldura nova, declare no teste.');
});

test('a peneira de palavras pega um nome plantado em qualquer posição', () => {
  /* Prova que o teste de cima não passa por estar cego. Se um destes
     deixar de ser pego, a garantia acabou. */
  const plantios = [
    "const arco = selectedEntry?.arco || 'Pequeninis';",
    "{['O Castelo','Trem Maglev'].map(x=><div key={x}>{x}</div>)}",
    '<div className="chronicles-side-title">Thermas dos Laranjais</div>',
    "<span>{'Ignácio'}</span>",
    "const mestre = 'Gabriel Marcondes';",
    /* Nome que nunca esteve neste arquivo: a peneira é vocabulário
       declarado, não lista negra de nomes já vistos. */
    '<small>Hiroshi Nakamura</small>',
  ];
  for (const plantio of plantios) {
    const palavras = [...palavrasFixasNaTela(codigo + '\n' + plantio).keys()];
    const intrusas = palavras.filter(palavra => !DECLARADAS.has(palavra));
    assert.ok(intrusas.length > 0, 'passou batido: ' + plantio);
  }
});

test('nome citado em comentário não conta como conteúdo de tela', () => {
  /* Senão o arquivo não poderia nem explicar o que foi removido, e a
     varredura viveria acusando a própria documentação. */
  const trecho = [
    '/* O elenco fixo Ignácio, Jansen e Kenai saiu daqui. */',
    '// Nem o arco Pequeninis volta.',
    '<div>ARCO ATUAL</div>',
  ].join('\n');
  const palavras = [...palavrasFixasNaTela(semComentarios(trecho)).keys()];
  assert.deepEqual(palavras.filter(p => !DECLARADAS.has(p)), []);
  assert.ok(palavras.includes('ARCO'), 'a varredura comeu o texto de tela junto com o comentário');
});

const MARCADORES_DE_AUSENCIA = new Set(['', '—', 'Crônica sem título', '(Sem título)']);

test('campo da crônica não cai para valor de reserva', () => {
  /* `campo || alguma coisa` é por onde a mentira entra: o campo vazio
     de uma mesa passa a mostrar o dado de outra. Só é permitido cair
     para marcador de ausência, que não afirma nada. */
  const reservas = [...codigo.matchAll(/\b(?:selectedEntry|entry)(?:\?\.|\.)(\w+)\s*\|\|\s*(['"])(.*?)\2/g)]
    .map(m => ({ campo: m[1], reserva: m[3] }));
  assert.ok(reservas.length > 0, 'a varredura de reserva não achou nada: o padrão mudou');
  const inventadas = reservas.filter(r => !MARCADORES_DE_AUSENCIA.has(r.reserva));
  assert.deepEqual(inventadas, [],
    'campo de crônica caindo para valor de reserva: campo vazio omite a seção, não empresta dado.');
});

test('a varredura de reserva pega uma reserva plantada', () => {
  const plantado = codigo + "\nconst ato = selectedEntry?.ato || 'Ato III';";
  const reservas = [...plantado.matchAll(/\b(?:selectedEntry|entry)(?:\?\.|\.)(\w+)\s*\|\|\s*(['"])(.*?)\2/g)]
    .map(m => m[3]);
  assert.ok(reservas.some(r => !MARCADORES_DE_AUSENCIA.has(r)), 'reserva plantada passou batido');
});

test('nenhuma porcentagem fixa fazendo as vezes de medida', () => {
  /* A barra de progresso da sessão ficou presa num valor fixo por
     tempo demais. Porcentagem em folha de estilo só vale como forma:
     50% é círculo, 100% é caixa cheia. Qualquer outra é medida — e
     medida inventada é mentira com aparência de número. */
  const soFormas = new Set(['50', '100']);
  const encontradas = [...codigo.matchAll(/(\d+(?:[.,]\d+)?)%/g)].map(m => m[1]);
  const medidas = encontradas.filter(valor => !soFormas.has(valor));
  assert.deepEqual(medidas, [],
    'porcentagem fixa em ' + CAMINHO + ': progresso e medida vêm do dado ou não aparecem.');
});

test('o que já apareceu inventado nesta tela não volta', () => {
  /* Lista do que foi de fato removido, nome por nome. A peneira de
     palavras já pegaria, mas aqui fica escrito o que aconteceu. */
  const nomesRemovidos = [
    'O Castelo', 'Trem Maglev', 'Salar de Uyuni', 'Thermas dos Laranjais',
    'Pequeninis', 'Ato III',
    'Ignácio', 'Jansen', 'Kenai', 'Elyon', 'Mateeo',
    'Gabriel Marcondes',
  ];
  const voltaram = nomesRemovidos.filter(nome => codigo.includes(nome));
  assert.deepEqual(voltaram, [], 'conteúdo inventado reapareceu em ' + CAMINHO);
});

test('não há cor amarrada a nome de personagem', () => {
  /* A cor do participante saía de uma tabela de nomes conhecidos: fora
     daquele elenco, ninguém tinha cor própria. Agora sai do hash do
     nome, e vale para qualquer mesa. */
  assert.ok(/normalize\('NFD'\)/.test(codigo), 'a normalização do nome sumiu');
  assert.ok(!/normalized\.includes\(/.test(codigo),
    'voltou a comparar o nome do participante com nome conhecido');
  assert.ok(/participantPalette\[/.test(codigo), 'a cor por hash sumiu');
});

test('seção sem dado some em vez de aparecer vazia', () => {
  /* Cada uma destas seções é opcional porque o campo é opcional. Sem o
     campo, a seção inteira não é desenhada — não aparece rótulo órfão
     nem valor de enfeite. */
  const guardas = [
    ['arco no painel lateral', /\{arcTitle&&</],
    ['tarja de arco e ato no banner', /\{bannerTag&&</],
    ['frase de impacto', /\{sessionQuote&&</],
    ['duração da sessão', /\{sessionDuration&&</],
    ['local da sessão', /\{sessionLocation&&</],
    ['mestre da sessão', /\{sessionMaster&&</],
    ['personagens presentes', /\{participantNames\.length>0&&</],
  ];
  for (const [nome, padrao] of guardas) {
    assert.ok(padrao.test(codigo), 'seção sem guarda de dado: ' + nome);
  }
});

test('a linha do tempo não é recorte da narrativa', () => {
  /* Era rotulada LINHA DO TEMPO e mostrava as cinco primeiras linhas
     do texto cortadas em 75 caracteres: nem linha, nem tempo. Saiu
     inteira. Se um dia voltar, tem de vir de dado de cronologia. */
  assert.ok(!/LINHA DO TEMPO/.test(codigo), 'o rótulo de cronologia voltou');
  assert.ok(!/narrativeLines\.slice\(/.test(codigo),
    'voltaram a cortar a narrativa para posar de cronologia');
});

test('a lista de outros arcos não volta a ser inventada', () => {
  assert.ok(!/OUTROS ARCOS/.test(codigo), 'a lista de arcos cravada voltou');
});
