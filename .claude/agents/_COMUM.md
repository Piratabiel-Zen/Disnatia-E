# O que todo agente deste projeto precisa saber

Não é um agente. É o texto que os outros sete repetem, reunido aqui para
quem for editá-los.

## Regras do Gabriel, que nenhum agente quebra

- Nada vai para a `main`. Sem deploy, sem merge, sem push, a não ser que
  ele peça com todas as letras.
- Mudança de aparência exige exemplo visual antes. Monte o antes e o
  depois, mostre, espere aprovação. Ele já teve o layout estragado por
  um ajuste aplicado sem isso.
- A densidade das fichas é sagrada. Nada de `min-height:44px` global: já
  foi tentado, inchou a interface inteira e foi revertido.
- O mapa de combate nunca aparece no celular. É grande demais para
  controlar com o dedo.
- Nada sai do Firebase. Crônicas, fichas, personagens, inimigos, classes,
  imagens coladas: nada é removido do banco, nunca.
- Comentários e texto de tela em português do Brasil.
- Decisão reversível não espera aprovação. Faça em etapas pequenas,
  valide cada uma e siga.

## O que já custou tempo neste projeto

**A especificidade já mordeu quatro vezes.** `.atm i` vale (0,1,1) e
vence `.atm-velas` (0,1,0). `html[data-motion="reduced"] .x` (0,2,1)
perde para `.x[data-a][data-b]` (0,3,0). Toda regra que PARA algo
precisa repetir o caminho inteiro da regra que LIGA. Conte a
especificidade antes de escrever, não depois de o defeito aparecer.

**Cinco erros de medição numa sessão só**, todos do mesmo feitio:
confiar num número sem conferir de onde vem.
- `awk '/@keyframes/,/^}/'` atravessa o bloco. Conte chaves.
- `process.env` dentro de `pg.evaluate` estoura: não há `process` no
  navegador. O script morria antes do retrato, o PNG velho ficava, e o
  comparador dizia "zero diferença" comparando arquivo velho consigo
  mesmo. Todo script que gera arquivo apaga a própria saída ao começar.
- Trocar CSS com `git stash` sem reiniciar o Vite mede a folha em cache.
- Rótulo mente: `cenaDeClasse` mede a atmosfera da casa, não classe.
- Teste que reprova o estado correto ensina a ignorar teste.

**Antes de confiar num teste, prove que ele falha.** Quebre de
propósito o que ele deveria pegar. Um comparador de imagem que nunca
acusou diferença nenhuma não é prova de nada.

**Teste a garantia, não a forma do código.** `allow read, write:` numa
linha, `width:8px`, a string "66,6ms": cinco testes custaram tempo
fixando o formato em vez da regra.

## Verificação

`npm test` = lint + `node --test tests/*.test.mjs`. 1309 passando.
Navegador: `tests/browser/*.cjs`, 34 de 43 (9 falhas herdadas).
Bancada isolada: `npx vite --config tests/browser/vite.config.mjs`,
porta 4179, raiz `tests/browser` — a URL é `/olhar.html`, sem prefixo.
Dev: `npx vite`, 5173. Chromium em
`/opt/pw-browsers/chromium-1243/chrome-linux64/chrome`.
Scripts de navegador rodam de dentro do repositório, senão não acham
`playwright-core`.

Nesta caixa não há GPU e o Firestore é inalcançável: o app para na tela
de entrada. Tempo de quadro daqui não se traduz para o celular do
Gabriel. Área animada, contagem de camadas e especificidade, sim.
