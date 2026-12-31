# Mosaico — portfólio da Renata Rodrigues

Um portfólio em canvas infinito: o trabalho no centro e as referências soltas em volta. Dando zoom out até o fim aparece a **Borda do mapa** ("here be more references") e, continuando, o **Archive** com tudo o que foi guardado.

O site é estático: HTML, CSS e JavaScript puros, sem instalar nada. O conteúdo fica separado do código, em `content/`.

## Estrutura

```
index.html                 a página
assets/css/tokens.css      cores, fontes, espaços e sombras (vêm do design system Mosaico)
assets/css/style.css       o visual dos cards, menus, Borda do mapa e Archive
assets/js/app.js           o canvas: layout, zoom, arrastar, Borda do mapa e Archive
content/profile.json       seus dados: sobre, links, experiência, cases
content/refs.json          todas as referências (livros, artigos, notas, citações)
content/images/            capas e imagens das referências
design-system/             cópia do design system Mosaico (o site não usa esta pasta)
```

## Como adicionar uma referência

Abra `content/refs.json` e acrescente um item na lista (separado por vírgula do anterior). Os campos mudam conforme o tipo:

**Livro**
```json
{
  "type": "book",
  "onBoard": true,
  "saved": "2026-12-28T10:00",
  "title": "Thinking in Systems",
  "author": "Donella Meadows",
  "status": "BOOK",
  "image": "content/images/tis.jpg",
  "url": "https://www.goodreads.com/book/show/3828902-thinking-in-systems"
}
```

**Artigo (Medium, Substack…)**
```json
{
  "type": "article",
  "onBoard": false,
  "saved": "2026-12-28T10:05",
  "title": "Título do artigo",
  "author": "Nome da pessoa",
  "source": "Medium",
  "pub": "Bootcamp",
  "eyebrow": "MEDIUM · 6 MIN READ",
  "image": "content/images/nome-da-imagem.jpg",
  "url": "https://medium.com/..."
}
```
`Substack` e `Medium` têm card próprio, em 4 tamanhos que se alternam sozinhos por ordem de `saved` (quadrado, largo, alto, grande). `pub` é o nome da publicação: aparece no topo do card do Substack e como "in Bootcamp" no Medium. O tempo de leitura sai do `eyebrow`.

As outras fontes usam o card geral de artigo. Já têm selo: `Dribbble`, `Behance`, `LinkedIn`, `Pinterest`.

**Citação**
```json
{ "type": "quote", "onBoard": true, "saved": "2026-12-28T10:10",
  "title": "O texto grifado, sem aspas.", "author": "Don Norman", "source": "Emotional Design" }
```

**Nota**
```json
{ "type": "note", "onBoard": false, "saved": "2026-12-28T10:15",
  "title": "O texto da nota.", "author": "Renata", "date": "28 dez", "url": "https://substack.com/@rnteaa" }
```

### O que cada campo faz

- `onBoard`: `true` coloca a referência no Board (em volta do portfólio). `false` deixa só no Archive.
- `saved`: data e hora em que você salvou (`AAAA-MM-DDTHH:MM`). Tudo é ordenado por esse campo, do mais novo para o mais antigo: no Board, na Borda do mapa (as 7 últimas) e no Archive.
- `image`: caminho de uma imagem dentro de `content/images/`. Use JPG de até ~600px de largura.
- `url`: para onde o card leva ao ser clicado. Pode ficar de fora.

Para **remover**, apague o item. Para **editar**, mude o texto. Para **mandar algo para o Board**, troque `onBoard` para `true`.

## Como ver no seu computador

O navegador não deixa a página ler os arquivos `content/*.json` se você abrir o `index.html` direto (dois cliques). Rode um servidor simples na pasta do projeto:

```
python3 -m http.server 8000
```

e abra http://localhost:8000.

## Publicar no GitHub Pages

1. No GitHub, abra o repositório → **Settings** → **General** e, em "Danger Zone", torne o repositório **público** (o Pages gratuito só funciona em repositório público).
2. Vá em **Settings → Pages**. Em "Build and deployment", escolha **Deploy from a branch**, branch **main**, pasta **/ (root)**, e salve.
3. Em um ou dois minutos o site fica em `https://rnteaa.github.io/portfolio-canvas/`.

## Usar o seu domínio

1. Em **Settings → Pages → Custom domain**, escreva o domínio (por exemplo `renatarodrigues.com`) e salve. O GitHub cria um arquivo `CNAME` no repositório.
2. No site onde você comprou o domínio, configure o DNS como a página de ajuda do GitHub Pages indica ("Managing a custom domain for your GitHub Pages site"): registros `A` apontando para os endereços do GitHub Pages no domínio principal e um `CNAME` de `www` para `rnteaa.github.io`.
3. Depois que o domínio verificar, marque **Enforce HTTPS**.

## Design system

As decisões visuais estão no design system **Mosaico**, com uma cópia em [`design-system/`](design-system/README.md): regras, `tokens.json` e um README e uma prévia por componente. Quando algo mudar de forma definitiva no protótipo, o design system é atualizado no fim da sessão, e com ele a pasta `design-system/` e o `assets/css/tokens.css`.

## O que funciona no site

- **Board**: arrastar, pinça ou Ctrl + scroll para zoom, mini mapa clicável, See all / centralizar, filtro All / Work.
- **Ações**: Add (nota, citação ou link — só na tela de quem visita, não salva), Shuffle, ordenar por cor e Surprise.
- **Cases**: clique abre a folha com Context / Process / Outcome e "Next case".
- **Likes**: o coração de cada referência fica salvo no navegador de quem visita.
- **Player**: toca vídeos do YouTube. Troque ou adicione músicas em `music` no `content/profile.json` (ex.: `{ "youtube": "4t4AQ15yj1M" }`, o código depois de `v=` no link). Título e canal aparecem sozinhos. Pela regra do YouTube, o vídeo fica visível numa capa de 200×200 enquanto toca.
- **Borda do mapa → Archive**: no zoom mínimo aparecem as 7 últimas referências salvas; continuar afastando (ou segurar o "−") leva ao Archive. Esc volta.
- **Dark mode**, salvo no navegador.
