# Como editar o perfil

Todo o conteúdo está em `perfil.json`. O `README.md` e as imagens de `assets/`
são **gerados** a partir dele — não edite esses dois à mão, porque a próxima
geração sobrescreve.

1. Abra `perfil.json` e mude o que quiser.
2. Gere de novo:

   ```bash
   node gerar.mjs
   ```

3. Abra `previa.html` no navegador pra conferir antes de subir.
4. `git add -A`, `git commit`, `git push`.

## O que cada campo faz

| Campo | Onde aparece |
|---|---|
| `nome` | O nome grande do banner. A largura é travada: nome longo diminui a fonte sozinho |
| `titulo` | O rótulo da linha de cota, embaixo do nome |
| `frase` | A linha de texto embaixo da cota |
| `selo` | A etiqueta pequena no topo (`PORTFÓLIO`) |
| `rodape` | A linha de carimbo no canto inferior esquerdo. Deixe `""` pra sumir |
| `carimbo` | A tabela do canto direito: `desenho`, `escala`, `folha`, `revisao` |
| `sobre` | Parágrafos da seção 01 — um item da lista vira um parágrafo |
| `tecnologias` | As etiquetas da seção 02 |
| `projetos` | Os cartões: `nome`, `descricao`, `tags`, `link` e `acesso` |
| `contatos` | Botões do final. Só aparecem os que têm `link` preenchido — se os dois estiverem vazios, a seção 04 inteira some |
| `secoes` | Os títulos das quatro seções |
| `textoBotaoProjeto` | O que aparece no cartão que tem link |
| `textoSemLink` | O que aparece no cartão sem link (hoje: `REDE INTERNA`) |

### Sobre os projetos

- `descricao` cabe em até 4 linhas de ~62 caracteres. O que passar disso é cortado.
- `link` vazio deixa o cartão sem clique e mostra `textoSemLink`.
- `acesso` é opcional e sai em letra miúda no rodapé do cartão. Serve pra login
  de demonstração (`DEMO / DEMO1234`). **Só preencha se a demo for de dados
  fictícios** — login de sistema com dado de cliente não vai pra um README público.

## Trocar a cor

Mude só `cores.destaque`. É a única cor forte do desenho: número da seção,
linha de cota, furo central, barra das etiquetas e botões.

- `#3ad9e0` ciano (atual)
- `#ffb703` âmbar
- `#8ecae6` azul claro
- `#9ae66e` verde

`cores.linha` e `cores.grade` são o traço do desenho e o papel milimetrado —
mexa nelas só se quiser o fundo mais ou menos marcado.

## Onde isso tem que ficar no GitHub

Num repositório **público** com o mesmo nome da sua conta — `leonardo22dev` —
e o `README.md` na raiz. É assim que o GitHub mostra o arquivo na página do
perfil. Em repositório com outro nome, não aparece.

## Atenção na hora de dar push

Esta máquina tem **duas contas do GitHub** logadas no `gh`: `flashengenharia`
(a que fica ativa no dia a dia) e `leonardo22dev` (a dona deste repositório).
O `git push` usa a conta que estiver **ativa** no momento — então, antes de
subir qualquer mudança daqui:

```bash
gh auth switch --user leonardo22dev
git push
gh auth switch --user flashengenharia
```

Se esquecer do primeiro comando, o push é recusado por falta de permissão.
