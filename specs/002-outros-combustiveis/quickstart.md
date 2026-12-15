# Quickstart: validar os outros combustíveis de ponta a ponta

Este roteiro valida a 002 sobre o ambiente da 001, que já está no ar. Os pré-requisitos, o
`.env.local`, o login na Supabase CLI e o perfil de medição são os do
[quickstart da 001](../001-gas-price-map/quickstart.md).

**Marcas**:
- 🙋: ação no ambiente remoto, só com a sua aprovação explícita para aquela ação (Princípio IX);
- 🔒: diff em área sensível, que precisa da sua revisão antes.

**Ordem obrigatória no ambiente remoto**: seções 2.1 → 3 → 4 → 2.2 → 2.3 → 6 → 8.
- **Seção 5**: o front local usa o banco remoto. Valide o detalhe depois da 2.2 e o seletor
  depois da 2.3.
- **Quando publicar**: o front novo só vai ao ar **depois** que o cadastro gravou as listas de
  combustíveis (seção 3) e a recarga completou o histórico (seção 4). Antes disso, a visão de
  gasolina comum esconderia quase todos os postos.
- **US1 e US2 juntas**: as duas vão ao ar juntas (seção 6). É a decisão de 15/12/2026.

## 1. Qualidade local (antes de qualquer integração)

```powershell
npm run typecheck
npm run lint
npm test
```

**Esperado**: tudo verde. Os testes novos, escritos antes de cada regra (Princípio V), cobrem:

- **Ingestão** (`supabase/functions/_shared`):
  - o mapeamento de nomes do LPC e do cadastro (`combustiveis.ts`), inclusive com 0 bicos,
    premium e nome desconhecido;
  - o parser do LPC com os seis combustíveis, a unidade do GNV, o GLP ignorado e contado, e um
    conflito por combustível;
  - o schema `RevendedorAnp` com `produtos` (válido, ausente e fora do formato);
  - `classificarLote` com o combustível na chave;
  - `decidirEdicao` com `completar`;
  - `planejarSincronizacaoPostos` com uma lista de combustíveis que mudou ou não.
- **Paridade**: as listas de ids da ingestão e do front são iguais, na mesma ordem.
- **Front**:
  - `resolverCombustivel`, `vendeCombustivel` e `postosDoCombustivel`;
  - `compararEtanolGasolina`, com 68,1% (compensa), 72,7% (não compensa), exatamente 70,0%,
    sem par e com o par antigo;
  - `montarDetalheVM` com vários combustíveis, foco fora do que o posto vende e posto sem
    nenhum dos seis;
  - `formatarPreco` e `formatarVariacao` com `m3`, e as versões acessíveis com "por metro
    cúbico";
  - a leitura dos RPCs novos (`linha-postos`, `detalhe-rpc`).
- **Fixtures**:
  - os testes usam os recortes reais da ANP feitos por `scripts/fixtures/recortar-fontes-anp.ts`;
  - o recorte da 001 fica igual;
  - o recorte novo `lpc-amostra-combustiveis.xlsx`, da opção `--so-combustiveis`, tem linhas da
    RMR de cada combustível, inclusive o GNV, em `R$ / m³`, e o GLP;
  - o caso do cadastro com GNV com 0 bicos é montado em memória, sobre a cópia de um registro
    real.

## 2. Banco: migration A, em três partes (🔒 🙋)

A expansão (migration A) vem em três arquivos, aplicados em momentos diferentes. Nenhum deles tira
o que o site publicado usa. Depois de cada parte, regenere os tipos com
`npx supabase gen types --remote --lang typescript > lib/supabase/tipos.ts`, pelo Git Bash.

### 2.1 A1: tabelas e colunas (antes da seção 3)

```powershell
npx supabase db push --remote --dry-run   # confira que só a A1 (<ts>_combustiveis.sql) está pendente
npx supabase db push --remote
```

**Esperado**, conferindo no SQL Editor:
- `select pg_get_constraintdef(oid) from pg_constraint where conname like 'precos_produto%';`
  lista os seis combustíveis;
- `select count(*) from postos where combustiveis <> '{}';` dá 0, porque o cadastro ainda não
  rodou;
- `select combustiveis, count(*) from edicoes_lpc group by 1;` só mostra `{gasolina_comum}`;
- o site publicado (front da 001) continua funcionando, porque o `postos_na_area` e o campo
  `coletas` continuam lá.

### 2.2 A2: `detalhe_posto` ampliado (depois da seção 4, antes de validar o detalhe)

Aplique com o mesmo par de comandos da 2.1, conferindo no `--dry-run` que só a A2 está pendente.

**Esperado**:
- num posto com várias coletas, `select detalhe_posto('<cnpj>')::jsonb -> 'historicos';` tem uma
  chave por combustível coletado;
- `select detalhe_posto('<cnpj>')::jsonb ? 'coletas';` ainda dá `true`;
- o site publicado continua abrindo o detalhe.

### 2.3 A3: RPC do mapa (antes de validar o seletor)

Aplique com o mesmo par de comandos, conferindo no `--dry-run` que só a A3 está pendente.

**Esperado**:
- `select count(*) from postos_com_combustiveis_na_area(-35.32, -8.66, -34.74, -7.40);` dá cerca
  de 403, que são os postos ativos com localização;
- `select to_regproc('public.postos_na_area');` ainda não é `null`;
- o site publicado continua funcionando.

## 3. Cadastro com os combustíveis (🔒 🙋)

```powershell
npx supabase functions deploy sync-postos --no-verify-jwt --use-api --import-map supabase/functions/deno.json
curl.exe -X POST "https://<ref>.supabase.co/functions/v1/sync-postos" -H "x-cron-secret: <…>"
```

**Esperado**:
- **Primeira chamada**: `200`, com `na_regiao ≈ 404`, `atualizados ≈ 404` e
  `produtos_invalidos: 0`.
- **Segunda chamada seguida**: `atualizados: 0` (SC-006 da 001).

**Conferências no SQL** (valores de 15/12/2026, só pelo cadastro):

```sql
select c, count(*) from postos, unnest(combustiveis) c where ativo group by c order by c;
-- diesel_s10 ≈ 374 · diesel_s500 ≈ 2 · etanol ≈ 400 · gasolina_aditivada ≈ 307
-- gasolina_comum ≈ 396 · gnv ≈ 108
select count(*) from postos where ativo and not ('gasolina_comum' = any(combustiveis));  -- ≈ 8
select count(*) from postos where ativo and combustiveis = '{}';                        -- ≈ 0
```

## 4. Preços: sincronização e recarga do histórico (🔒 🙋)

```powershell
npx supabase functions deploy sync-precos --no-verify-jwt --use-api --import-map supabase/functions/deno.json
npx tsx --env-file-if-exists=.env.local scripts/backfill-precos.ts --completar --dry-run
npx tsx --env-file-if-exists=.env.local scripts/backfill-precos.ts --completar      # com sua aprovação
```

Rode a recarga longe das 12:00 UTC, que é o horário do `sync-precos-diario`.

**Esperado**:
- **`--dry-run`**: lista cerca de 57 semanas (todas as edições concluídas desde novembro de
  2025), cada uma com `ja_existentes` igual às coletas de gasolina comum já
  gravadas. Em `por_combustivel`, mostra:

  | Combustível | Coletas por semana |
  |---|---|
  | Etanol | cerca de 70 |
  | Gasolina aditivada | cerca de 55 a 65 |
  | Diesel S10 | cerca de 50 a 64 |
  | GNV | cerca de 21 a 29 |
  | Diesel S500 | de 0 a 1 |

  Mostra também `ignoradas_na_regiao.GLP > 0`, `rejeitadas` perto de 0 e nenhuma semana com erro
  de download.
- **Depois da recarga**:

  ```sql
  select produto, min(data_coleta), max(data_coleta), count(*) from precos group by 1 order by 1;
  -- cada combustível com coleta tem cerca de 12 meses (SC-009); gasolina_comum com a MESMA contagem de antes (FR-004)
  select combustiveis, count(*) from edicoes_lpc where status = 'concluida' group by 1;
  -- só os seis
  ```
- **Idempotência** (SC-008):
  - rodar `--completar` de novo não encontra nenhuma edição incompleta;
  - chamar o `sync-precos` duas vezes seguidas dá `edicoes: []` na segunda.
- **Próxima edição nova** (SC-007): o `sync-precos-diario` a grava em até 48 h, com
  `por_combustivel` preenchido. Para conferir:

  ```sql
  select contagens from execucoes_sync where fonte = 'precos' order by iniciada_em desc limit 1;
  ```

## 5. Front local

```powershell
npm run dev
```

Com o banco preparado pelas seções 2.1, 3 e 4, confira o detalhe depois da 2.2 e o seletor depois
da 2.3.

**Detalhe (US1)**:
- Abra um posto que vende gasolina comum, etanol e diesel S10.
  - A tabela mostra os três na ordem fixa, cada um com preço, data, idade, a sigla "ANP" e a
    variação, ou "sem preço" se não tiver coleta.
  - Um combustível que o posto não vende não aparece.
- Num posto com GNV:
  - o preço aparece como "R$ x,xx/m³" na tabela, no histórico e no gráfico;
  - a variação aparece como "+R$ 0,xx/m³ (+x,x%) desde …";
  - com leitor de tela, a tabela lê "R$ x,xx por metro cúbico".
- A aba "Diesel S10" do histórico lista só as coletas de diesel S10, da mais recente para a mais
  antiga.

**Seletor (US2)**:
- O site abre na gasolina comum, como na 001.
- **Etanol**:
  1. Escolha "Etanol". Os marcadores, a lista, a régua e o "mais barato" passam a usar o etanol,
     sem recarregar a página e sem mover o mapa.
  2. Feche e reabra o navegador: o etanol continua escolhido.
  3. Abra um posto: o destaque e o Gasosinha falam do etanol.
  4. Com o detalhe de um posto aberto, escolha um combustível que ele não vende:
     - o marcador dele sai do mapa;
     - o painel continua aberto;
     - o destaque passa ao primeiro combustível que ele vende.
- **GNV**: escolha "GNV". Só aparecem os postos que vendem GNV, cerca de 109 na RMR.
  - Os que não têm coleta aparecem como "sem preço".
  - Numa área sem nenhum posto de GNV, a lista diz "Nenhum posto desta área vende GNV".
- **Postos sem gasolina comum**: volte para "Gasolina comum". Os 8 postos sem ela não aparecem.
  Procure um deles (um CNPJ da consulta da seção 3): ele aparece ao escolher um combustível que
  vende.
- **Navegação privada**: em navegação privada com o armazenamento bloqueado, o site abre na
  gasolina comum, sem erro.
- **Celular** (DevTools, 360 px e 320 px):
  - A pílula mostra o combustível escolhido, com o nome inteiro.
  - O botão do combustível abre a folha "Escolher combustível".
  - Escolher fecha a folha e devolve o foco à pílula.

**Etanol compensa? (US3)**:
- Num posto com etanol e gasolina comum coletados na mesma data, aparece "O etanol custa X% do
  preço da gasolina comum", a conclusão, a data e o aviso da regra geral.
  - Confira contra a conta à mão: por exemplo, 4,49 / 6,59 → 68,1%, "etanol compensa".
- Num posto que vende os dois, mas sem coleta na mesma data, aparece a frase de que não há par.
  Não aparece nenhuma comparação com datas diferentes.

## 6. Publicação do front (🙋)

O deploy na Vercel acontece quando você faz o push.

**A US1 e a US2 vão ao ar juntas** (decisão de 15/12/2026):
- Sozinha, a US1 deixaria no mapa da gasolina comum os postos que não a vendem, contra o
  Princípio I (v1.3.0).
- Por isso, commite a fase da US1 **sem** fazer o push, e faça o push só no fim da fase da US2.
- A US3 vai ao ar no push seguinte.

Depois de cada deploy, repita no endereço público os principais pontos da seção 5.

## 7. Desempenho (SC-003 e SC-004)

Use o perfil e o comando do Lighthouse do quickstart da 001, seção 7: 9 Mbps, 170 ms, cache vazio
e CPU calibrada pelo BenchmarkIndex.

- **SC-004 (abertura)**:
  - Meça a marca `gasosinha:marcadores-na-tela`, com média de 3 tentativas em produção.
  - O limite é **3,88 s**, ou seja, a referência de 3,53 s de 13/11/2026 mais 10%.
  - Se passar do limite, a primeira opção é enxugar o JSON do RPC (R12).
- **SC-003 (troca de combustível)**:
  - No painel Performance do Chrome, com o mesmo perfil, troque de "Gasolina comum" para "Etanol".
  - A distância entre `gasosinha:combustivel-trocado` e `gasosinha:marcadores-do-combustivel`
    tem de ficar abaixo de **1 s**.
  - Em Network, não pode aparecer nenhuma requisição nova na troca.

## 8. Limpeza: migration B (🔒 🙋, só depois da seção 6)

1. Confirme que o front publicado usa o RPC novo. Em Network, numa visita ao endereço público, as
   chamadas são para `postos_com_combustiveis_na_area`, e não para `postos_na_area`.
2. Aplique a migration:

   ```powershell
   npx supabase db push --remote
   ```

**Esperado**:
- `select to_regproc('public.postos_na_area');` dá `null`;
- `select detalhe_posto('<cnpj>')::jsonb ? 'coletas';` dá `false`;
- o site continua funcionando.

## 9. Acessibilidade (SC-010)

- **Teclado**: Tab chega ao seletor, as setas trocam o combustível e o foco fica visível.
- **Leitor de tela**: na troca, ele anuncia "Mostrando os preços de etanol".
- **Marcadores**: o nome lido traz o combustível, e o GNV diz "por metro cúbico".
- **Tabela de combustíveis**: é lida com cabeçalhos.
- **Comparação**: é lida inteira como texto.
- **Contraste e Lighthouse**: o contraste AA dos chips, da tabela e da comparação deve passar, e o
  Lighthouse de acessibilidade deve continuar em 100 na home e na página do posto.
