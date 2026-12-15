# Research: Gasosinha — Outros Combustíveis

**Data**: 2026-12-15 | **Plano**: [plan.md](./plan.md) | **Spec**: [spec.md](./spec.md)

As medições abaixo foram feitas em 15/12/2026, só com leitura das fontes públicas da ANP, sem
tocar no banco. Os scripts ficaram fora do repositório. Para ler os arquivos, eles usaram o mesmo
leitor de XLSX (`lerPlanilha`) e a mesma normalização de CNPJ e município da ingestão.

- **Arquivos analisados**:
  - as 4 últimas edições semanais do LPC (15/11 a 12/12/2026);
  - 3 edições antigas: 29/12/2024 a 04/01/2025, 21 a 27/12/2025 e 28/12/2025 a 03/01/2026;
  - o cadastro completo de PE na API Revendedores (1.639 registros).
- **Numeração**: R1 a R12 são desta feature. Quando o texto cita a pesquisa da feature 001, ele
  diz "R7 da 001".

## R1. Produtos e unidades no LPC

**Achado**: todos os arquivos, de dezembro de 2024 a dezembro de 2026, trazem os mesmos 7
produtos, com os mesmos nomes e unidades.

| Produto no LPC | Unidade | Postos da RMR por semana (4 últimas) | Faixa de preço na RMR |
|---|---|---|---|
| `GASOLINA COMUM` | `R$ / litro` | 81 a 82 | R$ 6,58 a 6,99 |
| `GASOLINA ADITIVADA` | `R$ / litro` | 64 a 65 | R$ 6,59 a 7,13 |
| `ETANOL` | `R$ / litro` | 75 a 76 | R$ 4,18 a 4,89 |
| `DIESEL S10` | `R$ / litro` | 58 a 64 | R$ 6,49 a 7,59 |
| `DIESEL S500` | `R$ / litro` | 0 a 1 | — |
| `GNV` | `R$ / m³` | 26 a 29 | R$ 4,79 a 4,89 |
| `GLP` | `R$ / 13 kg` | 60 a 64 | R$ 87 a 125 |

- Cada posto tem no máximo uma linha por produto em cada arquivo.
- Nas edições antigas, os números são parecidos (de 68 a 74 coletas de gasolina comum e de 21 a
  23 de GNV), e o diesel S500 não aparece na RMR.

**Decisão**:

- **Combustíveis aceitos**: a ingestão passa a aceitar os seis combustíveis da spec, com o nome
  exato do LPC e a unidade exigida para cada um:
  - `GNV` exige `R$ / m³`;
  - os outros exigem `R$ / litro`.
- **Unidade diferente**: a linha é rejeitada como `unidade_inesperada`, a mesma regra da 001.
- **GLP e outros produtos**: são ignorados, sem contar como rejeição (FR-001). Mesmo assim, as
  linhas da RMR ignoradas são contadas por nome do produto (`ignoradas_na_regiao`). Assim, se a
  ANP trocar um nome (por exemplo, `ETANOL` por `ETANOL HIDRATADO`), a contagem mostra o nome
  novo, em vez de o combustível sumir sem aviso.
- **Faixa de preço**: a regra `0 < preço < 50` da 001 continua valendo para todos os seis. O GNV,
  por volta de R$ 4,80/m³, fica dentro dela.

**Alternativas rejeitadas**:
- Aceitar o produto por semelhança (regex): um nome novo da fonte entraria sem revisão
  (Princípio I).
- Guardar também o GLP: está fora do escopo da spec, e a unidade (R$ / 13 kg) não se compara com
  as outras.

## R2. Produtos no cadastro e o mapeamento para os seis combustíveis

**Achado**: os 404 postos da RMR no cadastro trazem `produtos[]`, e nenhum vem com a lista vazia.
Cada item tem `produto`, `tancagem`, `unidMedidaTancagem` e `qtdeBicos`. Os nomes na RMR são
estes:

| Nome no cadastro | Postos | Combustível |
|---|---|---|
| `GASOLINA C COMUM` | 396 | `gasolina_comum` |
| `ETANOL HIDRATADO COMUM` | 374 | `etanol` |
| `GASOLINA C COMUM ADITIVADA` | 307 | `gasolina_aditivada` |
| `ÓLEO DIESEL B S10 - COMUM` | 282 | `diesel_s10` |
| `GÁS NATURAL VEICULAR` | 149 (41 com 0 bicos) | `gnv` (só com bicos) |
| `ÓLEO DIESEL B S10 - ADITIVADO` | 104 | `diesel_s10` |
| `ETANOL HIDRATADO ADITIVADO` | 38 | `etanol` |
| `GASOLINA C PREMIUM` | 11 | nenhum (premium fica fora, pela spec) |
| `GASOLINA C PREMIUM ADITIVADA` | 9 | nenhum |
| `ÓLEO DIESEL B S500 - COMUM` | 2 | `diesel_s500` |
| `GASOLINA DE AVIAÇÃO`, `QUEROSENE DE AVIAÇÃO (JET A-1)`, `DMA - MGO` | 1 cada | nenhum |

**GNV com 0 bicos**:
- O único produto que aparece com `qtdeBicos = 0` é o GNV, em 41 postos.
- Em 4 semanas de LPC, **nenhum** desses 41 postos teve coleta de GNV. Dos 30 postos com coleta
  de GNV, 29 têm bicos de GNV no cadastro, e 1 não lista GNV.
- Conclusão: o GNV com 0 bicos é uma instalação registrada, mas sem bomba.

**Decisão**:

- **Comparação dos nomes**: o mapeamento é uma tabela fixa de nomes. Os nomes são comparados
  depois da mesma normalização usada nos municípios: sem acento, em maiúsculas e com os espaços
  aparados.
  - As variantes "aditivado" do etanol e do diesel S10 contam como o mesmo combustível, porque o
    posto vende etanol ou diesel S10 e o LPC não separa essas variantes.
  - Também entra `ÓLEO DIESEL B S500 - ADITIVADO`, que hoje não aparece na RMR, mas é a mesma
    família.
- **Bicos**: um produto do cadastro só conta como "vendido" se tiver `qtdeBicos > 0`. Isso tira
  41 postos da visão do GNV e deixa 108 pelo cadastro.
- **Nomes que ficam de fora**: premium, aviação, MGO e qualquer nome desconhecido são ignorados.
  Não são erro.
- **Lista de produtos fora do formato**: vale quando `produtos` falta, não é array ou tem um item
  sem `produto` (texto) ou sem `qtdeBicos` (inteiro ≥ 0).
  - O posto continua válido, a lista dele fica vazia e o caso entra na contagem
    `produtos_invalidos`.
  - É o mesmo tratamento que a 001 dá à coordenada inválida (`localizacao_invalida`).
  - Rejeitar o registro inteiro tiraria o posto do retrato e o desativaria, o que seria pior para
    quem usa o mapa.
  - Hoje, nenhum registro da RMR cai nesse caso.

**Alternativas rejeitadas**:
- **Contar o GNV com 0 bicos**: deixaria 41 postos como "sem preço" na visão do GNV, sem nenhum
  indício de que vendam GNV. Isso polui o mapa, que é justamente o que a opção A do FR-015 quer
  evitar.
- **Tratar a premium como aditivada**: a spec deixa a premium de fora, e o cadastro a separa da
  aditivada.

## R3. Quem "vende" cada combustível, e o efeito da opção A do FR-015

**Regra** (da spec): um posto vende um combustível se o cadastro o lista (com bicos, R2) **ou**
se existe pelo menos uma coleta dele naquele posto.

**Medição do efeito**:

| Situação | Postos da RMR |
|---|---|
| Não vendem gasolina comum pelo cadastro e não têm coleta dela | **8** (somem da visão de gasolina comum, que é a mudança em relação à 001) |
| Não vendem nenhum dos seis | **0** (hoje, o caso do posto só de GLP não acontece no cadastro) |
| Têm coleta de um combustível que o cadastro não lista, em 4 semanas | 1 de GNV e 1 de diesel S500 (a coleta prevalece) |

Pelo cadastro e pelas coletas, a visão de cada combustível fica com cerca de:

| Combustível | Postos |
|---|---|
| Gasolina comum | 396 |
| Etanol | 400 |
| Diesel S10 | 374 |
| Gasolina aditivada | 307 |
| GNV | 109 |
| Diesel S500 | 3 |

- Os 8 postos sem gasolina comum vendem outros combustíveis: aditivada, etanol, diesel S10 ou
  GNV. Por exemplo, um deles vende só diesel S10, e outro vende aviação e diesel S10. Eles
  aparecem nas visões desses combustíveis.
- Dos 8, nenhum teve coleta de gasolina comum nas 4 semanas analisadas.
- Os 57 postos que só aparecem no GLP do LPC não estão no cadastro de postos de combustível.
  Essas revendas de botijão nunca entram no mapa.

**Decisão**:
- A regra fica numa função pura do domínio do front, `vendeCombustivel(posto, combustivel)`,
  testada antes (Princípio V).
- O RPC devolve os dados brutos, ou seja, a lista do cadastro e as coletas, e não decide nada.
- A função `postosDoCombustivel` aplica a regra e entrega os postos do combustível escolhido no
  mesmo formato `PostoNoMapa` da 001. Assim, agrupamento, ordenação em três grupos, régua,
  "mais barato" e rótulos ficam como estão.

## R4. Recarga do histórico dos outros combustíveis (FR-004 e SC-009)

**Situação**:
- As edições semanais já gravadas estão em `edicoes_lpc` como `concluida`, e as URLs delas estão
  em `links_lpc`.
- O `sync-precos` e o script de carga pulam essas URLs (`selecionarLinksPendentes`), então nada
  as reprocessa hoje.
- As URLs antigas continuam respondendo `200`. Os arquivos de 2025 e de 2026 estão na página do
  LPC (52 e 50 links).

**Decisão**:

- **Nova coluna**: `edicoes_lpc.combustiveis text[]` registra os combustíveis que a ingestão já
  cobriu em cada edição.
  - As linhas existentes ficam com `{gasolina_comum}`, pelo default da migration.
  - Toda edição concluída pelo código novo grava os seis.
- **`decidirEdicao`**: a função pura ganha o desfecho `completar`, para uma edição `concluida`
  que não cobre os seis. A janela de 12 meses **não** se aplica a esse desfecho, porque o objetivo
  é dar a cada combustível a mesma profundidade de histórico da gasolina comum.
- **Modo `--completar` do script**: o `scripts/backfill-precos.ts` ganha esse modo.
  1. Lê as edições `concluida` sem os seis.
  2. Baixa de novo a `url` registrada de cada uma.
  3. Passa o arquivo pelo mesmo `ingerirArquivoLpc`.
  4. Grava as coletas novas com `on conflict do nothing`, então as de gasolina comum, que já
     existem, contam como `ja_existentes`.
  5. Atualiza `combustiveis` e `contagens` da edição.

  O `--dry-run` continua só lendo. É uma carga contra produção, então só roda com aprovação
  (Princípio IX).
- **Contagens antigas**: as `contagens` da edição são substituídas pelas da recarga. Elas
  continuam descrevendo a edição inteira, porque `ja_existentes` inclui as coletas de gasolina
  comum já gravadas, e o registro de cada execução fica na saída do script.
- **Sincronização diária**: depois do deploy, o `sync-precos` grava os seis combustíveis em toda
  edição nova. Ele não reprocessa edições antigas sozinho. A recarga é uma ação única e aprovada.

**Volume**:
- cerca de 230 coletas novas por semana (etanol, aditivada, diesel S10, GNV e diesel S500);
- cerca de 12 mil linhas por ano, mais as cerca de 4,2 mil da gasolina comum;
- isso fica muito abaixo do limite de 500 MB do plano gratuito (R16 da 001).

O parser continua lendo o arquivo inteiro uma vez. Aceitar mais linhas da RMR (cerca de 310 em
vez de 81) não muda o custo de CPU medido no R6 da 001, que é dominado pela descompactação e
pelas cerca de 20 mil linhas nacionais.

**Alternativas rejeitadas**:
- **Reprocessar na sincronização diária**, 3 edições por execução: a recarga levaria cerca de 19
  dias e começaria sozinha logo depois do deploy, sem a aprovação explícita que a spec exige.
- **Ler a série histórica semestral** (plano B do R7 da 001): exigiria um schema novo, quando os
  arquivos semanais, já validados, estão disponíveis.
- **Apagar e regravar as edições**: violaria o FR-004 ("nenhuma coleta já guardada é apagada ou
  alterada").

## R5. Forma do RPC do mapa: todos os combustíveis numa resposta

**Opções**:
- **(a) Parâmetro de combustível no RPC**: o estudo de 13/11 sugeria passar o combustível como
  parâmetro.
- **(b) Uma resposta com todos os combustíveis** de cada posto, com a escolha aplicada no
  cliente.

**Decisão**: (b), com o novo RPC `postos_com_combustiveis_na_area`.

- **Troca instantânea**: trocar de combustível não faz requisição. É só reprocessar no cliente os
  postos que já estão em cache, o que atende ao SC-003 (menos de 1 s) com folga e não depende da
  rede.
- **Mesmo cache**: a chave do TanStack Query continua sendo só a área quantizada (R13 da 001), e o
  reaproveitamento do cache continua igual.
- **Custo**: a resposta cresce. Ela passa a trazer a lista do cadastro e, para cada combustível
  com coleta, as duas últimas coletas.
  - Estimativa no pior caso (a RMR inteira, cerca de 200 postos com alguma coleta em 12 meses):
    de cerca de 100 KB para cerca de 230 KB sem compressão.
  - Com compressão, cerca de 15 a 20 KB a mais, ou cerca de 15 ms a 9 Mbps.
  - O SC-004 (no máximo 10% acima de 3,53 s) confere isso na medição.

**Mudança de contrato sem derrubar o site no ar (expandir e depois contrair)**:
1. A expansão (migration A) cria o RPC novo e **mantém** o `postos_na_area`, e o site atual
   continua funcionando até o deploy do front novo.
   - A expansão vem em três arquivos: A1 (tabelas), A2 (detalhe) e A3 (este RPC). A divisão está
     no plan.md.
2. A migration B, depois do deploy do front, remove o `postos_na_area`. O `detalhe_posto` segue o
   mesmo padrão (R6).

O nome do RPC novo descreve o que ele devolve. A alternativa `postos_na_area_v2` deixaria um "v2"
para sempre.

**Alternativa rejeitada**: (a), com uma consulta por combustível e área. Cada troca custaria uma
ida ao servidor (cerca de 170 ms de latência no perfil 4G, mais a consulta). No celular lento,
isso fica perto do limite de 1 s, e o cache se dividiria por combustível.

## R6. Detalhe do posto: `combustiveis` e `historicos`

**Decisão**: o JSON do `detalhe_posto` ganha duas chaves:
- `combustiveis`: a lista do cadastro (R2);
- `historicos`: um objeto em que cada combustível com coleta é uma chave que aponta para o
  histórico completo dele, da coleta mais recente para a mais antiga.

**O campo antigo**:
- `coletas`, só da gasolina comum, fica **igual** até a migration B.
- Não dá para reaproveitar `coletas` com um campo `produto`: o front atual descartaria o campo
  desconhecido e mostraria as coletas de etanol como se fossem de gasolina (Princípio I).
- Como o retorno é `json`, o `create or replace` mantém a assinatura, e o front atual continua
  funcionando.

**No front**:
- A regra de "vende" (R3), a ordem fixa (FR-007), o "sem preço" (FR-008) e o combustível em foco
  (FR-012) são aplicados em `montarDetalheVM`, que é pura.
- **Combustível escolhido que o posto não vende**: a spec não cobre o caso de alguém abrir pelo
  link um posto que não vende o combustível escolhido.
  - O foco vai para o primeiro combustível que o posto vende, na ordem fixa.
  - O destaque do detalhe sempre diz qual é o combustível em foco.
  - Se o posto não vende nenhum dos seis, o detalhe mostra o texto do caso de borda ("o cadastro
    da ANP não lista nenhum dos seis combustíveis para este posto"), sem preço em destaque.
- **Metadados da página**: os metadados para buscadores (`generateMetadata`) passam a listar cada
  combustível com coleta, com preço, data e fonte (Princípio I). Exemplo: "Gasolina comum R$ 6,59
  (20/10/2026) · Etanol R$ 4,59 (20/10/2026) · ANP". Sem nenhuma coleta, fica "Sem preço
  coletado".

## R7. A escolha do combustível fica no aparelho

**Decisão**:
- **Onde fica**: a escolha fica no `localStorage`, com a chave `gasosinha-combustivel`, no mesmo
  padrão do tema (`gasosinha-tema`). Ela é lida pelo hook `useCombustivel` com
  `useSyncExternalStore`.
- **Servidor**: no pré-render e na hidratação, vale a gasolina comum. Depois da hidratação, vale a
  escolha guardada.
  - Não há erro de hidratação, porque o `useSyncExternalStore` usa o valor do servidor na
    hidratação.
  - O mapa só desenha os marcadores depois de carregar no cliente, então não pisca na gasolina
    comum.
  - A lista, que só aparece depois que a área visível existe, também não pisca.
- **Validação**: a função pura `resolverCombustivel(guardado)` devolve o combustível guardado se
  ele for um dos seis. Senão, devolve a gasolina comum.
  - Com o armazenamento bloqueado, como na navegação privada de alguns navegadores, o `try/catch`
    devolve a gasolina comum (FR-017).
- **O que não acontece**:
  - a escolha não vai para a URL nem para o servidor (Assumptions da spec);
  - ela não muda a consulta, porque o RPC devolve todos os combustíveis (R5);
  - ela não é dado pessoal nem posição (o Princípio III não se aplica).

**Alternativa rejeitada**: parâmetro na URL (`?combustivel=etanol`). Mudaria o link do posto, que
a spec manda manter igual, e dividiria o cache das páginas.

## R8. O seletor de combustível: acessível e sempre visível (FR-013, FR-018 e SC-010)

**Decisão**:

- **Componente**: `<SeletorCombustivel>` usa o `RadioGroup` do Radix, que vem no pacote
  `radix-ui`, já instalado. O wrapper fica em `components/ui/radio-group.tsx`, no padrão do
  shadcn, sem pacote novo.
  - As seis opções aparecem na ordem fixa e com os nomes do FR-022.
  - As setas movem e escolhem, como num grupo de rádios.
  - A troca vale na hora.
  - Visualmente são "chips", e o escolhido tem cor e um ícone de marcação, para não depender só
    da cor (Princípio VII).
- **Computador**:
  - O grupo fica no cabeçalho do cartão da lista, logo abaixo do logotipo, e quebra em duas
    linhas, se preciso.
  - O subtítulo "Área visível do mapa · gasolina comum" passa a mostrar o combustível escolhido.
  - Com a lista recolhida (D6 da 001), a `<PilulaLista>` mostra o nome do combustível escolhido,
    e ele continua sempre visível.
- **Celular**:
  - A `<PilulaCelular>` ganha um botão com o nome do combustível escolhido. O nome acessível é
    "Combustível: Etanol. Trocar".
  - O botão abre uma folha curta (`Drawer` do `vaul`, já usado na 001) com o mesmo
    `<SeletorCombustivel>`.
  - Escolher fecha a folha e devolve o foco ao botão.
  - A pílula continua sendo a única coisa fixa sobre o mapa (D9 da 001).
  - Em 320 px, a pílula pode quebrar em duas linhas, mas o nome do combustível aparece sempre
    inteiro (FR-022).
- **Anúncio**:
  - Uma região `aria-live="polite"` anuncia a troca: "Mostrando os preços de etanol".
  - O nome acessível de cada marcador passa a incluir o combustível, como em "…, etanol R$ 4,59
    há 3 d, coletado em 20/10/2026" (FR-018).
- **Lista vazia**: com postos na área, mas nenhum que venda o combustível, a lista mostra
  "Nenhum posto desta área vende GNV", com "Ver a região inteira". Sem nenhum posto na área,
  continua "Nenhum posto nesta área".

**Alternativas rejeitadas**:
- **Select (listbox)**: é mais compacto, mas esconde as opções atrás de um toque. A spec quer que
  a pessoa veja e escolha o combustível que usa, e o SC-005 mede o tempo até achar o etanol mais
  barato.
- **Fileira de chips fixa no topo do mapa do celular**: quebraria a decisão D9 da 001, de deixar
  o mapa livre com só a pílula fixa. A posição final no celular pode ser ajustada na fase
  "Detalhes", se você preferir.

## R9. A unidade do GNV (FR-010)

**Decisão**:
- **Formatação**: o `lib/formato` ganha `formatarPreco(milesimos, unidade)`, em que `unidade` é
  `'litro'` (o padrão, sem sufixo, como hoje) ou `'m3'` (com o sufixo "/m³": "R$ 4,89/m³").
- **Nomes acessíveis**: usam "R$ 4,89 por metro cúbico". Os leitores de tela leem "m³" de jeitos
  diferentes. Isso vale para os nomes acessíveis e para todo texto só para leitores de tela
  (`sr-only`), como o preço do GNV na tabela do detalhe. Ali, o texto visível "R$ 4,89/m³" fica
  `aria-hidden`.
- **Onde a unidade aparece**: em todo preço absoluto do GNV, ou seja, no marcador, na lista, no
  detalhe, no histórico, no gráfico e nas pontas da régua.
- **Diferenças com "R$"**: levam o sufixo, como um preço. É o caso da variação completa
  ("+R$ 0,10/m³ (+2,1%) desde 13/10/2026", na tabela do detalhe e no texto completo da lista) e
  do texto do Gasosinha ("GNV subiu R$ 0,10/m³ (+2,1%) desde …"). A versão acessível diz "por
  metro cúbico" (`formatarVariacao(variacao, { unidade, acessivel })`). Decidido em 15/12/2026,
  na análise de consistência.
- **Diferenças curtas**: diferenças sem "R$", como "+0,10" e "+0,40", não levam o sufixo, porque
  sempre aparecem ao lado de um preço de GNV que já tem a unidade. As versões acessíveis dessas
  diferenças levam "por metro cúbico".
- **Comparações**: nada compara combustíveis entre si. A régua, o "mais barato" e a variação usam
  um combustível só.

## R10. "Etanol compensa?" (FR-019 a FR-021)

**Decisão**: a função pura `compararEtanolGasolina(coletasEtanol, coletasGasolina)` faz o
seguinte.

1. **Par**: pega a data mais recente em que o posto tem coleta dos dois combustíveis. Sem essa
   data, devolve `null`.
2. **Percentual**: calcula o preço do etanol sobre o da gasolina com inteiros, com o mesmo
   arredondamento do `percentualComUmaCasa` da 001.
   - Os décimos são `round(etanol × 1000 / gasolina)`, com meio para cima.
   - Exemplos: 4,49 / 6,59 → 68,1%, e 4,79 / 6,59 → 72,7%.
3. **Conclusão**: compara o **percentual arredondado**, com "etanol compensa" se for até 70,0%.
   - Assim, o texto nunca contradiz o número mostrado. Por exemplo, 70,04% aparece como "70,0%"
     e conta como "compensa".
   - Fica coerente com o caso de borda "exatamente 70% → etanol compensa".
4. **Retorno**: `{ data, percentual, compensa: 'etanol' | 'gasolina' }`. A idade da data é
   calculada com o `calcularIdade` da 001, com destaque acima de 28 dias.

**No detalhe** (texto pronto no VM):
- "O etanol custa 68,1% do preço da gasolina comum. Pela regra dos 70%, o etanol compensa.
  Coletas de 20/10/2026."
- Logo depois: "A regra dos 70% é uma referência geral: o rendimento varia com o carro."
- Se o posto vende os dois e não há par: "Não há coleta de etanol e de gasolina comum na mesma
  data para comparar."
- Se o posto não vende os dois, nada aparece.

**Alternativa rejeitada**: comparar a razão exata, sem arredondar. Isso pode mostrar "70,0%" e
dizer "a gasolina compensa".

## R11. A constituição e a opção A do FR-015

**Achado**: o Princípio I diz que um "posto sem coleta DEVE aparecer como 'sem preço'". O
preâmbulo da constituição fala em "preço da gasolina de cada posto".

**Leitura adotada**:
- A regra trata de **como** a falta de preço é mostrada: nunca com zero nem com valor inventado.
- Com a opção A, todo posto que vende o combustível escolhido e não tem coleta dele continua
  aparecendo como "sem preço". O que muda é que um posto que **não vende** o combustível não
  aparece na visão dele, e não há preço para faltar.
- O detalhe de qualquer posto continua acessível pelo link, com todos os combustíveis que ele
  vende.

**Resultado**: a emenda v1.3.0 (MINOR, 15/12/2026), feita antes do `/speckit-tasks`, deixou o
texto da constituição alinhado à decisão.
- O "sem preço" passou a valer por combustível.
- "Vender" ficou definido (cadastro oficial ou coleta real).
- Quem não vende o combustível exibido não aparece na visão dele.
- O preâmbulo passou a falar em "preço dos combustíveis".
- Ficou explícito que não se copia preço de um combustível para outro e que a variação é só do
  mesmo combustível.

## R12. Desempenho (SC-003 e SC-004)

**Decisão**:

- **SC-003 (troca de combustível)**:
  - O `useCombustivel` grava a marca `gasosinha:combustivel-trocado` no clique.
  - O mapa grava `gasosinha:marcadores-do-combustivel` quando os marcadores do novo combustível
    estão na tela.
  - Os dois aparecem em "User Timing" no perfil de desempenho do Chrome, que é o mesmo da
    medição da 001. A diferença tem de ficar abaixo de 1 s.
  - Não há rede na troca (R5).
- **SC-004 (abertura do site)**:
  - É a mesma medição da T102 da 001, com a marca `gasosinha:marcadores-na-tela`, o Lighthouse
    pela linha de comando e a CPU calibrada pelo BenchmarkIndex.
  - O limite é 3,88 s, ou seja, a referência de 3,53 s mais 10%.
  - Se passar do limite, a primeira opção é enxugar o JSON do RPC, por exemplo trocando objetos
    por arrays, sem mudar a regra de negócio.
