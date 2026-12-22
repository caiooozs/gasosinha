# Contrato: front (mudanças da 002)

Este contrato estende o [contrato de UI da 001](../../001-gas-price-map/contracts/ui.md). Rotas,
URLs, MVVM e regras de acessibilidade continuam iguais.
- Os viewmodels entregam textos prontos, e as views não formatam nem calculam nada (Princípios IV
  e VIII).
- O link do posto continua sendo só `/postos/[cnpj]`. O combustível escolhido nunca vai para a URL
  (R7).

## Viewmodels

| Hook | Entrada | Saída para a view |
|---|---|---|
| `useCombustivel()` (novo, `features/combustiveis/viewmodels`) | Nada | `{ combustivel: Combustivel, nome: string, opcoes: { id, nome }[], escolher(c), anuncio: string \| null }`. Usa `useSyncExternalStore`: no servidor e na hidratação vale `'gasolina_comum'`, e depois vale `resolverCombustivel(localStorage['gasosinha-combustivel'])`. `escolher` grava a escolha (com `try/catch`: com o armazenamento bloqueado, vale só nesta visita) e a marca `gasosinha:combustivel-trocado`. `anuncio` traz "Mostrando os preços de etanol" depois de uma troca, para a região `aria-live` (FR-018). |
| `usePostosNaArea({ bboxVisivel, zoom, hoje, selecionado })` | Igual à 001 | A mesma saída da 001, mais `totalNaArea`, o número de postos da área visível antes do filtro por combustível. Por dentro: chama o RPC `postos_com_combustiveis_na_area` (a chave do TanStack Query continua só a área), lê `useCombustivel()` e aplica `postosDoCombustivel(postos, combustivel)` **antes** de agrupar, ordenar, montar a régua e o "mais barato". Trocar de combustível não refaz a consulta. Os rótulos e o `nomeAcessivel` dos marcadores incluem o combustível e a unidade (R9): "…, etanol R$ 4,59 há 3 d, coletado em 20/10/2026" e "…, GNV R$ 4,89 por metro cúbico há 2 d, …". Se o posto `selecionado` não vende o combustível escolhido, o marcador dele sai do mapa, mas nada fecha o painel do detalhe (a troca não muda a URL); o destaque do detalhe passa ao primeiro combustível que o posto vende (R6). |
| `useListaPostos(postos, hoje)` | Igual à 001 | Igual à 001, mais o `subtitulo` ("Área visível do mapa · Etanol") e o `textoVazia`. O `vazia` continua `boolean`, como na 001. O `textoVazia` traz "Nenhum posto nesta área" quando não há posto nenhum na área, ou "Nenhum posto desta área vende GNV" quando há postos, mas nenhum vende o combustível. Para saber qual dos dois vale, o hook recebe também `totalNaArea`, o número de postos da área visível antes do filtro, que vem do `usePostosNaArea`. Preços, régua e diferenças do GNV levam a unidade (R9). |
| `useDetalhePosto(cnpj, hoje)` | Igual à 001 | `DetalheVM` da 002 ([data-model](../data-model.md#tipos-de-domínio-front)): `emFoco`, `combustiveis` (a tabela), `historicos`, `comparacaoEtanol` e `semCombustivel`, além dos campos da 001, que passam a valer para o combustível em foco. O foco vem de `useCombustivel()`. Se o posto não vende o combustível escolhido, o foco é o primeiro que ele vende (R6). A consulta (`detalhe_posto`) e a chave não mudam. |
| `useAbaHistorico(cnpj, opcoes, emFoco)` (novo, `features/postos/viewmodels`) | O CNPJ, os combustíveis com coleta (`opcoes`, na ordem fixa) e o combustível em foco | `{ aba: Combustivel \| null, escolher(c) }`. Abre no combustível em foco, se ele tem coleta, ou no primeiro das `opcoes`. Sem opções, `null`. Volta à aba inicial ao mudar de posto. |
| `useHistoricoPaginado` (existente) | Recebe a chave `${cnpj}:${combustivel}` da aba aberta | A paginação (6 coletas e mais 10 a cada clique, D2 da 001) recomeça ao trocar de aba. |

## Componentes

| Componente | Props | Regras |
|---|---|---|
| `<SeletorCombustivel>` (novo, `components/combustivel/`) | `{ valor, opcoes: { id, nome }[], onEscolher, rotulo }` | `RadioGroup` do Radix (`components/ui/radio-group.tsx`), com o rótulo visível ou `aria-label` "Combustível". As seis opções aparecem na ordem fixa e com os nomes do FR-022, como chips. As setas movem e escolhem, e o foco fica visível. O escolhido tem cor **e** ícone de marcação (Princípio VII). Tem alvos de toque de pelo menos 44 px no celular e quebra em várias linhas em vez de cortar o nome. Só renderiza. |
| `<AnuncioCombustivel texto>` (novo) | `{ texto: string \| null }` | Um `<p className="sr-only" aria-live="polite">`, com o anúncio da troca. |
| `<ListaPostos>` | Ganha `seletor?` (o slot do `<SeletorCombustivel>`, no cabeçalho do cartão do computador), `subtitulo` e o texto da lista vazia | O subtítulo deixa de ser fixo ("· gasolina comum") e passa a mostrar o combustível escolhido. A lista vazia usa o texto do VM, com "Ver a região inteira". |
| `<PilulaLista>` (computador, lista recolhida) | Ganha `combustivel: string` | Mostra o nome do combustível escolhido junto do título ("Etanol · 8 postos · Ver lista"), e ele continua sempre visível (FR-013). |
| `<PilulaCelular>` | Ganha `combustivel: string` e `onTrocarCombustivel` | Ganha um botão com o nome do combustível escolhido. O nome acessível é "Combustível: Etanol. Trocar". O botão abre a `<FolhaCombustivel>`. Em 320 px, a pílula pode quebrar em duas linhas, sem cortar o nome. Mobile first (16/12/2026): abaixo de 640 px são sempre duas linhas, com o combustível na primeira, com a largura toda, para a barra não mudar de altura conforme o nome; abaixo de 360 px, o botão mostra só a seta, e o "Trocar" fica no nome acessível. Ajuste de 19/12/2026 (T077): um espaço separa o nome do combustível e o "Trocar" no texto do botão, para o texto visível estar, palavra por palavra, dentro do nome acessível (WCAG 2.5.3). |
| `<FolhaCombustivel>` (novo, celular) | `{ aberta, onFechar, children }` | `Drawer` do `vaul` com o título "Escolher combustível" e o `<SeletorCombustivel>`. Escolher fecha a folha e devolve o foco ao botão da pílula. Esc e "Fechar" também fecham. Ajuste de 16/12/2026: só a escolha por toque ou clique fecha; as setas escolhem sem fechar, para quem usa teclado passar pelas opções. Ajustes de 19/12/2026: ao abrir, o foco vai para o combustível escolhido, dentro da folha (T077; a `vaul` desliga o foco automático do Radix); com `prefers-reduced-motion`, a folha e o fundo aparecem e somem sem animação (T074). |
| `<MarcadorPosto>` | Iguais às da 001 | O `preco` já vem com a unidade do GNV ("R$ 4,89/m³"), e o `nomeAcessivel` traz o combustível. |
| `<DetalhePosto>` | `vm` da 002 | O destaque (preço grande, idade, fonte e Gasosinha) mostra o combustível em foco, com o nome dele escrito ("Etanol"). Depois vêm a `<TabelaCombustiveis>`, a `<ComparacaoEtanol>` e o histórico com a escolha de combustível. Sem nenhum dos seis, mostra `semCombustivel`, sem destaque de preço. |
| `<TabelaCombustiveis>` (novo, `components/posto/`) | `{ linhas: CombustivelDetalheVM[], emFoco }` | Uma `<table>` semântica, com a legenda "Preços por combustível" e as colunas Combustível, Preço, Coleta (data e idade) e Variação. Cada linha mostra a fonte (a sigla "ANP", com o nome completo em `sr-only`), como a lista da 001. "Sem preço" é texto, e não um traço. A coleta antiga tem o ícone e o texto "coleta antiga". A linha do combustível em foco é destacada por forma (borda) e tem o texto "em foco" para leitores de tela. O preço e a variação do GNV aparecem com "/m³", e o texto `sr-only` diz "por metro cúbico", com o visível `aria-hidden` (R9). Mobile first (ajuste de 16/12/2026): visualmente, cada linha é um bloco de duas colunas (nome e preço; coleta e variação), com os cabeçalhos em `sr-only` e os papéis ARIA de tabela explícitos, para caber em 320 px sem rolagem lateral. |
| `<ComparacaoEtanol>` (novo, `components/posto/`) | `{ vm: { texto, aviso, idade, idadeAntiga } \| { semPar } }` | Só texto, com o título "Etanol compensa?": o percentual, a conclusão e a data, com o aviso da regra geral. Um ícone decorativo é `aria-hidden`, e a conclusão nunca depende de cor (FR-021). Com `idadeAntiga`, a `idade` aparece no selo de coleta antiga da tabela. Com `semPar`, mostra só a frase de que não há coleta dos dois na mesma data. |
| `<HistoricoPrecos>`, `<GraficoHistorico>`, `<GradeVariacoes>` | Iguais às da 001 | Ficam dentro de `Tabs` (`components/ui/tabs.tsx`, já instalado), com uma aba por combustível com coleta, na ordem fixa. Os rótulos de preço do GNV levam a unidade. A `descricao` do gráfico cita o combustível. Ajuste de 16/12/2026: no celular, as abas são uma faixa de chips que rola dentro dela, e no computador quebram linha. A cada aba aberta, a linha do gráfico se desenha (`GraficoHistorico` com `animar`), sem animação com `prefers-reduced-motion`. |
| `<Gasosinha>` | Iguais às da 001 | A reação e o texto se referem ao combustível em foco. O texto o cita no começo, sem artigo, para evitar a concordância de gênero: "Etanol subiu R$ 0,10 (+2,2%) desde 13/10/2026" e "GNV caiu R$ 0,05/m³ (−1,0%) desde …". |

## Textos fixos que mudam

| Onde | Hoje | Depois |
|---|---|---|
| `app/layout.tsx` (descrição) | "…com o preço da gasolina comum…" | "…com o preço dos combustíveis…" |
| `TelaMapa` (h1 `sr-only`) | "preço da gasolina comum nos postos…" | "preço dos combustíveis nos postos…" |
| `DetalhePosto` (sem preço) | "A ANP ainda não coletou o preço da gasolina comum neste posto." | Usa o nome do combustível em foco. |
| Metadados do posto | "Gasolina comum R$ 6,59, coletado em…" | Lista cada combustível com coleta (R6). |

## Formatação (Princípio VIII, `lib/formato`)

| Função | Exemplo |
|---|---|
| `formatarPreco(milesimos, unidade = 'litro')` | `4890, 'm3'` → `R$ 4,89/m³`; `6590` → `R$ 6,59` (como hoje) |
| `formatarPrecoAcessivel(milesimos, unidade)` | `4890, 'm3'` → `R$ 4,89 por metro cúbico`; `6590, 'litro'` → `R$ 6,59` |
| `formatarVariacao(variacao, { unidade = 'litro', acessivel = false } = {})` | Com `'m3'`: `+R$ 0,10/m³ (+2,1%) desde 13/10/2026`; com `acessivel: true`, `+R$ 0,10 por metro cúbico (+2,1%) desde 13/10/2026`. Sem opções, igual à 001 |
| `formatarPercentualSemSinal(p)` (existente) | `68.1` → `68,1%` (comparação etanol × gasolina) |

O `separarMoeda` continua separando o "R$" do número. O sufixo "/m³" fica junto do número, sem
quebra de linha.
