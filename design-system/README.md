# Mosaico

Mosaico é o portfólio da Renata: um canvas infinito onde o trabalho dela fica no centro e as referências que ela guarda ficam soltas em volta. A identidade vem das referências (capas, imagens, frases), não da interface. A interface fica quieta para o conteúdo aparecer.

## As três áreas

- **Board (ou Portfolio)**: o bloco da Renata no centro (sobre, experiência, cases, contato) e as referências soltas em volta, em ordem de última salva, girando no sentido horário a partir da esquerda.
- **Borda do mapa**: a tela "here be more references", que aparece ao continuar dando zoom out. Mostra sempre as **últimas 7 referências salvas**, no layout do Archive, espiando pelas bordas. Só o controle de zoom fica visível.
- **Archive**: a coleção completa, em colunas (masonry), crua de propósito. Título "← Renata / Archive".

## Princípios

1. **O conteúdo dá a cor.** A interface usa `canvas`, `card`, `ink` e `ink-muted`; a cor aparece nas capas, imagens e selos de fonte.
2. **Ordem de salvas.** Tudo que é referência tem `saved` e aparece da mais nova para a mais antiga, no Board, na Borda do mapa e no Archive.
3. **Um grid, quatro tamanhos.** Unidade `grid-unit` (175px) e espaço `grid-gap` (40px): 1×1, 2×1, 1×2 e 2×2.
4. **Cada fonte tem um estilo.** Um card por tipo de fonte, para reconhecer de onde veio sem ler.
5. **Bagunça com ordem.** Referências levemente giradas (±3,5°), sem títulos de coleção.

## Cards por fonte (no Board)

| Fonte | Estilo | Tamanho no Board |
| --- | --- | --- |
| Livro | capa na moldura `frame`, inclinada -3°, `shadow-book` | 1×2 |
| Medium | nativo, editorial: autor, título em serifa, miniatura, selo "M" e tempo de leitura | alterna os 4 tamanhos |
| Substack | nativo, newsletter: publicação com selo "S", título em serifa, botão Read | alterna os 4 tamanhos |
| Nota | Recorte: texto serifado + assinatura mono | 2×1 |
| Citação | Recorte: texto grifado com `highlight` + assinatura mono | 2×2 |
| Dribbble, Behance | selo da fonte sobre a imagem | alterna os 4 tamanhos (ainda não está no site) |
| Cosmos, Are.na, Pinterest, LinkedIn, X | estilo nativo de cada site | alterna os 4 tamanhos (ainda não está no site) |

**Alternância de tamanhos.** Dentro de cada fonte, a 1ª referência salva é quadrada (1×1), a 2ª larga (2×1), a 3ª alta (1×2), a 4ª grande (2×2) e a 5ª volta ao quadrado. A conta começa na mais antiga, então salvar algo novo não muda o tamanho das que já estavam lá.

**Sem números que envelhecem.** Curtidas, comentários e visualizações da fonte não aparecem nos cards.

No Archive e na Borda do mapa, todos usam o **tile do Archive**: artigos em tile branco com borda `archive-line` e título em `archive-title`; livros na moldura `frame`; notas e citações em Recorte.

## Bloco do portfólio

O centro do Board, sempre igual e nunca girado, num grid de 6×6 unidades:

- **AboutCard**: avatar "RR", nome e frase curta.
- **SectionCard**: "How this works", uma frase sobre como o portfólio funciona e por que nasceu.
- **LinkCard**: LinkedIn, Resume e contato por e-mail, cada um com uma pílula de ação.
- **StatusCard**: "Currently at Teachable", com a cara do site da empresa: preto, verde-limão e serifa condensada.
- **PlaceCard**: mapa desenhado de São Paulo.
- **ExperienceTimeline**: 5 cargos alternando em volta de uma linha numerada.
- **CaseCard**: Teachable Checkout e Design sprint, cada um com sua cor e um celular desenhado.

As cores do bloco (status, mapa, cases, gradientes da experiência) existem só aqui; as referências em volta não usam essas cores.

## Navegação e vidro

Os controles ficam por cima do canvas em painéis de **vidro** (inspirado no iOS): `glass` + `glass-edge` + blur 12px com saturação 1.9 + `shadow-glass`, sempre a `space-7` das bordas.

- Esquerda: **GlassPanel** (nome, All/Work, Go to). Os **ActionButtons** (Add, Shuffle, Sort by color, Surprise me) saíram do site.
- Topo direito: **MusicPlayer** e botão de dark mode.
- Base: **Minimap** à esquerda; **See all** + mira e **ZoomControl** à direita.

A Borda do mapa chega em **10% de zoom**, para a pessoa insistir um pouco mais no zoom out antes do Archive. No celular, o limite é o zoom em que o Board inteiro cabe na tela, se for menor.

Com mouse, o Board tem um cursor próprio, a **Peça que fala** (BoardCursor). No Archive, nos menus e nas folhas o cursor é o normal. No celular, os detalhes abrem numa folha que sobe de baixo (**BottomSheet**).

Na Borda do mapa tudo some com um fade de 0,35s, menos o ZoomControl. No Archive os controles dão lugar ao **ArchiveHeader**.

## Componentes por grupo

- **Portfolio**: AboutCard, SectionCard, LinkCard, StatusCard, PlaceCard, CaseCard, ExperienceTimeline.
- **Referências**: Card, BookCard, ArticleCard, Recorte, SourceBadge.
- **Navegação**: GlassPanel, BoardCursor, BottomSheet, MusicPlayer, Minimap, ZoomControl, ActionButtons (fora do site).
- **Borda do mapa**: EdgeScreen.
- **Archive**: ArchiveHeader, ArchiveFilter, ArchiveTile.
- **Marca**: Favicon.

## Como este sistema é atualizado

Este sistema registra só o que já foi **decidido** no protótipo (o arquivo "Borda do mapa + transição contínua" no canvas do Mosaico). Explorações e testes não entram. A atualização acontece uma vez, ao final de cada sessão de trabalho.

## Tipografia

- **Inter** (`sans`) para a interface: nome, títulos de card, metadados, rótulos.
- **Georgia** (`serif`) para o que é leitura: citações, notas, títulos dos cards do Substack e do Medium, títulos no Archive e "here be more references".
- **Instrument Serif** (`brand`) só no StatusCard.
- **Mono** (`mono`) só para assinaturas ("— Renata, 27 dez").

## Movimento

Cards mudam de lugar em `.45s cubic-bezier(.22,1,.36,1)`. No hover, o card sobe 3px e ganha `shadow-card-hover`. A passagem do Board para o Archive é contínua: um único valor guia tudo, do primeiro espiar da Borda do mapa até o Archive aberto. Com "reduzir movimento", as transições somem, a faixa da Teachable para e o favicon fica na versão parada.

## Voz

Interface em inglês, curta, em caixa baixa quando possível: "here be more references", "Everything I keep, unfiltered", "keep zooming out". Sem exclamações.

## Conteúdo

As referências vêm de Medium (lista pública "References"), Substack (tudo do perfil), livros e envios diretos. Duas tarefas semanais adicionam novidades só no Archive; o que vai para o Board é decisão da Renata.
