# Implementation Plan: Gasosinha — Outros Combustíveis

**Branch**: `002-outros-combustiveis` (é o diretório da feature; nenhuma branch git foi criada) |
**Date**: 2026-12-15 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/002-outros-combustiveis/spec.md`

## Summary

O Gasosinha passa a mostrar seis combustíveis: gasolina comum, gasolina aditivada, etanol, diesel
S10, diesel S500 e GNV.
- **Detalhe**: tem uma tabela com todos os combustíveis do posto e o histórico de cada um.
- **Mapa**: ganha um seletor de combustível, lembrado no aparelho. Os postos que não vendem o
  combustível escolhido saem do mapa e da lista (opção A do FR-015).
- **Etanol compensa?**: o detalhe mostra a comparação etanol × gasolina pela regra dos 70%, só com
  coletas do mesmo posto e da mesma data.

**Abordagem técnica**:

- **Ingestão** (`supabase/functions/_shared`):
  - **Preços**: o parser do LPC aceita os seis combustíveis, com a unidade certa para cada um, e
    ignora o GLP contando-o por nome.
  - **Cadastro**: o `sync-postos` grava em `postos.combustiveis` o que cada posto vende, pela
    lista `produtos[]` do cadastro, contando só os produtos com bicos.
  - **Histórico**: a recarga dos 12 meses reprocessa as edições semanais já registradas pelo modo
    novo `--completar` do `backfill-precos.ts`. Nada é apagado nem alterado.
- **Banco**:
  - libera os seis produtos em `precos`;
  - cria as colunas `postos.combustiveis` e `edicoes_lpc.combustiveis`;
  - cria o RPC `postos_com_combustiveis_na_area`, que traz a lista do cadastro e as duas últimas
    coletas de cada combustível;
  - amplia o `detalhe_posto` com `combustiveis` e `historicos`.

  A mudança é feita em duas etapas (expandir e depois contrair), para o site no ar não quebrar.
  A expansão (migration A) vem em três arquivos, cada um aplicado quando a fase precisa dele:
  - A1: tabelas e colunas;
  - A2: `detalhe_posto`, com a US1;
  - A3: o RPC do mapa, com a US2.

  A contração é a migration B.
- **Publicação**: a US1 e a US2 vão ao ar juntas. Sozinha, a US1 deixaria no mapa da gasolina
  comum os postos que não a vendem, contra o Princípio I. É a decisão de 15/12/2026, na análise
  de consistência.
- **Front**:
  - A escolha do combustível é aplicada **no cliente**. A função pura `postosDoCombustivel`
    transforma a resposta do RPC em `PostoNoMapa[]` do combustível escolhido, sem os postos que
    não o vendem.
  - O agrupamento, a ordenação, a régua, o "mais barato" e os rótulos da 001 ficam iguais. Trocar
    de combustível não faz requisição.
  - A escolha fica no `localStorage`, lida com `useSyncExternalStore`, como o tema.

**Achados da pesquisa que mudam o desenho** ([research.md](./research.md)):
- **LPC** (R1): os sete produtos vêm com nome e unidade estáveis desde dezembro de 2024. O GNV é
  por m³, e o diesel S500 quase não aparece na RMR (0 ou 1 posto por semana).
- **Cadastro** (R2): os 404 postos da RMR trazem `produtos[]`. 41 listam GNV com 0 bicos, e nenhum
  deles teve coleta de GNV. Por isso, só conta como "vende" o produto com bicos.
- **Efeito da opção A** (R3): somem da visão de gasolina comum 8 postos, que vendem outros
  combustíveis. Hoje, nenhum posto deixa de vender todos os seis.
- **Recarga** (R4): as edições antigas estão marcadas como processadas e não seriam relidas. A
  coluna `edicoes_lpc.combustiveis` e o desfecho `completar` resolvem isso sem mexer nas coletas
  existentes.

### Ajustes à entrada técnica (com motivo)

| Entrada (estudo de 13/11 e spec) | Ajuste | Por quê |
|---|---|---|
| Combustível como parâmetro dos RPCs | Um RPC que devolve todos os combustíveis, com o filtro no cliente | Troca instantânea, sem rede (SC-003), e um só cache por área (R13 da 001). O custo é de cerca de 15 a 20 KB a mais com compressão, que o SC-004 confere (R5). |
| Recarregar o passado pela série semestral | Reprocessar os arquivos semanais já registrados (`--completar`) | Usa o mesmo parser e as mesmas validações. A série fica como plano B (R4). |
| "Usar o `produtos[]` do cadastro" | Contar só os produtos com `qtdeBicos > 0` | O GNV com 0 bicos nunca teve coleta, e contá-lo poluiria a visão do GNV (R2). |
| Seletor "lembrado no navegador" | `localStorage` com `useSyncExternalStore`, sem URL | Mantém o link do posto como na 001 e evita erro de hidratação (R7). |
| Etanol × gasolina pela regra dos 70% | A conclusão usa o percentual **arredondado** | O texto nunca contradiz o número mostrado (R10). |

## Technical Context

**Language/Version**: os mesmos da 001: TypeScript 5 `strict`, Node 24 e Deno nas Edge
Functions.

**Primary Dependencies**: as mesmas da 001. **Não há dependência nova**:
- o `RadioGroup` vem do pacote `radix-ui`, já instalado, com um wrapper no padrão do shadcn em
  `components/ui/radio-group.tsx`;
- `Tabs` e `Drawer` já existem no projeto.

**Storage**: Supabase Postgres, com estas mudanças:
- duas colunas novas, `postos.combustiveis` e `edicoes_lpc.combustiveis`;
- o `check` de `precos.produto` ampliado;
- um RPC novo e um ampliado.

O modelo está no [data-model.md](./data-model.md).

**Testing**: Vitest (domínio da ingestão e do front, com as fixtures reais da 001 e um recorte
real novo com os seis combustíveis),
Testing Library nos componentes novos e validação manual pelo [quickstart.md](./quickstart.md).

**Target Platform**: igual à 001, com a Vercel (Hobby) e o Supabase (plano gratuito, sa-east-1).

**Project Type**: igual à 001: aplicação web Next.js com o backend Supabase no mesmo repositório.

**Performance Goals**:
- trocar de combustível atualiza o mapa e a lista em menos de 1 s, sem requisição (SC-003);
- a abertura do site fica em no máximo 3,88 s até os marcadores, ou seja, 3,53 s mais 10%
  (SC-004);
- uma edição nova traz os seis combustíveis em até 48 h (SC-007).

**Constraints**:
- custo zero (Princípio VI);
- Edge Functions com no máximo 2 s de CPU;
- a recarga e as migrations em produção só com aprovação (Princípio IX);
- o site publicado não pode quebrar entre a migration e o deploy do front.

**Scale/Scope**:
- 404 postos;
- cerca de 310 coletas por semana na RMR, das quais cerca de 230 são novas nesta feature;
- cerca de 12 mil linhas novas por ano em `precos`;
- cerca de 57 edições a completar na recarga.

### Dependências novas (Princípio VI)

Nenhuma. Também não há serviço externo novo: as duas fontes (LPC e API Revendedores) são as
mesmas da 001.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

A coluna "Antes da pesquisa" foi avaliada na v1.2.0, de 2026-11-09. A coluna "Depois do design"
foi reavaliada na **v1.3.0**, de 2026-12-15: a emenda recomendada no R11, feita antes do
`/speckit-tasks`, define o "sem preço" por combustível e tira da visão de um combustível o posto
que não o vende.

| Princípio | Antes da pesquisa | Depois do design | Evidência |
|---|---|---|---|
| I. Dado com origem e data | ✅ | ✅ (v1.3.0) | Cada preço de qualquer combustível vem com data e fonte nas mesmas formas da 001. Nada é copiado entre combustíveis ou postos (FR-006), e a variação e a comparação usam só coletas do mesmo posto, do mesmo combustível ou da mesma data (R10). Unidades e produtos são validados por combustível, e o GLP é ignorado e contado. Pela v1.3.0, quem vende o combustível exibido e não tem coleta dele aparece como "sem preço", e quem não o vende não aparece na visão dele (FR-015, opção A). "Vender" segue a mesma definição da constituição: cadastro oficial ou coleta real (R3). A US1 não vai ao ar sem a US2, para o mapa publicado nunca mostrar na visão da gasolina comum um posto que não a vende. |
| II. Segredo fica no servidor | ✅ | ✅ | Não há segredo novo. Os RPCs são `security invoker`. As colunas novas herdam a RLS de só leitura (`postos`) ou ficam inacessíveis (`edicoes_lpc`). O front usa só a chave pública. |
| III. Localização é da pessoa | ✅ | ✅ | A consulta continua só pela área quantizada. A escolha do combustível fica no `localStorage`, não é posição e não sai do aparelho. |
| IV. TypeScript estrito e MVVM | ✅ | ✅ | As regras novas são puras: `vendeCombustivel`, `postosDoCombustivel`, `compararEtanolGasolina`, `resolverCombustivel`, o mapeamento de nomes e `decidirEdicao`. O estado da escolha fica no viewmodel `useCombustivel`. As views só renderizam (contrato de UI). |
| V. Teste antes da regra | ✅ | ✅ | As funções novas e alteradas estão no quickstart, seção 1, com o caso válido e o inválido ou ausente. Um recorte real novo da ANP traz linhas da RMR de cada combustível, e o recorte da 001 fica igual. |
| VI. Simples e de custo zero | ✅ | ✅ | Não há dependência nem serviço novo. O volume cabe no plano gratuito (R4). A alternativa mais simples veio primeiro: o filtro no cliente, em vez de um cache por combustível. |
| VII. Acessível e mobile-first | ✅ | ✅ | O seletor é um `radiogroup` operável por teclado. A troca é anunciada, e o marcador diz o combustível e a unidade. A tabela é semântica, e a comparação é só texto. A lista continua sendo alternativa completa ao mapa, com o mesmo filtro. O layout começa em 320 px. |
| VIII. Formato brasileiro | ✅ | ✅ | A unidade do GNV e o percentual da comparação ficam no `lib/formato`. As datas continuam dd/mm/aaaa, no fuso de São Paulo. |
| IX. Vibecoding com revisão | ✅ | ✅ | As áreas sensíveis são as migrations A1, A2, A3 e B, o `_shared/` (parser, schemas, lote e cadastro), `sync-postos`, `sync-precos`, `scripts/backfill-precos.ts` e o gerador de fixtures. Toda tarefa nelas é 🔒. Toda execução remota é 🙋: `db push` (×4: A1, A2, A3 e B), o deploy das duas functions, a execução do `sync-postos`, a recarga `--completar` e o deploy na Vercel. A ordem está no quickstart. |

**Resultado do gate**: **PASSA**, sem exceções (constituição v1.3.0).

## Project Structure

### Documentation (this feature)

```text
specs/002-outros-combustiveis/
├── plan.md              # este arquivo
├── research.md          # Fase 0
├── data-model.md        # Fase 1
├── quickstart.md        # Fase 1
├── contracts/           # Fase 1 (as mudanças sobre os contratos da 001)
│   ├── supabase-rpc.md
│   ├── edge-functions.md
│   ├── fontes-externas.md
│   └── ui.md
├── checklists/
│   └── requirements.md
└── tasks.md             # Fase 2 (/speckit-tasks)
```

### Source Code (repository root)

Só aparece o que é novo (✚) ou muda (✎). O resto segue a estrutura da 001.

```text
supabase/                                   # ÁREA SENSÍVEL (Princípio IX)
├── migrations/
│   ├── ✚ <ts>_combustiveis.sql             # A1: check de precos.produto, postos.combustiveis,
│   │                                       #     edicoes_lpc.combustiveis
│   ├── ✚ <ts>_rpc_detalhe_combustiveis.sql # A2 (US1): detalhe_posto com combustiveis e
│   │                                       #     historicos (mantém coletas)
│   ├── ✚ <ts>_rpc_postos_com_combustiveis.sql  # A3 (US2): postos_com_combustiveis_na_area
│   └── ✚ <ts>_limpeza_rpc_001.sql          # B: drop postos_na_area; detalhe_posto sem coletas
└── functions/_shared/
    ├── ✚ combustiveis.ts (+ .test.ts)      # ids, nomes do LPC e do cadastro, unidade exigida
    ├── ✎ schemas.ts                        # LinhaLpc por combustível; RevendedorAnp.produtos
    ├── ✎ lpc.ts (+ .test.ts)               # seis combustíveis, conflito por combustível, contagens
    ├── ✎ lote-precos.ts (+ .test.ts)       # chave com combustível; decidirEdicao → completar
    ├── ✎ retrato-postos.ts (+ .test.ts)    # compara combustiveis
    ├── ✎ revendedores.test.ts              # produtos válido, ausente e fora do formato
    ├── ✚ fixtures/lpc-amostra-combustiveis.xlsx  # recorte novo com cada produto da RMR
    │                                       #   (o recorte da 001 fica igual)
    └── infra/ ✎ banco.ts, ingestao-precos.ts, sync-postos.ts (+ testes)

scripts/
├── ✎ backfill-precos.ts                    # ÁREA SENSÍVEL: modo --completar
└── fixtures/ ✎ recortar-fontes-anp.ts      # opção --so-combustiveis: GNV, diesel e GLP da RMR

features/
├── ✚ combustiveis/
│   ├── domain/combustiveis.ts (+ .test.ts) # COMBUSTIVEIS, resolverCombustivel, teste de paridade
│   └── viewmodels/useCombustivel.ts (+ .test.tsx)
└── postos/
    ├── domain/
    │   ├── ✚ combustivel-do-posto.ts (+ .test.ts)  # vendeCombustivel, postosDoCombustivel
    │   ├── ✚ etanol-gasolina.ts (+ .test.ts)       # compararEtanolGasolina
    │   ├── ✎ detalhe.ts (+ .test.ts)               # VM com vários combustíveis, foco e metadados
    │   ├── ✎ rotulos.ts (+ .test.ts)               # nome acessível com combustível e unidade
    │   └── ✎ tipos.ts                              # PostoComCombustiveis
    ├── services/ ✎ linha-postos.ts, detalhe-rpc.ts, postos.service.ts (+ testes)
    └── viewmodels/ ✎ usePostosNaArea.ts, useListaPostos.ts, useDetalhePosto.ts,
                    useHistoricoPaginado.ts, montar-vm.ts, chaves.ts, detalhe-posto.server.ts,
                    ✚ useAbaHistorico.ts (+ testes)

lib/formato/ ✎ formato.ts (+ .test.ts)      # formatarPreco com unidade e formatarPrecoAcessivel

components/
├── ✚ ui/radio-group.tsx                    # wrapper shadcn do RadioGroup (radix-ui já instalado)
├── ✚ combustivel/ SeletorCombustivel.tsx, AnuncioCombustivel.tsx, FolhaCombustivel.tsx (+ testes)
├── posto/ ✚ TabelaCombustiveis.tsx, ✚ ComparacaoEtanol.tsx, ✎ DetalhePosto.tsx, ✎ PainelDetalhe.tsx
├── lista/ ✎ ListaPostos.tsx, ✎ PilulaLista.tsx (PilulaLista e PilulaCelular)
└── mapa/ ✎ TelaMapa.tsx                    # liga o seletor, a folha e o anúncio; h1

app/ ✎ layout.tsx (descrição), ✎ postos/[cnpj]/page.tsx (metadados)
```

**Structure Decision**: a mesma da 001, que é um projeto Next.js na raiz, com o Supabase em
`supabase/`.
- **Domínio "combustíveis"**: ganha a pasta própria `features/combustiveis/`, porque é usado pelo
  mapa, pela lista e pelo detalhe.
- **Lista de ids**: é declarada duas vezes, na ingestão e no front, como explicado no R10 da 001
  (o bundler das Edge Functions só enxerga `supabase/functions/`). Um teste de paridade impede
  que as duas listas se separem.

### Entrega (ordem da spec, com a sequência remota do quickstart)

1. **Ingestão**: combustíveis, parser, cadastro, recarga e migration A1.
   - **No ambiente remoto**, com aprovação: A1 → deploy das functions → `sync-postos` → recarga
     `--completar`.
2. **Tabela de combustíveis no detalhe**: a migration A2 (o RPC ampliado), o VM e os
   componentes. **Não vai ao ar sozinha.**
3. **Seletor no mapa**: a migration A3 (o RPC novo), `useCombustivel`, `postosDoCombustivel` e os
   componentes.
4. **Publicação dos itens 2 e 3 juntos**: deploy na Vercel com o seu push no fim da fase do
   seletor.
5. **Comparação etanol × gasolina**, publicada no push seguinte.
6. **Limpeza**: a migration B, com aprovação, depois da publicação do item 4.

## Complexity Tracking

Nenhuma violação. Há três pontos registrados. O terceiro foi resolvido pela emenda v1.3.0 da
constituição, em 2026-12-15.

| Ponto | Por quê | Alternativa mais simples rejeitada (ou recomendação) |
|---|---|---|
| Dois RPCs do mapa no ar por um tempo (expandir e depois contrair) | O front publicado usa o `postos_na_area`. Trocá-lo junto com a migration derrubaria o mapa até o deploy do front (R5). | Mudar a assinatura do `postos_na_area` na mesma migration: o mapa quebraria no intervalo. |
| A lista de combustíveis declarada na ingestão e no front | O bundler das Edge Functions só enxerga `supabase/functions/` (R10 da 001). | Importar o `_shared` no front: misturaria o domínio da ingestão com o do front, o que a 001 já evitou. |
| "Sem preço" no Princípio I (R11), **resolvido** | A opção A do FR-015 tira da visão de um combustível o posto que não o vende. | Resolvido pela emenda v1.3.0 (2026-12-15): o "sem preço" passou a valer por combustível, "vender" ficou definido, e o preâmbulo fala em "preço dos combustíveis". |
