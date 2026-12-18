# Data Model: Gasosinha — Outros Combustíveis

**Data**: 2026-12-15 | **Plano**: [plan.md](./plan.md) | **Pesquisa**: [research.md](./research.md)

Este documento descreve só o que muda em relação ao
[data-model da 001](../001-gas-price-map/data-model.md). Tudo o que não aparece aqui continua
igual. O SQL completo fica nas migrations, que só entram depois de revisão humana (Princípio IX).

## Combustível (identificador canônico)

| Id | Nome de exibição (FR-022) | Ordem (FR-007) | Unidade | Nome no LPC | Nomes no cadastro (R2), só com `qtdeBicos > 0` |
|---|---|---|---|---|---|
| `gasolina_comum` | Gasolina comum | 1 | litro | `GASOLINA COMUM` | `GASOLINA C COMUM` |
| `gasolina_aditivada` | Gasolina aditivada | 2 | litro | `GASOLINA ADITIVADA` | `GASOLINA C COMUM ADITIVADA` |
| `etanol` | Etanol | 3 | litro | `ETANOL` | `ETANOL HIDRATADO COMUM`, `ETANOL HIDRATADO ADITIVADO` |
| `diesel_s10` | Diesel S10 | 4 | litro | `DIESEL S10` | `ÓLEO DIESEL B S10 - COMUM`, `ÓLEO DIESEL B S10 - ADITIVADO` |
| `diesel_s500` | Diesel S500 | 5 | litro | `DIESEL S500` | `ÓLEO DIESEL B S500 - COMUM`, `ÓLEO DIESEL B S500 - ADITIVADO` |
| `gnv` | GNV | 6 | m³ | `GNV` | `GÁS NATURAL VEICULAR` |

**Onde a lista é declarada**:
- **Ingestão** (`supabase/functions/_shared/combustiveis.ts`): ids, nomes da fonte e unidade
  exigida no LPC.
- **Front** (`features/combustiveis/domain/combustiveis.ts`): ids, nomes de exibição, ordem e
  unidade.
- **Os dois lados**: o bundler das Edge Functions só enxerga `supabase/functions/` (R10 da 001),
  por isso a lista é declarada duas vezes. Um teste de paridade (Vitest) confere que as duas
  listas de ids são iguais e estão na mesma ordem.
- **Banco**: as restrições `check` usam a mesma lista.

## Tabelas (mudanças)

### `precos`

| Campo | Antes | Depois |
|---|---|---|
| `produto` | `check (produto = 'gasolina_comum')` | `check (produto in ('gasolina_comum', 'gasolina_aditivada', 'etanol', 'diesel_s10', 'diesel_s500', 'gnv'))` |

- A chave `unique (cnpj, produto, data_coleta)` não muda. Ela já garante "no máximo uma coleta
  por posto, combustível e data" (FR-005) e atende às buscas por combustível.
- O `preco` continua `numeric(6,3)` com `0 < preco < 50`. No GNV, o valor é por m³ (R9).
- Nenhuma linha existente muda (FR-004).

### `postos`

| Campo | Tipo | Regras |
|---|---|---|
| `combustiveis` (novo) | `text[] not null default '{}'` | Os combustíveis que o cadastro diz que o posto vende, com bicos (R2). Sem repetição, na ordem fixa, e com `check (combustiveis <@ array[…os seis…])`. A lista vazia vale tanto para "não vende nenhum dos seis" quanto para "lista do cadastro fora do formato", que é contado em `produtos_invalidos`. |

- **Quem preenche**: o `sync-postos`, com a mesma regra do resto do cadastro.
  `planejarSincronizacaoPostos` passa a comparar também `combustiveis`. Um posto só é atualizado
  se a lista mudou, e o `atualizado_em` muda junto.
- **Primeira execução depois da migration**: os 404 postos são atualizados uma vez, porque a
  lista passa de `{}` para a do cadastro. Nas execuções seguintes, só mudam os postos cuja lista
  mudou (SC-006 da 001).
- **Sem índice novo**: o filtro por combustível acontece no cliente (R5).

### `edicoes_lpc`

| Campo | Tipo | Regras |
|---|---|---|
| `combustiveis` (novo) | `text[] not null default '{gasolina_comum}'` | Os combustíveis que a ingestão já cobriu nesta edição. As linhas existentes ficam com `{gasolina_comum}`. Toda edição concluída pelo código novo grava os seis. Usa o mesmo `check` de subconjunto. |

**Decisão sobre a edição** (`decidirEdicao`, pura): o resultado novo é `completar`.

```text
(sem edição) ─────────────────────────────► nova            (fora da janela → fora_da_janela)
em_andamento ─────────────────────────────► retomar
concluida e cobre os seis ────────────────► ja_processada
concluida e não cobre os seis ────────────► completar       [sem checar a janela: R4]
fora_da_janela ───────────────────────────► ja_processada
```

`completar` segue o mesmo caminho de `retomar`:
1. classifica o lote contra o que já está gravado;
2. grava as coletas novas com `on conflict do nothing`;
3. conclui a edição, com `combustiveis` igual aos seis e `contagens` novas;
4. registra a URL em `links_lpc`, com upsert.

**`contagens`** (em `edicoes_lpc` e na resposta do `sync-precos`): o formato da 001 ganha dois
campos.

```json
{
  "linhas": 19424, "na_regiao": 310, "gravadas": 310, "ja_existentes": 0, "rejeitadas": 0,
  "sem_posto": 0, "motivos": {},
  "por_combustivel": { "gasolina_comum": 81, "gasolina_aditivada": 64, "etanol": 75,
                       "diesel_s10": 64, "diesel_s500": 0, "gnv": 26 },
  "ignoradas_na_regiao": { "GLP": 60 }
}
```

- **O que muda**: `na_regiao` passa a contar as linhas da RMR dos seis combustíveis, válidas ou
  rejeitadas.
- **`por_combustivel`**: conta as linhas válidas de cada combustível no arquivo, ou seja,
  `gravadas` mais `ja_existentes`.
- **`ignoradas_na_regiao`**: conta as linhas da RMR de produtos fora dos seis, por nome (R1).

### `execucoes_sync`

A `contagens` do cadastro ganha `produtos_invalidos`: o número de postos cuja lista `produtos`
veio fora do formato (R2).

## Segurança (RLS)

Não há tabela nova. As colunas novas de `postos` herdam a política de leitura pública, e as de
`edicoes_lpc` continuam inacessíveis para `anon` e `authenticated`. Os RPCs novos e alterados são
`security invoker` e só leem tabelas com `select` público (Princípio II).

## Tipos de domínio (front)

Todos são calculados por funções puras, testadas antes (Princípio V).

- **`Combustivel`**: `'gasolina_comum' | 'gasolina_aditivada' | 'etanol' | 'diesel_s10' |
  'diesel_s500' | 'gnv'`.
- **`InfoCombustivel`**: `{ id: Combustivel, nome: string /* FR-022 */, nomeEmFrase: string,
  unidade: 'litro' | 'm3' }`, na ordem do FR-007, na constante `COMBUSTIVEIS`.
  - `nomeEmFrase` é o mesmo nome com a inicial minúscula, para o meio de uma frase ("gasolina
    comum", "diesel S10"). A sigla "GNV" fica igual.
  - É usado no anúncio da troca e no nome acessível do marcador.
- **`resolverCombustivel(guardado: string | null): Combustivel`**: devolve o valor guardado se for
  um dos seis. Senão, devolve `'gasolina_comum'` (R7).
- **`PostoComCombustiveis`**: um posto como vem do RPC `postos_com_combustiveis_na_area`.

  ```ts
  {
    cnpj, nome, bandeira, municipio, lat, lng,
    combustiveisCadastro: Combustivel[],
    coletas: Partial<Record<Combustivel, { atual: Coleta; anterior?: PrecoDatado }>>
  }
  ```

  `Coleta` e `PrecoDatado` são os mesmos da 001, com o preço em milésimos.
- **`vendeCombustivel(posto, combustivel): boolean`**: verdadeiro se `combustivel` está em
  `combustiveisCadastro` ou em `coletas` (R3).
- **`postosDoCombustivel(postos, combustivel): PostoNoMapa[]`**: devolve só os postos que vendem
  o combustível, já no formato `PostoNoMapa` da 001, com `coletaAtual` e `coletaAnterior` daquele
  combustível (ou sem elas, que é o "sem preço"). Nenhum valor é copiado de outro combustível
  (FR-006).
- **`DetalhePostoDados`**: o formato da 001 sem `coletas` (só de gasolina comum) e com mais dois
  campos:
  - `combustiveisCadastro: Combustivel[]`;
  - `historicos: Partial<Record<Combustivel, Coleta[]>>`, cada um da coleta mais recente para a
    mais antiga.
- **`ComparacaoEtanol`**: `{ data: DataISO, percentual: number /* 1 casa */, compensa: 'etanol' |
  'gasolina' }`, calculada por `compararEtanolGasolina(etanol, gasolina)` (R10).
- **`DetalheVM`**: o da 001 passa a ter estes campos.
  - `emFoco: { combustivel, nome }`: o combustível do destaque (FR-012, R6). Os campos de preço,
    variação e reação da 001 passam a se referir a ele.
  - `combustiveis: CombustivelDetalheVM[]`: uma linha por combustível que o posto vende, na ordem
    fixa.
    - Cada linha tem `{ combustivel, nome, semPreco, preco?, precoAcessivel?, data?, idade?,
      idadeAntiga, fonte?, fonteCurta?, variacao: { texto, acessivel } | null }`, com os textos
      prontos e a unidade do GNV (R9).
    - No GNV, `preco` e `variacao.texto` levam "/m³", e `precoAcessivel` e `variacao.acessivel`
      dizem "por metro cúbico".
  - `historicos`: um `{ combustivel, nome, historico, grafico, variacoesColetas }` por combustível
    com coleta, na mesma forma da 001.
  - `comparacaoEtanol`: `{ texto, aviso: string, idade: string, idadeAntiga } | { semPar: string } |
    null`. A `idade` ("há 5 semanas") aparece em destaque quando a coleta é antiga (FR-019).
  - `semCombustivel: string | null`: o texto do caso de borda do posto que não vende nenhum dos
    seis.

## Regras de validação, por requisito

| Requisito | Regra | Onde |
|---|---|---|
| FR-001, R1 | Aceita só os seis nomes exatos do LPC. GLP e outros são ignorados e contados por nome. | `_shared/combustiveis.ts`, `lpc.ts` |
| FR-002, R1 | Unidade exigida por combustível (`R$ / m³` no GNV, `R$ / litro` nos outros). Sem ela, `unidade_inesperada`. As demais regras da 001 valem para todos. | `_shared/schemas.ts` |
| FR-003, R2 | O cadastro vira a lista `combustiveis` por tabela fixa de nomes, com `qtdeBicos > 0`. Lista fora do formato vira `[]` e conta em `produtos_invalidos`. | `_shared/combustiveis.ts`, `schemas.ts` |
| FR-004, R4 | A recarga completa as edições sem apagar nem alterar coletas (`on conflict do nothing`). | `decidirEdicao`, `ingerirArquivoLpc`, script |
| FR-005 | Conflito no mesmo arquivo: a chave passa a ser `(cnpj, combustível, data)`. Conflito com coleta gravada: a mesma chave. | `lpc.ts`, `lote-precos.ts` |
| FR-006 | Nenhuma função copia preço entre combustíveis ou postos. `postosDoCombustivel` só lê `coletas[combustivel]`. | domínio do front, testes |
| FR-007 a FR-009 | Ordem fixa. Combustível vendido sem coleta → "sem preço". Não vendido e sem coleta → não aparece. | `montarDetalheVM` |
| FR-010, R9 | A unidade do GNV entra na formatação. | `lib/formato` |
| FR-015, R3 | Postos que não vendem o combustível escolhido saem do mapa e da lista. | `postosDoCombustivel` |
| FR-017, R7 | A escolha inválida ou ilegível vira gasolina comum. | `resolverCombustivel` |
| FR-019 e FR-020, R10 | Par na mesma data; percentual arredondado; até 70,0% → "etanol compensa". | `compararEtanolGasolina` |
