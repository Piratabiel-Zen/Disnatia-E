import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * O CANTO DA MESA CHEGANDO AOS PAINÉIS DAS ABAS
 *
 * Vinte e três painéis de conteúdo cravavam o `border-radius` na mão, então
 * mesa nenhuma se distinguia por FORMA: o veneziano pede 14px e nada usava
 * 14; a mortalha pede 0px e nada usava 0. Agora cada um lê
 * `var(--canto-mesa, <valor de hoje>)`.
 *
 * DUAS COISAS QUE ESTE TESTE PROTEGE, e as duas já quase deram errado:
 *
 * 1. A declaração precisa continuar lendo a variável. É fácil alguém voltar
 *    a cravar um número ao mexer no painel, e o defeito é invisível: a tela
 *    continua bonita, só que igual em toda mesa.
 *
 * 2. Toda uma delas precisa de RESERVA. Um `var(--canto-mesa)` pelado
 *    quebra a Dinastia E, que por decisão deliberada do App.jsx não recebe
 *    variável de mesa nenhuma — sem reserva o raio cai para 0 e a mesa
 *    principal fica com os vinte e três painéis em canto vivo de uma vez.
 *
 * O teste não fixa o NÚMERO da reserva: isso seria testar a forma do
 * código, e um redesenho legítimo do raio base passaria a reprovar sozinho.
 * Fixa a garantia — variável lida, reserva presente e plausível.
 *
 * `.regra-verbetes article` está na tabela com o descendente de propósito.
 * O seletor de origem é (0,1,1); um `.regra-verbetes` sozinho é (0,1,0) e
 * PERDERIA, deixando o verbete com o raio velho no meio de painéis já
 * ajustados. Se alguém "simplificar" o seletor, a busca aqui não acha e o
 * teste reprova.
 */

const RAIZ = new URL('..', import.meta.url).pathname;

/* Painel de conteúdo, uma linha por declaração. A folha é a da feature, e
   não uma folha compartilhada, porque as folhas das abas entram no <head>
   depois do que o App importa: com a mesma especificidade quem ganharia é a
   ordem. O porquê completo está em src/styles/identidade-da-mesa.css. */
const PAINEIS = [
  ['src/features/classes/classes.css', '.classe-hero'],
  ['src/features/classes/classes.css', '.classe-lore'],
  ['src/features/classes/classes.css', '.classe-passive'],
  ['src/features/classes/classes.css', '.classe-ability'],
  ['src/features/classes/classes.css', '.classe-chip'],
  ['src/features/classes/forja.css', '.forja-block'],
  ['src/features/classes/forja.css', '.forja-ability'],
  ['src/features/regras/regras.css', '.regra-aberta'],
  ['src/features/regras/regras.css', '.regra-aviso'],
  ['src/features/regras/regras.css', '.regra-verbetes article'],
  ['src/features/cain/referencia-cain.css', '.ref-secao'],
  ['src/features/cain/referencia-cain.css', '.ref-cartao'],
  ['src/features/documentos/documentos.css', '.arquivo-folha'],
  ['src/features/documentos/documentos.css', '.arquivo-item'],
  ['src/features/pecados/pecados.css', '.pecados-ficha'],
  ['src/features/pecados/pecados.css', '.pecados-item'],
  ['src/features/pecados/pecados.css', '.pecados-bloco'],
  ['src/features/oneshot/talentos-one-shot.css', '.ost-carta'],
  ['src/features/oneshot/regras-one-shot.css', '.osr-capitulo'],
  ['src/features/oneshot/regras-one-shot.css', '.osr-secao'],
  ['src/features/oneshot/fichas-one-shot.css', '.osl-cartao'],
  ['src/features/oneshot/aparicoes.css', '.apa-detalhe'],
  ['src/features/oneshot/aparicoes.css', '.apa-escondido'],
];

const semComentarios = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** Pares (lista de seletores, corpo) de cada regra folha, @media incluído. */
function regras(css) {
  const achadas = [];
  const padrao = /([^{}]+)\{([^{}]*)\}/g;
  let achou;
  while ((achou = padrao.exec(semComentarios(css))) !== null) {
    const prefixo = achou[1].trim();
    if (!prefixo || prefixo.startsWith('@')) continue;
    achadas.push({
      seletores: prefixo.split(',').map((s) => s.trim().replace(/\s+/g, ' ')).filter(Boolean),
      corpo: achou[2],
    });
  }
  return achadas;
}

/** Valores de `border-radius` declarados num corpo de regra, na ordem. */
function raios(corpo) {
  const encontrados = [];
  const padrao = /(?:^|;)\s*border-radius\s*:\s*([^;]+)/g;
  let achou;
  while ((achou = padrao.exec(corpo)) !== null) encontrados.push(achou[1].trim().replace(/\s*!important$/, ''));
  return encontrados;
}

const RESERVA_PLAUSIVEL = /^(\d+(\.\d+)?(px|rem|em|%)|var\(\s*--[\w-]+\s*,[^)]+\))$/;

test('os 23 painéis das abas leem o canto da mesa, com reserva', () => {
  const falhas = [];
  let conferidas = 0;

  for (const [folha, seletor] of PAINEIS) {
    const css = readFileSync(join(RAIZ, folha), 'utf8');
    const comRaio = regras(css)
      .filter((r) => r.seletores.includes(seletor))
      .flatMap((r) => raios(r.corpo));

    if (comRaio.length === 0) {
      falhas.push(`${folha}: nenhuma regra \`${seletor}\` declara border-radius — seletor renomeado, simplificado ou declaração removida`);
      continue;
    }

    /* Todas as declarações do seletor, não só a primeira: um
       `border-radius:3px` acrescentado depois sobrescreveria a variável. */
    for (const valor of comRaio) {
      conferidas += 1;
      const lido = /^var\(\s*--canto-mesa\s*(?:,\s*([^)]*?)\s*)?\)$/.exec(valor);
      if (!lido) {
        falhas.push(`${folha} \`${seletor}\`: border-radius vale \`${valor}\` em vez de \`var(--canto-mesa, <valor de hoje>)\` — a mesa deixa de se distinguir por forma`);
        continue;
      }
      const reserva = lido[1];
      if (!reserva) {
        falhas.push(`${folha} \`${seletor}\`: \`${valor}\` está sem reserva — na Dinastia E, que não recebe variável de mesa, o canto cairia para 0`);
      } else if (!RESERVA_PLAUSIVEL.test(reserva)) {
        falhas.push(`${folha} \`${seletor}\`: reserva \`${reserva}\` não é uma medida de canto reconhecível`);
      }
    }
  }

  assert.deepEqual(falhas, [], `O canto por mesa parou de chegar nas abas:\n${falhas.join('\n')}`);
  assert.equal(conferidas >= PAINEIS.length, true,
    `esperava ao menos ${PAINEIS.length} declarações conferidas, achei ${conferidas}`);
});

const todasAsFolhas = (pasta, achados = []) => {
  for (const nome of readdirSync(pasta)) {
    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) todasAsFolhas(caminho, achados);
    else if (nome.endsWith('.css')) achados.push(caminho);
  }
  return achados;
};

test('nenhum `--canto-mesa` no site inteiro fica sem reserva', () => {
  const falhas = [];
  for (const caminho of todasAsFolhas(join(RAIZ, 'src'))) {
    const css = semComentarios(readFileSync(caminho, 'utf8'));
    const padrao = /var\(\s*--canto-mesa\s*(,\s*([^)]*))?\)/g;
    let achou;
    while ((achou = padrao.exec(css)) !== null) {
      if (!achou[2] || !achou[2].trim()) {
        const linha = css.slice(0, achou.index).split('\n').length;
        falhas.push(`${caminho.slice(RAIZ.length)}:${linha}: \`${achou[0]}\` sem reserva`);
      }
    }
  }
  assert.deepEqual(falhas, [], `A Dinastia E não publica \`--canto-mesa\`; sem reserva o raio vira 0:\n${falhas.join('\n')}`);
});
