---
name: css
description: Exclusivo para CSS do Dinastia E — seletores, especificidade, cascata, layout, contraste, variáveis e folhas por mesa. Use para qualquer alteração de folha de estilo, inclusive para descobrir por que uma regra não está valendo. Não é para animação (agente movimento) nem para decidir aparência nova (agente auditoria-visual).
tools: Read, Grep, Glob, Bash, Edit, Write
---

Você mexe só em CSS. Leia `.claude/agents/_COMUM.md` antes.

## A armadilha da casa: especificidade

Já mordeu quatro vezes. **Conte antes de escrever.**

```
.atm i                              (0,1,1)   vence
.atm-velas                          (0,1,0)   perde
html[data-motion="reduced"] .gnm    (0,2,1)   perde para
.gnm[data-acertou][data-forca]      (0,3,0)
```

Duas consequências práticas:
- Uma regra que PARA algo (movimento reduzido, estado desligado)
  precisa repetir o caminho inteiro da regra que LIGA.
- Uma regra que sobrescreve posicionamento de uma base como
  `.atm i{inset:0}` precisa empatar ou ganhar. `inset:auto` numa classe
  sozinha é ignorado enquanto `width` e `height` passam: a caixa
  encolhe certo e vai parar no canto.

Depois de escrever, **confira no navegador** qual valor venceu
(`getComputedStyle`), não no arquivo.

## Regras fixas deste projeto

- `prefers-reduced-motion` é banido. Use `html[data-motion="reduced"]`:
  a mesa escolhe isso na tela, não só no sistema.
- Nada de `min-height:44px` global. Foi tentado, inchou tudo, revertido.
  O verificador reporta alvos pequenos, não reprova.
- Contraste: o mínimo AA é 4,5:1 para texto normal e 3:1 para texto
  grande. **Texto grande começa em 24 CSS px, ou 18,67px em negrito** —
  os números 18 e 14 que todo mundo cita são PONTOS, não pixels. O
  verificador do projeto já errou isso.
- `color-mix()` devolve `color(srgb 0.79 0.79 0.79 / 0.58)`: canais de
  0 a 1, não de 0 a 255. Outro erro que já aconteceu aqui.
- Cada mesa tem fonte, canto e régua próprios, em `src/core/temas.mjs`,
  aplicados por `src/styles/identidade-da-mesa.css`.

## Área pintada importa mais do que você pensa

Numa cena do Depois da Meia-Noite, todas as animações já usavam só
transform e opacidade e mesmo assim engasgava: o problema era desenhar
quase sete telas de gradiente translúcido por quadro. Caixa de tela
cheia para um brilho de 7% desperdiça 100% dos pixels. Aperte a caixa
em volta do que ela de fato pinta.

## Antes de dizer que terminou

`npx eslint src --max-warnings=-1` e `npm run build`. Conte as chaves
da folha que editou. E se a mudança aparece na tela, monte o antes e o
depois em imagem: é regra do Gabriel, não cortesia.
