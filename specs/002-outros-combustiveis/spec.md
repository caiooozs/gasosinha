# Feature Specification: Gasosinha — Outros Combustíveis

**Feature Branch**: `002-outros-combustiveis` (é o diretório da feature; nenhuma branch git foi criada)

**Created**: 2026-11-15

**Status**: Draft

**Input**: User description: "Outros combustíveis no Gasosinha. Hoje o site mostra só a gasolina
comum, mas a pesquisa semanal oficial de preços por posto também traz gasolina aditivada, etanol,
diesel S10, diesel S500 e GNV, e o cadastro oficial informa quais combustíveis cada posto vende."
(a descrição completa, com as histórias P1 a P3, regras e casos de borda, itens fora do escopo,
critérios de sucesso e a ordem de implementação desejada, foi fornecida no comando
`/speckit-specify`)

Esta feature estende a feature 001 (`specs/001-gas-price-map`). Tudo o que a 001 define para a
gasolina comum (idade e data da coleta, fonte, "sem preço", coleta antiga, variação, agrupamento,
lista em três grupos, aviso de fonte, acessibilidade e formato brasileiro) passa a valer para cada
combustível desta feature, salvo quando esta spec disser outra coisa.

## Clarifications

### Session 2026-12-15

- Q: O que acontece, no mapa e na lista, com os postos que não vendem o combustível escolhido? → A:
  eles não aparecem. Os postos que vendem o combustível, mas não têm coleta dele, aparecem como
  "sem preço". Vale também para a gasolina comum, o que muda o comportamento da feature 001 para
  os postos que não a vendem.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ver todos os combustíveis no detalhe do posto (Priority: P1)

Ao abrir um posto, no mapa, na lista ou pelo link, o motorista vê todos os combustíveis que o
posto vende. Para cada um, vê o preço mais recente, a data e a idade da coleta, a fonte e a
variação em relação à coleta anterior daquele mesmo combustível. Também pode ver o histórico de
preços de cada combustível. Combustível que o posto vende, mas que nunca foi coletado, aparece
como "sem preço". Combustível que o posto não vende não aparece.

**Why this priority**: é o primeiro ganho para quem não usa gasolina comum, como o dono de carro a
etanol, a diesel ou a GNV. Também é a base das outras histórias, porque exige que os preços de
todos os combustíveis e a lista do que cada posto vende já estejam chegando ao site.

**Independent Test**: com os dados de todos os combustíveis carregados, abrir o detalhe de postos
que vendem vários combustíveis com coletas, que vendem combustíveis sem coleta e que vendem só um
combustível. Conferir, para cada combustível, preço, data, idade, fonte, variação e histórico, ou
"sem preço". Não depende do seletor no mapa nem da comparação etanol × gasolina.

**Acceptance Scenarios**:

1. **Given** um posto vende gasolina comum, etanol e diesel S10, e tem coletas de gasolina comum
   (R$ 6,59 em 20/10/2026) e de etanol (R$ 4,59 em 20/10/2026), **When** a pessoa abre o detalhe,
   **Then** ela vê:
   - a gasolina comum com "R$ 6,59", coletada em 20/10/2026, com a idade e a fonte;
   - o etanol com "R$ 4,59", coletado em 20/10/2026, com a idade e a fonte;
   - o diesel S10 como "sem preço".
2. **Given** o etanol de um posto foi coletado a R$ 4,49 em 13/10/2026 e a R$ 4,59 em 20/10/2026,
   **When** a pessoa abre o detalhe, **Then** a variação do etanol é "+R$ 0,10 (+2,2%) desde
   13/10/2026", calculada só entre coletas de etanol daquele posto.
3. **Given** um posto não vende GNV e nunca teve coleta de GNV, **When** a pessoa abre o detalhe,
   **Then** o GNV não aparece.
4. **Given** um posto tem coleta de GNV a R$ 4,99 por metro cúbico, **When** a pessoa abre o
   detalhe, **Then** o preço do GNV aparece com a unidade ("R$ 4,99/m³"), para não ser confundido
   com preço por litro.
5. **Given** a pessoa quer ver como o preço do diesel S10 de um posto mudou, **When** ela escolhe o
   diesel S10 no histórico do detalhe, **Then** ela vê as coletas de diesel S10 daquele posto, da
   mais recente para a mais antiga, cada uma com data e valor.
6. **Given** a coleta mais recente de etanol de um posto tem mais de 28 dias, **When** a pessoa
   abre o detalhe, **Then** o valor continua visível e a idade da coleta fica em destaque, como na
   feature 001.
7. **Given** a pessoa usa leitor de tela, **When** ela percorre os combustíveis do detalhe,
   **Then** cada preço é lido com o nome do combustível, o valor, a data completa da coleta e a
   fonte.

---

### User Story 2 - Escolher o combustível no mapa (Priority: P2)

O motorista escolhe o combustível que usa: gasolina comum, gasolina aditivada, etanol, diesel
S10, diesel S500 ou GNV. Os marcadores, a lista, a régua de preços, o "mais barato da área" e a
reação do Gasosinha passam a valer para o combustível escolhido, e o mapa e a lista mostram só os
postos que o vendem. O padrão é a gasolina comum, e a escolha fica lembrada no aparelho para a
próxima visita.

**Why this priority**: permite responder "onde está o etanol mais barato perto de mim?" sem abrir
posto por posto. Depende do P1 só para os dados, e pode ser testada sozinha trocando o combustível
no mapa.

**Independent Test**: no mapa, trocar entre os seis combustíveis e conferir que os marcadores, a
lista, a régua e o "mais barato" mudam para o combustível escolhido. Fechar e reabrir o site e
conferir que a escolha foi mantida.

**Acceptance Scenarios**:

1. **Given** a pessoa abre o site pela primeira vez, **When** o mapa carrega, **Then** o
   combustível escolhido é a gasolina comum e o site se comporta como na feature 001.
2. **Given** o mapa mostra a gasolina comum, **When** a pessoa escolhe o etanol, **Then** os
   marcadores passam a mostrar o preço e a idade da coleta de etanol, a lista passa a ser ordenada
   pelo preço do etanol e a régua e o "mais barato" passam a considerar só o etanol, sem recarregar
   a página.
3. **Given** a pessoa escolheu o etanol, **When** ela fecha o site e volta depois no mesmo
   aparelho, **Then** o etanol continua escolhido.
4. **Given** a pessoa escolheu o GNV e poucos postos da área vendem GNV, **When** ela olha o mapa,
   **Then** o mapa e a lista mostram só os postos que vendem GNV: os que têm coleta, com o preço e a
   idade da coleta, e os que não têm, como "sem preço". Os postos que não vendem GNV não aparecem,
   e nenhum preço é inventado.
5. **Given** a pessoa escolheu o diesel S10, **When** ela abre o detalhe de um posto, **Then** o
   combustível em foco no detalhe e na reação do Gasosinha é o diesel S10.
6. **Given** a pessoa usa só o teclado ou leitor de tela, **When** ela troca o combustível,
   **Then** a escolha é operável pelo teclado, o combustível escolhido é anunciado e o nome lido
   de cada marcador inclui o combustível.
7. **Given** um posto vende etanol e diesel S10, mas o cadastro não lista gasolina comum para ele e
   não há coleta de gasolina comum dele, **When** a gasolina comum está escolhida, **Then** o posto
   não aparece no mapa nem na lista; **When** a pessoa escolhe o etanol, **Then** ele aparece.

---

### User Story 3 - Etanol compensa? (Priority: P3)

No detalhe do posto, quando houver coleta de etanol e de gasolina comum daquele posto na mesma
data, o site mostra quanto o preço do etanol representa do preço da gasolina e diz se o etanol
compensa pela regra dos 70%, com a data das coletas comparadas.

**Why this priority**: é a dúvida mais comum de quem tem carro flex. Depende do P1, porque usa os
preços de dois combustíveis, e não muda nenhum dado mostrado.

**Independent Test**: abrir o detalhe de postos com coletas de etanol e gasolina comum na mesma
data (com relação abaixo, igual e acima de 70%) e de postos sem esse par. Conferir o texto, a data
e a ausência de comparação quando não há par.

**Acceptance Scenarios**:

1. **Given** um posto tem gasolina comum a R$ 6,59 e etanol a R$ 4,49, os dois coletados em
   20/10/2026, **When** a pessoa abre o detalhe, **Then** ela vê que o etanol custa 68,1% do preço
   da gasolina e que, pela regra dos 70%, o etanol compensa, com a data 20/10/2026.
2. **Given** um posto tem gasolina comum a R$ 6,59 e etanol a R$ 4,79, os dois coletados em
   20/10/2026, **When** a pessoa abre o detalhe, **Then** ela vê que o etanol custa 72,7% do preço
   da gasolina e que, pela regra dos 70%, a gasolina compensa.
3. **Given** um posto tem etanol coletado em 20/10/2026 e gasolina comum coletada em 13/10/2026,
   sem nenhuma data em que os dois foram coletados, **When** a pessoa abre o detalhe, **Then**
   nenhuma comparação aparece, e o site informa que não há coleta dos dois combustíveis na mesma
   data para comparar.
4. **Given** o par mais recente de coletas de etanol e gasolina comum do posto tem mais de 28
   dias, **When** a pessoa abre o detalhe, **Then** a comparação aparece com a data das coletas e
   com a idade em destaque.
5. **Given** a pessoa usa leitor de tela, **When** ela chega à comparação, **Then** ela recebe o
   percentual, a conclusão e a data em texto, sem depender de cor ou ícone.

---

### Edge Cases

- **Coleta de um combustível que o cadastro não lista para o posto**: a coleta é real, então o
  combustível aparece com o preço. O cadastro pode estar desatualizado; a coleta prevalece.
- **Combustível que saiu da lista do cadastro**: o histórico dele não é apagado. Se o posto ainda
  tiver coletas desse combustível, ele continua aparecendo com o preço e a idade da coleta.
- **Posto que não vende nenhum dos seis combustíveis desta feature** (ex.: só GLP): não aparece no
  mapa nem na lista, qualquer que seja o combustível escolhido. O link próprio do posto continua
  abrindo o detalhe, com nome, bandeira e endereço, e informa que o cadastro não lista nenhum dos
  seis combustíveis para ele.
- **Unidades diferentes**: GNV é vendido por metro cúbico, e os demais por litro. O preço do GNV
  sempre aparece com a unidade, e nenhuma comparação ou régua mistura combustíveis.
- **Combustível com pouca cobertura**: diesel S500 e GNV podem não ter nenhuma coleta numa área
  inteira. Isso é esperado; os postos que os vendem aparecem como "sem preço".
- **Área sem nenhum posto que venda o combustível escolhido**: a lista mostra um estado vazio que
  cita o combustível (ex.: "Nenhum posto desta área vende GNV").
- **Coletas conflitantes**: duas coletas do mesmo posto, do mesmo combustível e da mesma data com
  valores diferentes não são gravadas e são contabilizadas, como na feature 001.
- **Semana sem coleta de algum combustível**: é normal a pesquisa trazer gasolina comum de um
  posto e não trazer etanol. Nada é copiado de uma semana ou de um combustível para outro.
- **Etanol × gasolina sem par na mesma data**: não há comparação. O site não usa coletas de datas
  diferentes nem médias.
- **Relação exatamente igual a 70%**: conta como "etanol compensa".
- **Escolha lembrada indisponível** (ex.: navegação privada que não guarda nada): o site abre com
  a gasolina comum, sem erro.
- **Link do posto aberto por outra pessoa**: o detalhe abre com o combustível escolhido no
  aparelho de quem abre (ou com a gasolina comum, se não houver escolha), e mostra todos os
  combustíveis do posto do mesmo jeito.
- **Fonte fora do ar ou atrasada**: o aviso da feature 001 vale para todos os combustíveis, porque
  eles vêm da mesma pesquisa.
- **Menos movimento**: com essa preferência, o Gasosinha continua parado, qualquer que seja o
  combustível em foco.

## Requirements *(mandatory)*

### Functional Requirements

**Dados e atualização**

- **FR-001**: O sistema DEVE tratar seis combustíveis: gasolina comum, gasolina aditivada, etanol,
  diesel S10, diesel S500 e GNV. GLP e qualquer outro produto da fonte DEVEM ser ignorados, sem
  contar como registro inválido.
- **FR-002**: O sistema DEVE incorporar sozinho, a cada nova edição da pesquisa semanal, as
  coletas dos seis combustíveis, com a mesma rotina, a mesma fonte e as mesmas validações da
  gasolina comum (FR-021 a FR-025 da feature 001).
- **FR-003**: O sistema DEVE guardar, para cada posto, a lista dos combustíveis que o cadastro
  oficial diz que ele vende, e mantê-la atualizada a cada atualização do cadastro.
- **FR-004**: No lançamento, o histórico de cada combustível DEVE incluir as coletas dos 12 meses
  anteriores, quando existirem na fonte oficial, como foi feito com a gasolina comum. Nenhuma
  coleta já guardada DEVE ser apagada ou alterada.
- **FR-005**: Rodar a atualização mais de uma vez sobre os mesmos dados NÃO DEVE criar registros
  duplicados nem alterar registros existentes, para nenhum combustível. Há no máximo uma coleta por
  posto, combustível e data.
- **FR-006**: O sistema NÃO DEVE estimar preço, nem copiar preço de um combustível para outro ou de
  um posto para outro, nem preencher a falta de preço com médias.

**Detalhe do posto (P1)**

- **FR-007**: O detalhe do posto DEVE mostrar cada combustível que o posto vende, seja pela lista
  do cadastro, seja por ter ao menos uma coleta daquele combustível. Os combustíveis DEVEM aparecer
  sempre nesta ordem: gasolina comum, gasolina aditivada, etanol, diesel S10, diesel S500 e GNV.
- **FR-008**: Para cada combustível com coleta, o detalhe DEVE mostrar o preço mais recente, a data
  da coleta (dd/mm/aaaa), a idade da coleta, a fonte e a variação em relação à coleta anterior do
  mesmo combustível, com as mesmas regras da feature 001 (FR-015, FR-016 e FR-029). Combustível sem
  coleta DEVE aparecer como "sem preço".
- **FR-009**: O detalhe NÃO DEVE mostrar combustível que o posto não vende e do qual não há
  nenhuma coleta.
- **FR-010**: O preço do GNV DEVE ser exibido com a unidade por metro cúbico ("R$ 4,99/m³") em
  todos os lugares em que aparecer. Os demais combustíveis são por litro.
- **FR-011**: O detalhe DEVE permitir ver o histórico de cada combustível do posto, da coleta mais
  recente para a mais antiga, cada uma com data e valor.
- **FR-012**: O detalhe DEVE ter um combustível em foco, que é o escolhido no mapa (ou a gasolina
  comum, se não houver escolha). A reação do Gasosinha e o texto dela DEVEM se referir ao
  combustível em foco, com as regras da feature 001 (FR-018 a FR-020).

**Escolha do combustível no mapa (P2)**

- **FR-013**: A pessoa DEVE poder escolher um dos seis combustíveis, por uma ação visível na tela
  do mapa e operável pelo teclado. O combustível escolhido DEVE ficar sempre visível na tela.
- **FR-014**: Com um combustível escolhido, os marcadores, a lista, a régua de preços e o "mais
  barato da área" DEVEM usar só as coletas desse combustível, com as regras da feature 001 para
  idade, coleta antiga, "sem preço", agrupamento e ordenação em três grupos.
- **FR-015**: Postos que não vendem o combustível escolhido (ver "Vende o combustível" em
  Assumptions) NÃO DEVEM aparecer no mapa nem na lista enquanto esse combustível estiver
  escolhido. Postos que o vendem e não têm coleta dele DEVEM aparecer como "sem preço". A regra
  vale também para a gasolina comum: ao contrário da feature 001, um posto que não vende gasolina
  comum não aparece quando ela está escolhida, e volta a aparecer quando a pessoa escolhe um
  combustível que ele vende.
- **FR-016**: Trocar de combustível DEVE atualizar o mapa e a lista sem recarregar a página e sem
  mover o mapa.
- **FR-017**: O padrão DEVE ser a gasolina comum. A escolha DEVE ficar guardada só no aparelho da
  pessoa e ser retomada na próxima visita. Se não puder ser guardada, o site DEVE abrir com a
  gasolina comum, sem erro.
- **FR-018**: O nome de cada marcador lido por leitores de tela DEVE incluir o combustível, além do
  que a feature 001 já exige (ex.: "…, etanol R$ 4,59 há 3 d, coletado em 20/10/2026"). A troca de
  combustível DEVE ser anunciada a leitores de tela.

**Etanol compensa? (P3)**

- **FR-019**: Quando o posto tiver coletas de etanol e de gasolina comum na mesma data, o detalhe
  DEVE mostrar, para a data mais recente em que isso acontece:
  - o preço do etanol como percentual do preço da gasolina comum, com uma casa decimal;
  - a conclusão pela regra dos 70%: "etanol compensa" quando o percentual for até 70%, e "gasolina
    compensa" quando for maior;
  - a data das coletas comparadas, com a idade em destaque se tiver mais de 28 dias;
  - um texto curto de que a regra é uma referência geral e o rendimento varia com o carro.
- **FR-020**: Sem coleta de etanol e de gasolina comum do posto na mesma data, o detalhe NÃO DEVE
  mostrar comparação. Se o posto vender os dois combustíveis, o detalhe DEVE informar que não há
  coleta dos dois na mesma data para comparar.
- **FR-021**: A comparação DEVE estar disponível em texto para leitores de tela e NÃO DEVE
  depender só de cor ou ícone.

**Apresentação e acesso**

- **FR-022**: Os nomes dos combustíveis DEVEM ser os mesmos em toda a interface: "Gasolina comum",
  "Gasolina aditivada", "Etanol", "Diesel S10", "Diesel S500" e "GNV".
- **FR-023**: As regras de apresentação e acesso da feature 001 (FR-028 a FR-031) DEVEM valer para
  todas as telas e elementos novos desta feature, inclusive o seletor de combustível, a tabela de
  combustíveis do detalhe e a comparação etanol × gasolina.

### Key Entities *(include if feature involves data)*

- **Combustível**: um dos seis produtos tratados (gasolina comum, gasolina aditivada, etanol,
  diesel S10, diesel S500 e GNV).
  - **Atributos**: nome de exibição, ordem fixa de exibição e unidade de venda (litro ou metro
    cúbico, no caso do GNV).
- **Coleta de preço** (estende a da feature 001): agora pode ser de qualquer um dos seis
  combustíveis.
  - **Atributos**: CNPJ do posto, combustível, valor em R$, data da coleta, fonte e edição da
    pesquisa.
  - **Regra**: há no máximo uma coleta por posto, combustível e data.
- **Combustível vendido pelo posto**: um combustível que o cadastro oficial diz que o posto vende.
  - **Origem**: atualizado a cada atualização do cadastro.
  - **Relações**: um posto vende zero ou mais combustíveis.
- **Escolha de combustível**: o combustível em foco no mapa. Fica só no aparelho da pessoa e não
  identifica ninguém.
- **Comparação etanol × gasolina** (derivada, não armazenada): percentual do preço do etanol sobre
  o da gasolina comum, no mesmo posto e na mesma data, com a conclusão pela regra dos 70%.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% dos preços de qualquer combustível exibidos mostram a data e a fonte da coleta,
  nas mesmas formas da feature 001 (idade no marcador, com a data completa no nome lido; data
  completa e fonte na lista e no detalhe).
- **SC-002**: Para cada combustível, 100% dos postos que o vendem (pelo cadastro ou por ter coleta)
  aparecem no detalhe com o preço coletado ou como "sem preço", e nenhum posto mostra preço de um
  combustível que não foi coletado.
- **SC-003**: Trocar de combustível atualiza o mapa e a lista em menos de 1 s, sem recarregar a
  página, nas condições de rede e processador do SC-003 da feature 001.
- **SC-004**: O tempo até os postos da área visível estarem desenhados ao abrir o site não piora
  mais de 10% em relação à medição de referência da feature 001 (13/11/2026), nas mesmas
  condições.
- **SC-005**: Em teste com pessoas, pelo menos 9 de cada 10 acham o posto com o etanol mais barato
  (coleta de até 28 dias) perto delas em menos de 15 s, contados a partir da abertura do site.
- **SC-006**: 100% das comparações etanol × gasolina usam coletas do mesmo posto e da mesma data,
  e nenhuma comparação aparece sem esse par.
- **SC-007**: Uma nova edição da pesquisa traz ao site os preços dos seis combustíveis em até 48 h
  após a publicação, sem ação manual.
- **SC-008**: Rodar a atualização duas vezes seguidas sobre a mesma publicação resulta em 0
  registros novos e 0 registros alterados na segunda execução, para todos os combustíveis.
- **SC-009**: No lançamento, os 12 meses anteriores de coletas dos seis combustíveis disponíveis
  na fonte oficial estão no histórico.
- **SC-010**: A escolha do combustível, a tabela de combustíveis e a comparação etanol × gasolina
  podem ser usadas só com o teclado e com leitor de tela, e 100% dos textos novos atendem ao
  contraste WCAG AA.
- **SC-011**: Com qualquer combustível escolhido, o mapa e a lista mostram 100% dos postos da área
  visível que o vendem (com o preço coletado ou como "sem preço") e nenhum posto que não o venda.

## Assumptions

- **Fonte**: os seis combustíveis vêm da mesma pesquisa semanal por posto e da mesma série
  histórica oficial já usadas pela feature 001. A pesquisa nomeia os produtos como "GASOLINA
  COMUM", "GASOLINA ADITIVADA", "ETANOL", "DIESEL S10", "DIESEL S500" e "GNV". O cadastro e a série
  histórica usam outros nomes (ex.: "GASOLINA C COMUM"); o plano confirma o mapeamento.
- **Etanol**: é o etanol hidratado vendido na bomba, o mesmo que a pesquisa chama de "ETANOL".
- **Unidades**: os combustíveis líquidos são vendidos por litro e o GNV por metro cúbico, como a
  pesquisa informa. O plano confirma a unidade de cada produto na fonte.
- **Regra dos 70%**: o etanol rende cerca de 70% da gasolina, então ele compensa quando custa até
  70% do preço dela. É uma referência geral, e o site diz isso; não há cálculo por modelo de carro.
- **Par para a comparação**: usa-se a data mais recente em que o posto tem coleta dos dois
  combustíveis, mesmo que um deles tenha coleta mais nova em outra data. A data comparada sempre
  aparece.
- **"Vende o combustível"**: um posto vende um combustível se o cadastro o lista ou se há ao menos
  uma coleta dele naquele posto. A coleta real prevalece sobre um cadastro desatualizado. Como os
  postos que não vendem o combustível escolhido somem do mapa (FR-015), o plano confere quantos
  postos da RMR ficam sem gasolina comum, e quantos ficam sem nenhum dos seis combustíveis, por
  essa regra.
- **Escolha guardada no aparelho**: o combustível escolhido não vai para o endereço da página nem é
  guardado no servidor. Ele só define quais preços são pedidos e mostrados, e não é dado pessoal.
- **Detalhe por link**: o endereço de cada posto continua o mesmo da feature 001 e mostra todos os
  combustíveis; só o combustível em foco depende do aparelho de quem abre.
- **Referência de velocidade**: a medição de referência da feature 001 é a de 13/11/2026 em
  produção: os marcadores aparecem em média em 3,53 s, com a CPU calibrada pelo índice de
  desempenho da máquina de medição.
- **Histórico de lançamento**: a carga dos 12 meses dos outros combustíveis roda contra o banco de
  produção e, pela constituição (Princípio IX), só acontece com aprovação explícita.
- **Constituição**: o Princípio I (dado com origem e data) vale igualmente para todos os
  combustíveis. A decisão do FR-015 levou à emenda v1.3.0 (15/12/2026), que define o "sem preço"
  por combustível e tira da visão de um combustível o posto que não o vende.
- **Fora do escopo desta feature**:
  - GLP (botijão);
  - gasolina premium de marca, que a fonte oficial não separa da aditivada;
  - comentários, estrelas e preço informado por usuários;
  - login;
  - preços de notas fiscais (app Menor Preço da Sefaz-PE);
  - ordenar postos pela distância até a pessoa (vale o Princípio III, como na feature 001).
- **Ordem de implementação desejada**:
  1. a ingestão (importar os seis combustíveis da pesquisa semanal, recarregar o histórico e
     guardar quais combustíveis cada posto vende);
  2. a tabela de combustíveis no detalhe;
  3. o seletor de combustível no mapa;
  4. a comparação etanol × gasolina.
- **Dependências**: as mesmas da feature 001 (fontes oficiais públicas e mapa base gratuito).
