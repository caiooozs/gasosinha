---

description: "Lista de tarefas da feature 002-outros-combustiveis (Gasosinha)"
---

# Tasks: Gasosinha — Outros Combustíveis

**Input**: os documentos de design em `specs/002-outros-combustiveis/`:
- [plan.md](./plan.md) e [spec.md](./spec.md);
- [research.md](./research.md) e [data-model.md](./data-model.md);
- [contracts/](./contracts/) e [quickstart.md](./quickstart.md).

**Prerequisites**: plan.md, spec.md, research.md, data-model.md e contracts/, todos presentes. A
constituição está na v1.3.0, de 2026-12-15.

**Tests**: são **obrigatórios** para toda função que transforma dado (Princípio V) e para os
componentes novos.
- Cada teste é escrito **antes** do código e precisa ser visto **falhando** antes da
  implementação.
- Os testes cobrem o caso válido e pelo menos um caso inválido ou ausente.

**Organization**: as tarefas estão agrupadas por história de usuário. Cada história pode ser
implementada, testada e publicada de forma independente.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo, porque mexe em arquivos diferentes e não depende de tarefa
  incompleta.
- **[Story]**: a história de usuário da tarefa (US1, US2 ou US3).
- **🔒 Área sensível (Princípio IX)**: a tarefa cria ou altera arquivos em
  `supabase/migrations/`, em `supabase/functions/` (inclusive `_shared/`, testes e fixtures), em
  `scripts/backfill-precos.ts` ou em `scripts/fixtures/`. O diff passa por **revisão humana**
  antes de entrar.
- **🙋 Aprovação**: a tarefa executa algo no ambiente remoto (`db push`, `functions deploy`,
  chamada a uma função em produção, recarga em produção, deploy na Vercel ou medição em produção).
  O agente prepara o comando, e **a pessoa autoriza** antes de rodar. Cada ação precisa da sua
  própria autorização.

## Convenções que valem para todas as tarefas

- **As mesmas da 001**: valem todas as convenções do
  [tasks.md da 001](../001-gas-price-map/tasks.md), seção "Convenções que valem para todas as
  tarefas":
  - caminhos relativos à raiz e o alias `@/*`;
  - ler a documentação do Next em `node_modules/next/dist/docs/` antes de código que dependa dele;
  - `strict` sem `any`;
  - as camadas MVVM;
  - testes ao lado do arquivo, com o "hoje" sempre como parâmetro;
  - toda formatação em `lib/formato`;
  - imports com `.ts` no `_shared/`;
  - o timestamp de cada migration maior que o da última aplicada;
  - os Quality Gates.
- **Combustíveis**: os ids canônicos são `gasolina_comum`, `gasolina_aditivada`, `etanol`,
  `diesel_s10`, `diesel_s500` e `gnv`, sempre nesta ordem (FR-007). Os nomes de exibição
  (FR-022) e o mapeamento das fontes estão no
  [data-model](./data-model.md#combustível-identificador-canônico). Nenhum outro módulo declara
  essa lista por conta própria.
- **Unidade do GNV**: as regras estão no R9 da pesquisa.
  - Todo preço absoluto do GNV usa `formatarPreco(milesimos, 'm3')` ("R$ 4,89/m³").
  - Toda diferença com "R$" também leva o sufixo ("+R$ 0,10/m³ (+2,1%) desde …").
  - As diferenças curtas, sem "R$", não levam.
  - Os nomes acessíveis e os textos `sr-only` dizem "por metro cúbico"
    (`formatarPrecoAcessivel` e `formatarVariacao(…, { acessivel: true })`).
- **Nada é copiado entre combustíveis** (FR-006 e Princípio I, v1.3.0). Nenhuma função lê a
  coleta de um combustível para mostrar outro.
- **Ordem remota**: o front da US2 só vai ao ar depois das tarefas 🙋 da Fase 2, que gravam as
  listas de combustíveis e completam o histórico.
  - A ordem está no quickstart: "seções 2.1 → 3 → 4 → 2.2 → 2.3 → 6 → 8".
  - A migration A (expansão) vem em três arquivos: A1 (T004), A2 (T036, US1) e A3 (T053, US2).
    A contração é a migration B (T078).
- **Publicação (decisão de 15/12/2026, análise C1)**: a US1 e a US2 vão ao ar **juntas**.
  - Sozinha, a US1 deixaria no mapa da gasolina comum os postos que não a vendem, contra o
    Princípio I (v1.3.0).
  - O usuário commita a fase da US1, mas só faz o push, que publica na Vercel, no fim da fase da
    US2.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: as fixtures reais com todos os combustíveis, o wrapper do `RadioGroup` e a
arrumação da constituição.

- [X] T001 🔒 Ampliar `scripts/fixtures/recortar-fontes-anp.ts` com a opção `--so-combustiveis`.
  - **O que a opção faz**:
    1. Baixa, só para leitura, o mesmo arquivo semanal `revendas_lpc_2026_10_18-2026_10_24.xlsx`.
    2. Grava o recorte novo `supabase/functions/_shared/fixtures/lpc-amostra-combustiveis.xlsx`,
       com as mesmas 8 linhas iniciais e o cabeçalho.
    3. Acrescenta a seção `lpcCombustiveis` ao `supabase/functions/_shared/fixtures/manifesto.json`.
  - **Linhas do recorte**:
    - todas as linhas de **3 postos da RMR** que, juntos, tenham `GASOLINA COMUM`,
      `GASOLINA ADITIVADA`, `ETANOL`, `DIESEL S10`, `GNV` (unidade `R$ / m³`) e `GLP` (unidade
      `R$ / 13 kg`);
    - 2 linhas de fora da RMR com `GNV` e `DIESEL S10`.
  - **Manifesto**: registra o grupo, o produto, a unidade e o preço bruto de cada linha. Se a
    semana não tiver `DIESEL S500` na RMR, registra que esse caso é montado em memória nos testes.
  - **O que não muda**: com `--so-combustiveis`, o script **não** reescreve `lpc-amostra.xlsx`,
    `revendedores-pe-amostra.json` nem `lpc-pagina-amostra.html`, e mantém as outras seções do
    manifesto. Os dados reais mudaram desde 02/11/2026, e os testes da 001 dependem das fixtures
    atuais.
  - **Rodar**: `npx tsx scripts/fixtures/recortar-fontes-anp.ts --so-combustiveis`.
  - **Conferir** com `git diff --stat` que só os dois arquivos mudaram.
- [X] T002 [P] Criar `components/ui/radio-group.tsx`, o wrapper do `RadioGroup` no padrão dos
  outros componentes de `components/ui/` (por exemplo, `toggle-group.tsx`), importando de
  `radix-ui` (`import { RadioGroup as RadioGroupPrimitive } from "radix-ui"`).
  - Se usar `npx shadcn@latest add radio-group`, confira que o `package.json` e o
    `package-lock.json` **não** mudaram. Não pode entrar dependência nova (plano: "Dependências
    novas: nenhuma").
  - Exporta `RadioGroup` e `RadioGroupItem`, com o foco visível (`focus-visible:ring`).
- [X] T003 [P] Antes do commit da fase, remover o comentário "Sync Impact Report (rascunho para
  revisão; remover antes do commit)" do topo de `.specify/memory/constitution.md`.
  - O texto da constituição v1.3.0 não muda.
  - Avisar o usuário, que é quem commita.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: o banco aceita os seis combustíveis, a ingestão os grava, o cadastro diz quem vende
o quê, o histórico é completado, e o front ganha o domínio dos combustíveis, a unidade do GNV e a
escolha guardada no aparelho.

**⚠️ CRITICAL**: nenhuma história começa antes desta fase. A US2, em especial, depende das tarefas
🙋 do fim da fase.

### Banco 🔒

- [X] T004 🔒 Criar `supabase/migrations/20261215120000_combustiveis.sql` (migration A1), com um cabeçalho igual
  ao das migrations da 001 ("ÁREA SENSÍVEL (Princípio IX): só entra depois de revisão humana") e
  o link para `specs/002-outros-combustiveis/data-model.md`.
  1. **`precos`**:
     `alter table public.precos drop constraint precos_produto_check, add constraint
     precos_produto_check check (produto in ('gasolina_comum', 'gasolina_aditivada', 'etanol',
     'diesel_s10', 'diesel_s500', 'gnv'));`.
     - Confirme o nome da restrição antes, no SQL Editor, com `select conname from pg_constraint
       where conrelid = 'public.precos'::regclass;`.
  2. **`postos`**: `alter table public.postos add column combustiveis text[] not null default
     '{}' check (combustiveis <@ array['gasolina_comum', 'gasolina_aditivada', 'etanol',
     'diesel_s10', 'diesel_s500', 'gnv']::text[]);`.
  3. **`edicoes_lpc`**: `alter table public.edicoes_lpc add column combustiveis text[] not null
     default '{gasolina_comum}' check (combustiveis <@ array[…os mesmos seis…]::text[]);`.
  4. **Comentários**: atualizar o `comment on table public.precos` ("Coletas dos seis
     combustíveis do LPC…") e criar `comment on column` para as duas colunas novas, com as regras
     do data-model.
     - `postos.combustiveis`: "os combustíveis que o cadastro diz que o posto vende, com bicos;
       ordem fixa".
     - `edicoes_lpc.combustiveis`: "os combustíveis que a ingestão já cobriu nesta edição".
  5. **RLS e privilégios**: não mudam. As colunas herdam a política de cada tabela.

### Testes primeiro: combustíveis, formatação e ingestão (devem falhar)

- [X] T005 [P] 🔒 Escrever `supabase/functions/_shared/combustiveis.test.ts`.
  - **`COMBUSTIVEIS`**: os seis ids, na ordem fixa.
  - **`combustivelDoLpc(produto: string): Combustivel | null`**:
    - os seis nomes exatos do LPC (`GASOLINA COMUM` → `gasolina_comum`, …, `GNV` → `gnv`), com
      espaços nas pontas aparados;
    - `'GLP'` → `null`;
    - `'ETANOL HIDRATADO'` → `null`;
    - `''` → `null`.
  - **`unidadeEsperadaLpc(c)`**: `'R$ / m³'` para `gnv` e `'R$ / litro'` para os outros cinco.
  - **`combustiveisDoCadastro(produtos: { produto: string; qtdeBicos: number }[]):
    Combustivel[]`**:
    - cada nome da tabela do data-model vira o seu id;
    - a comparação ignora acento e caixa: `'GAS NATURAL VEICULAR'`, sem acento, → `gnv`;
    - `qtdeBicos: 0` → fora;
    - `GASOLINA C PREMIUM`, `GASOLINA C PREMIUM ADITIVADA`, `GASOLINA DE AVIAÇÃO`, `DMA - MGO` e
      um nome inventado → fora;
    - `ÓLEO DIESEL B S10 - COMUM` e `- ADITIVADO` juntos → um só `diesel_s10`;
    - o resultado vem sem repetição e na ordem fixa;
    - o primeiro registro real de `fixtures/revendedores-pe-amostra.json` (CNPJ
      `01457180000106`) → `['gasolina_comum', 'gasolina_aditivada', 'etanol', 'diesel_s10',
      'gnv']`.
- [X] T006 [P] Escrever `features/combustiveis/domain/combustiveis.test.ts`.
  - **`COMBUSTIVEIS`**: em cada item, `id`, `nome` (exatamente "Gasolina comum", "Gasolina
    aditivada", "Etanol", "Diesel S10", "Diesel S500" e "GNV", FR-022), `nomeEmFrase` ("gasolina
    comum", "gasolina aditivada", "etanol", "diesel S10", "diesel S500" e "GNV") e `unidade`
    (`'m3'` só no `gnv`), na ordem fixa.
  - **`resolverCombustivel(guardado)`**:
    - `'etanol'` → `'etanol'`;
    - `null` → `'gasolina_comum'`;
    - `''` → `'gasolina_comum'`;
    - `'diesel'` → `'gasolina_comum'`;
    - `'GNV'`, em maiúsculas, → `'gasolina_comum'` (só os ids exatos valem).
  - **Auxiliares**: `infoCombustivel(c)` devolve o item.
  - **Paridade**, no mesmo arquivo: importa a lista de ids de
    `supabase/functions/_shared/combustiveis.ts` (só no teste) e confere que é igual à do front,
    na mesma ordem.
- [X] T007 [P] Acrescentar a `lib/formato/formato.test.ts`:
  - `formatarPreco(4890, 'm3')` → `'R$ 4,89/m³'`, com o espaço não separável depois de `R$`;
  - `formatarPreco(6599, 'm3')` → `'R$ 6,599/m³'`;
  - `formatarPreco(6590)` e `formatarPreco(6590, 'litro')` → `'R$ 6,59'`, como hoje;
  - `formatarPrecoAcessivel(4890, 'm3')` → `'R$ 4,89 por metro cúbico'`;
  - `formatarPrecoAcessivel(6590, 'litro')` → `'R$ 6,59'`;
  - `separarMoeda('R$ 4,89/m³')` → `{ simbolo: 'R$', valor: '4,89/m³' }`;
  - `formatarVariacao({ diferencaMilesimos: 100, percentual: 2.1, desde: '2026-10-13' }, {
    unidade: 'm3' })` → `'+R$ 0,10/m³ (+2,1%) desde 13/10/2026'`;
  - o mesmo com `{ unidade: 'm3', acessivel: true }` → `'+R$ 0,10 por metro cúbico (+2,1%)
    desde 13/10/2026'`;
  - `formatarVariacao(v)`, sem opções, e `formatarVariacao(v, { unidade: 'litro' })` → o texto da
    001, sem sufixo.
- [X] T008 [P] 🔒 Atualizar `supabase/functions/_shared/lpc.test.ts`.
  - **No describe "recorte real"**:
    - as linhas `rmr_etanol` e `rmr_gasolina_aditivada` do `lpc-amostra.xlsx` passam a ser
      **válidas**, com `combustivel` = `etanol` e `gasolina_aditivada`;
    - ajuste as contagens esperadas de `validas` e `naRegiao`;
    - toda linha válida traz `combustivel`.
  - **Describe novo "seis combustíveis"**, com `fixtures/lpc-amostra-combustiveis.xlsx`:
    - o GNV com `R$ / m³` é aceito;
    - o GLP da RMR não está em `validas` nem em `rejeitadas`, e está em
      `ignoradasNaRegiao.GLP`;
    - `porCombustivel` conta as válidas de cada combustível, com zero nos ausentes;
    - `naRegiao` conta só as linhas da RMR dos seis;
    - as linhas de fora da RMR não entram em nenhuma contagem da região.
  - **Em memória**, sobre cópias das linhas:
    - GNV com `R$ / litro` → `unidade_inesperada`;
    - ETANOL com `R$ / m³` → `unidade_inesperada`;
    - o mesmo CNPJ e a mesma data com GASOLINA COMUM e ETANOL → as duas válidas;
    - o mesmo CNPJ, data e combustível com preços diferentes → as duas viram
      `conflito_mesma_data`;
    - o mesmo combustível com o mesmo preço → uma só;
    - uma linha da RMR `DIESEL S500` montada → válida;
    - o produto `ETANOL HIDRATADO` na RMR → em `ignoradasNaRegiao`, sem rejeição.
- [X] T009 [P] 🔒 Atualizar `supabase/functions/_shared/revendedores.test.ts`.
  - **Registros reais da fixture**: o `posto` ganha `combustiveis` (o primeiro registro → os
    cinco do T005) e `produtosInvalidos: false`. Ajuste as igualdades profundas existentes.
  - **Em cópias em memória**, o registro continua `{ tipo: 'valido' }` em todos estes casos:
    - `produtos` ausente → `combustiveis: []`, `produtosInvalidos: true`;
    - `produtos: 'x'` → `[]` e `true`;
    - um item sem `produto` → `[]` e `true`;
    - `qtdeBicos: -1` ou `qtdeBicos: '4'` (texto) → `[]` e `true`;
    - `produtos: []` → `[]` e `false`;
    - só GNV com 0 bicos → `[]` e `false`.
- [X] T010 [P] 🔒 Atualizar `supabase/functions/_shared/lote-precos.test.ts`.
  - **`classificarLote`**: as linhas e as `ColetaExistente` têm `combustivel`.
    - Uma coleta gravada de `gasolina_comum` não bloqueia a linha de `etanol` do mesmo CNPJ e
      data: ela vai para `novas`.
    - O conflito só acontece no mesmo combustível.
    - `semPosto` conta como antes.
  - **`decidirEdicao`**, com `existente: { status, combustiveis } | null`:
    - `concluida` com `['gasolina_comum']` → `'completar'`, mesmo com `periodo.fim < janelaDesde`;
    - `concluida` com os seis → `'ja_processada'`;
    - `em_andamento` → `'retomar'`;
    - `fora_da_janela` → `'ja_processada'`;
    - `null` com o período antes da janela → `'fora_da_janela'`;
    - `null` dentro da janela → `'nova'`.
- [X] T011 [P] 🔒 Atualizar `supabase/functions/_shared/retrato-postos.test.ts`.
  - `PostoGravado` e `PostoNormalizado` têm `combustiveis`.
  - Um posto igual com a lista diferente → `atualizar`.
  - A lista igual → `inalterados`.
  - O gravado com `[]` e o recebido com uma lista, que é a primeira execução depois da
    migration → `atualizar`.
  - A regra dos 80% não muda.
- [X] T012 [P] Escrever `features/combustiveis/viewmodels/useCombustivel.test.tsx`, com Testing
  Library e `renderHook`.
  - **Leitura**:
    - sem nada guardado → `combustivel: 'gasolina_comum'`, `nome: 'Gasolina comum'` e
      `anuncio: null`;
    - com `localStorage['gasosinha-combustivel'] = 'etanol'` → `'etanol'`;
    - com um valor inválido → `'gasolina_comum'`.
  - **`escolher('gnv')`**:
    - grava a chave;
    - atualiza o `combustivel`;
    - faz o `anuncio` virar "Mostrando os preços de GNV" (para `etanol`: "Mostrando os preços de
      etanol");
    - chama `performance.mark('gasosinha:combustivel-trocado')`.
  - **Sincronia**: dois hooks montados ficam iguais depois de um `escolher`.
  - **Armazenamento bloqueado**: com o `localStorage` lançando erro na leitura e na gravação,
    vale `'gasolina_comum'`, e o `escolher` não lança e muda o valor só na memória da página.
  - **Servidor**: o snapshot do servidor (`getServerSnapshot`) é `'gasolina_comum'`.

### Implementação (até os testes acima passarem)

- [X] T013 [P] 🔒 Criar `supabase/functions/_shared/combustiveis.ts` para o T005.
  - Contém a tabela de nomes do LPC e do cadastro do data-model e a normalização (sem acento,
    maiúsculas e espaços aparados), reaproveitando `normalizarNomeMunicipio` de `regiao-rmr.ts`
    ou extraindo uma função comum.
  - Não importa nada de fora de `supabase/functions/`.
- [X] T014 [P] Criar `features/combustiveis/domain/combustiveis.ts` para o T006, com
  `Combustivel`, `InfoCombustivel`, `COMBUSTIVEIS`, `resolverCombustivel` e `infoCombustivel`.
  - Sem React e sem I/O (Princípio IV).
- [X] T015 [P] Implementar o T007 em `lib/formato/formato.ts`.
  - `formatarPreco(milesimos, unidade: 'litro' | 'm3' = 'litro')`, com o sufixo `/m³` só no
    `m3`.
  - `formatarPrecoAcessivel(milesimos, unidade)`.
  - `formatarVariacao(variacao, { unidade = 'litro', acessivel = false } = {})`.
  - `separarMoeda` sem mudança de regra.
  - Os chamadores atuais continuam iguais, porque o padrão é `'litro'`.
- [X] T016 🔒 Implementar o T008 em `supabase/functions/_shared/schemas.ts` e
  `supabase/functions/_shared/lpc.ts`.
  - **`LinhaLpcValida`** ganha `combustivel: Combustivel`.
  - **`criarSchemaLinhaLpc(periodo)`** recebe a linha com o `combustivel` já identificado e exige
    `unidadeEsperadaLpc(combustivel)`.
  - **`parseArquivoLpc`**:
    - filtra a RMR e os seis com `combustivelDoLpc`;
    - conta os outros produtos da RMR em `ignoradasNaRegiao: Record<string, number>`, pelo nome
      aparado e em maiúsculas;
    - devolve `porCombustivel: Record<Combustivel, number>`, com os seis presentes;
    - usa a chave de duplicidade `${cnpj}|${combustivel}|${dataColeta}`.
  - **Depende de**: T013.
- [X] T017 🔒 Implementar o T009 em `supabase/functions/_shared/schemas.ts`.
  - **`RevendedorAnp`** aceita `produtos` como `unknown` e valida à parte, com um schema Zod de
    array de `{ produto: string, qtdeBicos: number int ≥ 0 }`.
    - Se a validação falha → `combustiveis: []` e `produtosInvalidos: true`.
    - Se passa → `combustiveisDoCadastro(produtos)` e `produtosInvalidos: false`.
    - O registro nunca é rejeitado por causa de `produtos`.
  - **`PostoNormalizado`** ganha `combustiveis: Combustivel[]` e `produtosInvalidos: boolean`.
  - **Depende de**: T013 e T016 (o mesmo arquivo).
- [X] T018 [P] 🔒 Implementar o T010 em `supabase/functions/_shared/lote-precos.ts`.
  - `ColetaExistente` ganha `combustivel`, e a chave interna passa a ser
    `${cnpj}|${combustivel}|${data}`.
  - `decidirEdicao` recebe `existente: { status: StatusEdicao; combustiveis: readonly string[] }
    | null` e devolve `DecisaoEdicao = 'nova' | 'retomar' | 'completar' | 'ja_processada' |
    'fora_da_janela'`.
  - "Cobre os seis" é a lista conter todos os ids de `COMBUSTIVEIS`.
- [X] T019 [P] 🔒 Implementar o T011 em `supabase/functions/_shared/retrato-postos.ts`.
  - `mesmosDados` compara também `combustiveis`, elemento a elemento, na ordem fixa.
  - `PostoGravado` = `Omit<PostoNormalizado, 'localizacaoInvalida' | 'produtosInvalidos'> & {
    ativo }`.
- [X] T020 Criar `features/combustiveis/viewmodels/useCombustivel.ts` para o T012, no mesmo
  padrão do `features/tema/viewmodels/useTema.ts`.
  - **Estado**: `useSyncExternalStore`, com o snapshot do servidor `'gasolina_comum'`; a leitura
    passa por `resolverCombustivel`; a gravação tem `try/catch`.
  - **Avisar os outros hooks**: com um assinante em memória do módulo e o evento `storage`.
  - **Saída**: `{ combustivel, nome, opcoes, escolher, anuncio }`.
  - **Restrição (R7)**: a escolha não vai para a URL nem para nenhuma requisição.
  - **Depende de**: T014.

### Infraestrutura de ingestão 🔒

- [X] T021 🔒 Atualizar os testes da infraestrutura **antes** da implementação; eles devem falhar.
  - **`supabase/functions/_shared/infra/banco-em-memoria.ts`**: `precos` guarda o `produto`;
    `postos` e `edicoes_lpc` guardam `combustiveis`, com os mesmos defaults da migration T004; há
    o método novo `edicoesIncompletas()`.
  - **`infra/ingestao-precos.test.ts`**:
    - com `lpc-amostra-combustiveis.xlsx`, uma edição nova grava as linhas de cada combustível, e
      as `contagens` trazem `por_combustivel` e `ignoradas_na_regiao.GLP`;
    - a edição concluída fica com `combustiveis` = os seis;
    - **`completar`**: uma edição `concluida` com `{gasolina_comum}` e as coletas de gasolina
      comum já gravadas → `gravadas` = as linhas dos outros combustíveis, `ja_existentes` = as de
      gasolina comum, `combustiveis` vira os seis e a URL fica em `links_lpc`;
    - rodar de novo → `ja_processada`, sem gravar nada;
    - nenhuma coleta existente é alterada.
  - **`infra/sync-postos.test.ts`**:
    - os postos gravados têm `combustiveis`;
    - a resposta traz `produtos_invalidos`;
    - a segunda execução seguida dá `atualizados: 0`.
  - **`infra/sync-precos.test.ts`**: cada edição da resposta traz `por_combustivel` e
    `ignoradas_na_regiao`.
  - **Contagens que já existem**: os testes que usam `lpc-amostra.xlsx` mudam. Com o etanol e a
    aditivada válidos, as 6 linhas `rmr_etanol` e `rmr_gasolina_aditivada` passam a contar em
    `gravadas` ou em `sem_posto`, conforme o CNPJ esteja no banco em memória.
    - Ajustar cada número esperado conferindo a linha no `manifesto.json`, sem afrouxar a
      asserção.
- [X] T022 🔒 Atualizar `supabase/functions/_shared/infra/banco.ts`.
  - **Remover a constante `PRODUTO`**:
    - `coletasExistentes` seleciona `cnpj, produto, data_coleta, preco`, sem filtrar o produto, e
      devolve `combustivel`;
    - `gravarPrecos` recebe `combustivel` em cada `NovaColeta` e grava `produto: combustivel`.
  - **Edições**:
    - `buscarEdicao` seleciona `id, status, combustiveis`;
    - `concluirEdicao(id, contagens, em, combustiveis)` grava a lista;
    - método novo `edicoesIncompletas(): Promise<{ id: number; url: string; periodo: Periodo;
      combustiveis: string[] }[]>`, que lê as edições `status = 'concluida'` que não contêm
      todos os seis, com paginação de 1000 linhas.
  - **Postos**: `lerPostos` e `gravarPostos` leem e gravam `combustiveis`.
  - **Interface**: `BancoGasosinha` acompanha todas essas mudanças.
- [X] T023 🔒 Atualizar `supabase/functions/_shared/infra/ingestao-precos.ts`.
  - **`completar`**: segue o caminho de "nova/retomar", sem checar a janela. Classifica o lote,
    grava, chama `concluirEdicao` com `COMBUSTIVEIS` e registra a URL com o resultado
    `'concluida'`.
  - **`ContagensEdicao`**: ganha `por_combustivel` e `ignoradas_na_regiao`.
  - **Edição nova ou retomada**: conclui com os seis.
  - **Assinatura**: `ingerirArquivoLpc` mantém a de hoje.
  - **Depende de**: T016, T018 e T022.
- [X] T024 🔒 Atualizar `supabase/functions/_shared/infra/sync-postos.ts`.
  - As `contagens` e a resposta ganham `produtos_invalidos`, que é a quantidade de recebidos com
    `produtosInvalidos`.
  - **Depende de**: T017, T019 e T022.
- [X] T025 🔒 Acrescentar o modo `--completar` a `scripts/backfill-precos.ts`, conforme
  [contracts/edge-functions.md](./contracts/edge-functions.md).
  - **Argumentos**: `--completar` aceita `--dry-run` e recusa `--desde`, com erro claro.
  - **Fluxo**:
    1. Lê `banco.edicoesIncompletas()`.
    2. Baixa cada `url`, com 1 s de pausa.
    3. Com `--dry-run`, simula com `decidirEdicao` e `classificarLote`, sem gravar. Sem ele, usa
       `ingerirArquivoLpc`.
    4. Imprime uma tabela por semana com `situacao`, `gravadas`, `ja_existentes`, `rejeitadas`,
       `sem_posto` e um resumo de `por_combustivel`.
  - **Erros**: um arquivo com erro não derruba a carga. Ele é listado no fim, e o código de saída
    é 1.
  - **Cabeçalho**: atualizar o comentário com o uso novo.
  - **Sem `--completar`**: o comportamento atual continua, agora com os seis combustíveis.
  - **Depende de**: T023.

### No ambiente remoto 🙋 (fim da fase)

- [X] T026 🙋 Aplicar a migration A1 (T004), conforme o quickstart, seção 2.1.
  1. `npx supabase db push --remote --dry-run`. Só a T004 pode estar pendente.
  2. `npx supabase db push --remote`.
  3. Fazer as conferências do SQL da seção 2.
  4. Regenerar os tipos com `npx supabase gen types --remote --lang typescript >
     lib/supabase/tipos.ts`, pelo Git Bash, para sair em UTF-8 sem BOM.
  5. Rodar `npm run typecheck`.
  6. Confirmar que o site publicado continua funcionando.
  - **Registro (15/12/2026)**: aplicada com autorização. A restrição `precos_produto_check` foi
    confirmada antes; depois, ela lista os seis. Postos com lista: 0. Edições: 102, todas
    `{gasolina_comum}`. Coletas de `gasolina_comum`: **4.491** (a referência da FR-004 para a
    T029). `postos_na_area` e `detalhe_posto` continuam lá. Tipos regenerados com o CLI 3.6.0
    (também mudou o formato: `ComputedFields`, `lat`/`lng` como `never` nos inserts); typecheck
    e 491 testes verdes.
- [X] T027 🙋 Publicar e rodar o `sync-postos`, conforme o quickstart, seção 3.
  1. Fazer o deploy.
  2. Fazer duas chamadas seguidas. Na primeira, `atualizados ≈ 404` e `produtos_invalidos: 0`.
     Na segunda, `atualizados: 0`.
  3. Fazer as conferências do SQL. Os valores de referência são: diesel S10 ≈ 374, diesel S500 ≈
     2, etanol ≈ 400, aditivada ≈ 307, gasolina comum ≈ 396, GNV ≈ 108; sem gasolina comum ≈ 8;
     lista vazia ≈ 0.
  4. Registrar as contagens aqui.
  - **Registro (15/12/2026)**: publicado com autorização. As chamadas foram feitas pelo mesmo
    `net.http_post` do cron, com a URL e o segredo lidos do Vault (o segredo não sai do banco).
    - 1ª chamada: `200`, `lidos 1639`, `na_regiao 404`, `atualizados 404`, `produtos_invalidos
      0`, `localizacao_invalida 1`.
    - 2ª chamada: `200`, `atualizados 0`, `inalterados 404`.
    - Postos ativos por combustível: diesel S10 374 · diesel S500 2 · etanol 400 · aditivada
      307 · gasolina comum 396 · GNV 108. Sem gasolina comum: 8. Lista vazia: 0.
- [X] T028 🙋 Publicar o `sync-precos` e chamá-lo uma vez, conforme o quickstart, seção 4.
  - A resposta tem de ser `200`, com `edicoes: []` ou com a edição nova e `por_combustivel`
    preenchido.
  - Registrar a resposta aqui.
  - **Registro (15/12/2026)**: publicado com autorização e chamado uma vez pelo mesmo
    `net.http_post` do cron. Resposta `200`: `{"ok":true,"fonte":"precos","edicoes":[],
    "pendentes":0}`. O `sync-precos-diario` das 12:00 UTC já tinha rodado sem edição nova. A
    primeira edição gravada pelo código novo vai ser conferida na T076 (SC-007).
- [X] T029 🙋 Recarregar o histórico, conforme o quickstart, seção 4. São **duas autorizações
  separadas**.
  1. `--completar --dry-run`: conferir cerca de 57 semanas, `por_combustivel` nas faixas do
     quickstart e nenhum erro de download.
  2. `--completar`, longe das 12:00 UTC.
  3. Depois:
     - conferir que a contagem de `gasolina_comum` em `precos` é **a mesma de antes** (FR-004);
     - conferir que cada combustível tem cerca de 12 meses (SC-009);
     - rodar `--completar` de novo, que não pode achar nenhuma edição incompleta (SC-008).
  4. Registrar o resumo aqui.
  - **Simulação (15/12/2026)**, autorizada: 58 edições incompletas, todas `completaria`, nenhum
    erro de download, `rejeitadas` 0 em todas. `ja_existentes` = a gasolina comum de cada semana,
    e a soma dá **4.491**, a mesma contagem de `precos` (nenhuma gasolina comum nova). Gravaria
    12.368 coletas. Médias por semana: aditivada 59,8 · etanol 72,9 · S10 56,2 · S500 0,3 (até 4)
    · GNV 24,1. GLP ignorado na RMR: 3.279.
    - Única semana fora da faixa: 01–07/02/2026, com GNV 0. O próprio arquivo da ANP tem só 56
      linhas de GNV no país (343 na semana seguinte) e nenhuma na RMR; o parser não rejeitou nem
      ignorou GNV. A semana fica sem preço de GNV, sem valor inventado (Princípio I).
    - Antes da carga real, conferido: `postos_na_area` e `detalhe_posto` filtram
      `produto = 'gasolina_comum'`, e o site não lê `precos` direto; o front da 001 não muda.
  - **Carga (15/12/2026, 18:27 UTC)**, autorizada: 58 edições `concluida`, 12.368 gravadas,
    4.491 `ja_existentes`, 0 rejeitadas, nenhum erro.
    - FR-004: `gasolina_comum` em `precos` continua **4.491**; total 16.859 = 4.491 + 12.368.
    - SC-009: de 03/11/2025 a 11/12/2026 em cada combustível (58 semanas; GNV 57, sem a de
      01–07/02/2026; S500 em 10 semanas, 17 coletas). Edições: 58 `concluida` com os seis e 44
      `fora_da_janela`.
    - SC-008: o segundo `--completar` achou "nenhuma edição incompleta".
    - O `detalhe_posto` publicado devolve só gasolina comum (posto 01457180000106: 49 coletas,
      as 49 de gasolina comum, embora tenha cinco combustíveis no banco).
    - Corrigido no script: `process.exit()` abortava o Node no Windows (assert do libuv) e
      trocava o código de saída por 127; agora usa `process.exitCode`.

**Checkpoint**: `npm run typecheck`, `npm run lint` e `npm test` verdes. Em produção, os seis
combustíveis estão sendo gravados, os postos têm a lista de combustíveis, o histórico está
completo e o site da 001 continua igual. O usuário commita a fase.

---

## Phase 3: User Story 1 — Ver todos os combustíveis no detalhe do posto (Priority: P1) 🎯 MVP

**Goal**: ao abrir um posto, a pessoa vê cada combustível que ele vende, com preço, data, idade,
fonte, variação e histórico próprios, ou "sem preço". O GNV aparece por m³.

**Independent Test**: com os dados da Fase 2 carregados, abrir o detalhe de três postos:
- um que vende vários combustíveis e tem coletas;
- um que vende combustíveis sem coleta;
- um que vende só um combustível.

Conferir os cenários 1 a 7 da US1 na spec, sem usar o seletor do mapa (quickstart, seção 5,
"Detalhe").

### Tests for User Story 1 (escrever primeiro; devem falhar) ⚠️

- [X] T030 [P] [US1] Atualizar `features/postos/services/detalhe-rpc.test.ts` para o JSON novo
  ([contracts/supabase-rpc.md](./contracts/supabase-rpc.md)).
  - **Com `combustiveis` e `historicos`**: vira `DetalhePostoDados` com `combustiveisCadastro` e
    `historicos` por combustível, em milésimos e da coleta mais recente para a mais antiga.
  - **Chaves fora dos seis**: em `historicos`, são ignoradas; em `combustiveis`, são descartadas.
  - **`coletas` presente**: é ignorada, sem erro.
  - **Coleta com preço inválido**: lança erro.
  - **`historicos` ausente**: vira `{}`.
  - **JSON `null`**: devolve `null`.
- [X] T031 [P] [US1] Atualizar `features/postos/domain/detalhe.test.ts` para
  `montarDetalheVM(dados, hoje, escolhido: Combustivel)`.
  - **Tabela, cenário 1 da spec**: o cadastro tem `gasolina_comum`, `etanol` e `diesel_s10`, e há
    coletas de gasolina comum (R$ 6,59 em 20/10/2026) e de etanol (R$ 4,59 em 20/10/2026). As
    `combustiveis` saem nesta ordem: gasolina comum com "R$ 6,59", data, idade e fonte; etanol
    com "R$ 4,59"; diesel S10 `semPreco: true`.
  - **Variação**: a do etanol, com R$ 4,49 em 13/10 e R$ 4,59 em 20/10, é "+R$ 0,10 (+2,2%) desde
    13/10/2026", calculada só com o etanol (cenário 2).
  - **GNV**: sem cadastro e sem coleta → não aparece (cenário 3).
    - Com coleta de R$ 4,99 → `preco: 'R$ 4,99/m³'` e `precoAcessivel: 'R$ 4,99 por metro cúbico'`
      na linha da tabela, e "R$ 4,99/m³" no histórico (cenário 4).
    - Com R$ 4,89 em 13/10 e R$ 4,99 em 20/10, a `variacao.texto` é "+R$ 0,10/m³ (+2,0%) desde
      13/10/2026", e a `variacao.acessivel` diz "por metro cúbico" (R9).
    - Os combustíveis por litro têm `precoAcessivel` igual ao `preco`.
  - **Coleta prevalece**: uma coleta de GNV sem GNV no cadastro → o GNV aparece.
  - **Coleta antiga**: a de etanol com mais de 28 dias → `idadeAntiga: true` (cenário 6).
  - **Ordem fixa**: as linhas seguem a ordem fixa mesmo com os dados fora de ordem.
  - **Foco** (FR-012 e R6):
    - `escolhido: 'etanol'` → `emFoco.nome === 'Etanol'`, e os campos do destaque e o
      `textoReacao` falam do etanol;
    - `escolhido: 'gnv'` num posto sem GNV → o foco é o primeiro combustível que ele vende;
    - um posto sem nenhum dos seis e sem coleta → `combustiveis: []`, `semCombustivel: 'O
      cadastro da ANP não lista nenhum dos seis combustíveis para este posto.'`, sem destaque de
      preço.
  - **`historicos`**: só os combustíveis com coleta, na ordem fixa, cada um com `historico`,
    `grafico` e `variacoesColetas` (formas da 001). O gráfico do GNV usa rótulos com "/m³".
  - **`montarMetadadosPosto(dados)`**:
    - com coletas de gasolina comum e de etanol → "Gasolina comum R$ 6,59 (20/10/2026) · Etanol R$
      4,59 (20/10/2026) · ANP";
    - sem coleta → "Sem preço coletado".
- [X] T032 [P] [US1] Atualizar `features/gasosinha/domain/reacao.test.ts` para
  `textoReacao(reacao, variacao, temPreco, combustivel: InfoCombustivel)`.
  - "Etanol subiu R$ 0,10 (+2,2%) desde 13/10/2026".
  - "Gasolina comum caiu R$ 0,20 (−3,0%) desde …".
  - O GNV usa a unidade: "GNV subiu R$ 0,10/m³ (+2,1%) desde …".
  - A coleta estável dá "Mesmo preço da coleta de …".
  - Sem coleta anterior e sem preço, os textos da 001 não mudam.
  - Ajuste os testes existentes que esperam o texto antigo.
- [X] T033 [P] [US1] Escrever `components/posto/TabelaCombustiveis.test.tsx`.
  - **Estrutura**: é uma `table` com a legenda "Preços por combustível" e os cabeçalhos
    Combustível, Preço, Coleta e Variação.
  - **Linhas**: uma por item, na ordem recebida; "sem preço" aparece como texto.
  - **Fonte**: a sigla "ANP" é visível, e o nome completo fica em `sr-only`.
  - **Coleta antiga**: tem o texto "coleta antiga".
  - **Linha em foco**: tem "em foco" em `sr-only` e uma classe de destaque.
  - **GNV**: a linha mostra "R$ 4,99/m³" num elemento `aria-hidden` e tem o `precoAcessivel`
    ("R$ 4,99 por metro cúbico") em `sr-only`. Com a variação, vale o mesmo, com o
    `variacao.acessivel`. Conferir com `getByRole('cell', { name: /por metro cúbico/ })`.
  - **Restrição**: o componente não formata nada; só usa os textos do VM.
- [X] T034 [P] [US1] Atualizar `components/posto/DetalhePosto.test.tsx`.
  - O destaque mostra o nome do combustível em foco.
  - A `TabelaCombustiveis` é renderizada.
  - O histórico tem abas, uma por combustível com coleta (`Tabs`), e trocar de aba troca a lista.
  - Com `semCombustivel`, mostra o texto, sem preço em destaque.
  - O texto de "sem preço" cita o combustível em foco.
- [X] T035 [P] [US1] Escrever `features/postos/viewmodels/useAbaHistorico.test.tsx` para
  `useAbaHistorico(cnpj, opcoes: Combustivel[], emFoco: Combustivel)`.
  - **Aba inicial**: a do `emFoco`, se ele está em `opcoes`; senão, a primeira das `opcoes`. Sem
    opções, `null`.
  - **`escolher(c)`**: troca a aba.
  - **Recomeço**: ao mudar o `cnpj`, a aba volta à inicial.
  - **Paginação**: o `useHistoricoPaginado` passa a receber a chave `${cnpj}:${aba}`, e a
    paginação recomeça ao trocar de aba. Atualize o teste dele, se houver.

### Implementation for User Story 1

- [X] T036 🔒 [US1] Criar `supabase/migrations/20261215120100_rpc_detalhe_combustiveis.sql`
  (migration A2).
  - **`create or replace function public.detalhe_posto(p_cnpj text)`**: mesmo retorno `json`,
    `stable`, `security invoker` e `search_path`. O JSON acrescenta:
    - `'combustiveis', p.combustiveis`;
    - `'historicos'`: um `json_object_agg` por `produto` do `json_agg` das coletas (`data`,
      `preco` e `fonte`), da mais recente para a mais antiga, com `'{}'::json` sem coletas.
  - **`'coletas'`** (só gasolina comum) fica **igual**, até a migration B.
  - **Grants**: refazer `comment on function` e manter o `grant execute` para `anon` e
    `authenticated`.
- [X] T037 🙋 [US1] Aplicar a migration A2 (T036), conforme o quickstart, seção 2.2.
  1. `npx supabase db push --remote --dry-run` e depois `--remote`.
  2. Regenerar `lib/supabase/tipos.ts`, como no T026.
  3. No SQL Editor, conferir num posto com várias coletas que
     `select detalhe_posto('<cnpj>')::jsonb -> 'historicos'` tem uma chave por combustível
     coletado.
  4. Conferir que o site publicado continua abrindo o detalhe.
  - **Registro (16/12/2026)**: o usuário aplicou a A2 à mão, no SQL Editor, em vez do `db push`.
    - Por isso a `20261215120100` **não consta** no histórico remoto (`supabase migration list`
      a mostra só local). Falta um `npx supabase migration repair --status applied
      20261215120100 --remote`, senão o próximo `db push` a roda de novo (é um `create or
      replace`, então só repete o mesmo efeito).
    - Conferências com `supabase db query --remote --read-only`: no posto com mais combustíveis
      coletados, `historicos` tem as seis chaves (inclusive `diesel_s500`, fora do cadastro dele),
      `combustiveis` vem do cadastro e `? 'coletas'` continua `true`. A função segue `stable`,
      `security invoker`, `search_path=public, extensions`, com o comentário novo e `execute` para
      `anon` e `authenticated`.
    - Tipos regenerados com o CLI 3.6.0: nenhuma diferença (o retorno continua `json`).
    - Site publicado: o detalhe abre com status 200 e a descrição da 001.
- [X] T038 [US1] Implementar o T030.
  - **Tipos**: `DetalhePostoDados` em `features/postos/domain/detalhe.ts` troca `coletas` por
    `combustiveisCadastro: Combustivel[]` e `historicos: Partial<Record<Combustivel, Coleta[]>>`,
    conforme o data-model.
  - **Leitura**: `features/postos/services/detalhe-rpc.ts` valida o JSON novo com Zod e ignora a
    chave antiga `coletas`.
  - **Comentário de `Coleta`** em `features/postos/domain/tipos.ts`: "uma coleta de um
    combustível".
- [X] T039 [US1] Implementar o T032 em `features/gasosinha/domain/reacao.ts`.
  - O nome do combustível vai no começo da frase, sem artigo.
  - A diferença usa `formatarPreco(…, unidade)`.
- [X] T040 [US1] Implementar o T031 em `features/postos/domain/detalhe.ts`.
  - **`montarDetalheVM(dados, hoje, escolhido)`**:
    - usa uma função interna `vendeNoDetalhe(dados, c)`, que é o cadastro **ou** um histórico não
      vazio (R3);
    - monta `combustiveis`, `historicos`, `emFoco`, `semCombustivel` e os campos da 001 para o
      foco.
  - **Unidade**: vem de `infoCombustivel(c).unidade`.
  - **Variação**: a de cada linha usa `calcularVariacao` só com o histórico daquele combustível.
  - **Metadados**: `montarMetadadosPosto` segue o R6.
  - **Cópia proibida**: nenhum preço é copiado de outro combustível (FR-006).
  - **Depende de**: T038 e T039.
- [X] T041 [US1] Atualizar os viewmodels do detalhe.
  - **`features/postos/viewmodels/useDetalhePosto.ts`**: lê `useCombustivel().combustivel` e
    passa como `escolhido` ao `montarDetalheVM`. A chave e a consulta não mudam.
  - **`features/postos/viewmodels/useAbaHistorico.ts`**: criar para o T035.
  - **`features/postos/viewmodels/useHistoricoPaginado.ts`**: recebe a chave
    `${cnpj}:${combustivel}`.
  - **Depende de**: T020 e T040.
- [X] T042 [P] [US1] Criar `components/posto/TabelaCombustiveis.tsx` para o T033.
  - Mobile-first: em 320 px, as colunas Coleta e Variação quebram em duas linhas dentro da
    célula, sem rolagem horizontal da página.
  - No GNV, o texto visível fica `aria-hidden`, e o `sr-only` traz o `precoAcessivel` e o
    `variacao.acessivel` (R9).
  - Contraste AA.
  - Só renderiza.
- [X] T043 [US1] Atualizar `components/posto/DetalhePosto.tsx` e
  `components/posto/PainelDetalhe.tsx` para o T034.
  - **Destaque**: mostra o nome do combustível em foco.
  - **Ordem**: depois vêm a `TabelaCombustiveis` e o histórico em `Tabs`
    (`components/ui/tabs.tsx`). Cada aba reaproveita `GraficoHistorico`, `GradeVariacoes` e
    `HistoricoPrecos`.
  - **Hooks**: o `PainelDetalhe` chama `useAbaHistorico` e passa a aba e o `escolher` ao
    `DetalhePosto`.
  - **Texto de "sem preço"**: deixa de citar a gasolina comum fixa e passa a citar o combustível
    em foco ("A ANP ainda não coletou o preço de etanol neste posto.", com o `nomeEmFrase`).
  - **Depende de**: T041 e T042.
- [X] T044 [US1] Atualizar `app/postos/[cnpj]/page.tsx`.
  - Leia antes `node_modules/next/dist/docs/app/getting-started/metadata-and-og-images.md` (no
    Next 16.5 a pasta das docs perdeu os prefixos numéricos).
  - O `generateMetadata` usa o `montarMetadadosPosto` novo, chamado em
    `features/postos/viewmodels/detalhe-posto.server.ts`. Esse arquivo também lê o detalhe pelo
    serviço do T038, sem a chave `coletas`.
  - No servidor, o detalhe é renderizado com o foco `gasolina_comum`, pelo snapshot do servidor
    do `useCombustivel`. Confira no `npm run build` que não há erro de hidratação nem de
    pré-render (as Cache Components não leem `localStorage` no servidor).
  - **Registro (16/12/2026)**: nada a mudar na página nem no `detalhe-posto.server.ts`: os dois já
    passavam pelo `lerDetalheRpc` e pelo `montarMetadadosPosto` novos desde o T038/T040. O
    `npm run build` passou: 412 páginas, sem erro de pré-render nem de hidratação. A descrição do
    posto com os seis combustíveis sai "Gasolina comum R$ 6,69 (03/09/2026) · … · GNV R$ 4,79/m³
    (03/09/2026) · ANP".
    - Achado fora do escopo: o HTML estático de `/postos/[cnpj]` traz só o fallback "Carregando
      posto…"; o detalhe vem no payload RSC. O site publicado da 001 faz o mesmo, então não é
      regressão da fase, mas contraria o "nome e preço no HTML" da FR-013 da 001. Corrigido em
      17/12/2026 no D12 da 001.
- [X] T045 [US1] Validar a US1.
  1. Rodar `npm run typecheck`, `npm run lint` e `npm test`.
  2. Rodar `npm run dev` com o banco da Fase 2 e seguir o quickstart, seção 5, "Detalhe": os
     cenários 1 a 7, inclusive o 7, de leitor de tela, com o NVDA ou o leitor do sistema.
  3. Rodar `npm run build`.
  - **Registro (16/12/2026)**: passos 1 e 3 feitos (typecheck, lint, 537 testes e build verdes).
    O passo 2 foi feito em parte, sem navegador (a extensão do Chrome estava desconectada): um
    script rodou RPC de produção → `lerDetalheRpc` → `montarDetalheVM` → `DetalhePosto`
    renderizado, em três postos, e o dev serviu as três páginas com 200 e sem erro.
    - `34058185000107` (seis coletados): seis linhas na ordem fixa; o diesel S500 aparece só pela
      coleta (cenário 1); variações por combustível (2); GNV "R$ 4,79/m³", "R$ 4,79 por metro
      cúbico" e "+R$ 0,10/m³ (+2,1%) desde 01/07/2026" (4); coletas de 03/09 com "coleta antiga"
      (6); a aba Diesel S10 lista só as 30 coletas de diesel S10, da mais recente para a mais
      antiga (5); foco em etanol e GNV muda o destaque e o Gasosinha.
    - `09798307000316` (vende etanol sem coleta): etanol "sem preço"; com foco no etanol, "A ANP
      ainda não coletou o preço de etanol neste posto."
    - `21565763000150` (só aditivada, sem coleta): uma linha "sem preço", sem abas; com foco na
      gasolina comum ou no GNV, o foco cai na gasolina aditivada (cenário 3).
    - **Falta, com o usuário**: olhar a tela no navegador (inclusive 320 px, T042) e o cenário 7
      com o NVDA.
  - **Ajuste (16/12/2026), pedido do usuário ao ver a tela**: três problemas, aplicados na hora,
    com testes antes. Conferido no Chrome headless em 320 px, 360 px e no cartão de 336 px do
    computador, com o cartão sem rolagem lateral (`scrollWidth` igual a `clientWidth`).
    - **Cartão rolando para o lado**: em 360 px, a `TabelaCombustiveis` de quatro colunas ficava
      com 377 px num espaço de 320 px. Agora cada combustível é um bloco de duas colunas, com nome
      e preço em cima e coleta (data · ANP e idade) e variação embaixo. Os cabeçalhos ficam
      `sr-only`, e os papéis ARIA (`table`, `rowgroup`, `row`, `columnheader`, `rowheader`, `cell`)
      ficam explícitos, porque o CSS troca o `display` da tabela.
    - **Abas sobrepostas**: o `TabsList` herdava do shadcn um `h-8` preso ao seletor
      `group-data-horizontal/tabs:`, que o `h-auto` não vencia, e a segunda linha de chips cobria
      a contagem e o gráfico. Agora, no celular, os chips ficam numa faixa só, que rola dentro dela
      com as pontas esmaecidas e mantém o chip aberto à vista. No computador, os chips quebram
      linha com a altura certa.
    - **Gráfico "dinâmico"**: a troca de aba já trocava o gráfico, mas sem transição. Agora a
      linha se desenha e os pontos surgem a cada aba aberta (`animate-grafico-*` no
      `globals.css`), e o painel entra com fade. Nada anima com `prefers-reduced-motion`.
    - Typecheck, lint, 545 testes e build verdes.
  - **Fechamento (16/12/2026)**: o usuário viu a tela com os ajustes e aprovou ("perfeito"). O
    cenário 7 com o NVDA não foi relatado e fica para o T077, que confere o leitor de tela nas
    telas novas.

**Checkpoint**: a US1 funciona sozinha. O mapa ainda é o da 001 (gasolina comum), e o detalhe
mostra todos os combustíveis.
- O usuário commita a fase, **sem o push**: a US1 só vai ao ar junto com a US2 (convenção
  "Publicação", análise C1).
- Até lá, o front publicado continua sendo o da 001.

---

## Phase 4: User Story 2 — Escolher o combustível no mapa (Priority: P2) 🎯 MVP (publicada com a US1)

**Goal**: a pessoa escolhe um dos seis combustíveis. O mapa, a lista, a régua e o "mais barato"
passam a usar só ele e mostram só os postos que o vendem. A escolha fica lembrada no aparelho.

**Independent Test**: no mapa, trocar entre os seis combustíveis e conferir:
- os marcadores, a lista, a régua e o "mais barato";
- que os postos que não vendem o combustível somem;
- que a troca não faz requisição;
- que a escolha continua depois de fechar e reabrir.

O roteiro é o quickstart, seção 5, "Seletor".

### Tests for User Story 2 (escrever primeiro; devem falhar) ⚠️

- [X] T046 [P] [US2] Escrever `features/postos/domain/combustivel-do-posto.test.ts`.
  - **`vendeCombustivel(posto, c)`**:
    - verdadeiro pelo cadastro;
    - verdadeiro por haver coleta, mesmo sem o cadastro;
    - falso sem os dois.
  - **`postosDoCombustivel(postos, c)`**:
    - devolve só os postos que vendem, com `combustivel: c`, `coletaAtual` e `coletaAnterior`
      **daquele** combustível;
    - um posto que vende sem coleta → sem `coletaAtual` ("sem preço");
    - o posto com etanol a R$ 4,59 e gasolina a R$ 6,59, na visão do etanol → `coletaAtual` de
      4590, e nunca 6590 (FR-006);
    - na visão `gasolina_comum`, o posto com o cadastro `['etanol', 'diesel_s10']` e sem coleta
      de gasolina **não** aparece (cenário 7 da US2 e FR-015);
    - o mesmo posto aparece na visão `etanol`;
    - um posto sem nenhum dos seis → não aparece em nenhuma visão;
    - a ordem de entrada é mantida.
- [X] T047 [P] [US2] Atualizar `features/postos/services/linha-postos.test.ts` para a linha do RPC
  `postos_com_combustiveis_na_area`.
  - **Linha completa**: `combustiveis` e `coletas` com duas entradas viram
    `PostoComCombustiveis`, com `coletas.etanol.atual` e `anterior` em milésimos.
  - **Entradas descartadas** (o combustível fica sem coleta):
    - uma entrada sem `fonte`;
    - uma entrada com preço inválido;
    - uma chave fora dos seis.
  - **`preco_anterior: null`**: vira só `atual`.
  - **`coletas` nulo ou `{}`**: vira `{}`.
  - **Linha sem CNPJ, nome ou coordenada**: vira `null`, como na 001.
- [X] T048 [P] [US2] Atualizar `features/postos/domain/rotulos.test.ts` e
  `features/postos/viewmodels/montar-vm.test.ts`.
  - **`PostoNoMapa.combustivel`**: todas as fábricas de posto dos testes ganham `combustivel:
    'gasolina_comum'`, e os textos da 001 continuam iguais.
  - **`nomeAcessivelMarcador`**:
    - no etanol → "…, etanol R$ 4,59 há 3 d, coletado em 20/10/2026";
    - no GNV → "…, GNV R$ 4,89 por metro cúbico há 2 d, coletado em …";
    - o "mais barato da área" continua no fim.
  - **`partesRotuloMarcador`** no GNV → `preco: 'R$ 4,89/m³'`.
  - **`montarGruposLista` e `montarRegua`** no GNV:
    - o `preco` do item, o `menor` e o `maior` da régua levam "/m³";
    - a `diferenca` curta não leva;
    - o `acessivel` de `acimaDoMaisBarato` diz "por metro cúbico";
    - o texto completo da variação usa `formatarVariacao(…, { unidade: 'm3' })`.
  - **`montarMarcadores` com um `selecionado` fora da lista** (o posto aberto não vende o
    combustível escolhido): nenhum marcador sai marcado, nenhum marcador é criado para ele, e
    nada lança.
- [X] T049 [P] [US2] Atualizar `features/postos/viewmodels/useListaPostos.test.tsx` para
  `useListaPostos(postos, hoje, { combustivel, totalNaArea })`.
  - O `subtitulo` é "Área visível do mapa · Etanol".
  - Com 0 postos e `totalNaArea: 0` → `vazia: true`, `textoVazia: 'Nenhum posto nesta área'`.
  - Com 0 postos e `totalNaArea: 5` no GNV → `textoVazia: 'Nenhum posto desta área vende GNV'`.
  - Os grupos e a régua continuam como na 001.
- [X] T050 [P] [US2] Escrever `components/combustivel/SeletorCombustivel.test.tsx`.
  - **Estrutura**: há um `radiogroup` com o nome "Combustível" e seis `radio` com os nomes do
    FR-022, na ordem fixa; o escolhido está `checked`.
  - **Teclado**: a seta para a direita move a escolha e chama `onEscolher('gasolina_aditivada')`.
  - **Clique**: clicar em "GNV" chama `onEscolher('gnv')`.
  - **Foco**: fica visível.
  - **`AnuncioCombustivel`**: renderiza o texto num elemento `aria-live="polite"`.
  - **`FolhaCombustivel`**:
    - com `aberta`, tem um diálogo com o título "Escolher combustível";
    - Esc chama `onFechar`.
  - **Registro (16/12/2026)**: no teste do teclado, a seta fica pressionada até a escolha
    (`{ArrowRight>}`), porque o Radix move o foco num `setTimeout` e só escolhe se a tecla ainda
    estiver descida, como num teclado de verdade. Os 33 testes novos da fase (T046–T052)
    falharam antes da implementação, e as suítes de `combustivel-do-posto` e do seletor
    falharam por faltar o módulo.
- [X] T051 [P] [US2] Atualizar `components/lista/PilulaLista.test.tsx`.
  - **`PilulaCelular`**:
    - mostra o combustível;
    - tem o botão com o nome acessível "Combustível: Etanol. Trocar", que chama
      `onTrocarCombustivel`;
    - em 320 px, o nome aparece inteiro.
  - **`PilulaLista`**: mostra "Etanol" junto do título.
  - Os casos de carregando, vazio e erro da 001 continuam passando.
- [X] T052 [P] [US2] Atualizar `components/lista/ListaPostos.test.tsx`.
  - O slot `seletor` é renderizado no cabeçalho.
  - O subtítulo vem da prop, e não está mais fixo em "gasolina comum".
  - A lista vazia mostra o `textoVazia` com "Ver a região inteira".

### Implementation for User Story 2

- [X] T053 🔒 [US2] Criar `supabase/migrations/20261215120200_rpc_postos_com_combustiveis.sql`
  (migration A3), com a função `public.postos_com_combustiveis_na_area(oeste, sul, leste, norte double precision)`,
  conforme o contrato.
  - **Base**: a mesma CTE `area`, com o arredondamento para fora em `numeric`, o recorte da RMR
    `[-35.32, -8.66, -34.74, -7.40]` e a área inválida, que não devolve nada. Também os mesmos
    filtros `ativo` e `localizacao is not null`, a ordem por `cnpj`, `stable`, `security invoker`
    e `search_path`.
  - **Colunas**: `combustiveis text[]`, que é `p.combustiveis`, e `coletas json`.
  - **`coletas`**: um `json_object_agg` por produto com `preco_atual`, `data_atual`, `fonte`,
    `preco_anterior` e `data_anterior`, tirados das duas coletas mais recentes de **cada**
    produto. Pode ser uma lateral com `row_number() over (partition by produto order by
    data_coleta desc) <= 2`, que usa o índice único de `precos`. Sem coletas, devolve `'{}'::json`.
  - **O que não muda**: o `postos_na_area` antigo fica **intocado** até a migration B.
  - **Grants**: `comment on function` e `grant execute` para `anon` e `authenticated`.
  - **Registro (16/12/2026)**: criada; aguarda a revisão humana (🔒) antes do T054.
    - Em vez de um `row_number() over (partition by produto …)` sobre todas as coletas do posto,
      a lateral percorre os seis produtos (`unnest`) e, para cada um, lê as duas coletas mais
      recentes com `order by data_coleta desc limit 2`, como o `postos_na_area` da 001. Assim o
      índice único `(cnpj, produto, data_coleta)` é lido de trás para a frente, em 6 buscas curtas
      por posto, sem ler o histórico completo que a Fase 2 carregou.
    - `lib/supabase/tipos.ts` ganhou à mão a entrada do RPC, no formato do `gen types`, para o
      typecheck passar antes do T054; o passo 2 do T054 regenera o arquivo e confere que não há
      diferença.
- [X] T054 🙋 [US2] Aplicar a migration A3 (T053), conforme o quickstart, seção 2.3.
  1. `db push --dry-run` e depois `--remote`.
  2. Regenerar `lib/supabase/tipos.ts`.
  3. No SQL Editor, `select count(*) from postos_com_combustiveis_na_area(-35.32, -8.66, -34.74,
     -7.40)`, que tem de dar cerca de 403 (postos ativos com localização).
  4. Medir o tamanho da resposta pela API pública, com a chave publishable. É um `curl.exe -s
     -o NUL -w "%{size_download}"` com `Accept-Encoding: gzip` e sem, em
     `/rest/v1/rpc/postos_com_combustiveis_na_area`.
  5. Registrar o tamanho aqui e comparar com a estimativa do R5 (cerca de 230 KB sem compressão).
  - **Registro (17/12/2026)**: o usuário revisou a A3 e a aplicou à mão no SQL Editor, como a A2, em
    vez do `db push`.
    - Conferências com `supabase db query --remote --read-only`: o corpo da função no banco é igual
      ao do arquivo; ela é `stable`, `security invoker`, com `search_path=public, extensions`, o
      comentário novo e `execute` para `anon` e `authenticated`; o `postos_na_area` continua lá.
    - Com autorização do usuário, `npx supabase migration repair --status applied 20261215120100
      20261215120200 --remote --yes` registrou a A2 e a A3 no histórico remoto (o CLI 3.6.0 pede o
      `--yes` no modo agente). O `migration list` mostra as duas dos dois lados.
    - Tipos regenerados: nenhuma diferença da entrada escrita à mão no T053.
    - Na RMR inteira, a função devolve 403 postos, os mesmos 403 do `postos_na_area` e dos postos
      ativos com localização. Deles, 277 não têm coleta nenhuma, e 8 não têm gasolina comum nem no
      cadastro nem nas coletas.
    - **Tamanho** pela API pública, com a chave publishable: 191.898 bytes sem compressão (abaixo
      dos cerca de 230 KB do R5) e 22.345 bytes com gzip. O `postos_na_area` da 001 dá 107.158 e
      15.838 bytes.
    - **Tempo** de três chamadas com gzip: 0,26 s a 0,30 s, contra 0,21 s a 0,29 s do
      `postos_na_area`.
- [X] T055 [US2] Atualizar os tipos em `features/postos/domain/tipos.ts`.
  - `PostoNoMapa` ganha `combustivel: Combustivel`, obrigatório.
  - Novo `PostoComCombustiveis`, conforme o data-model.
  - **Atualizar os testes existentes** que montam `PostoNoMapa`, achando-os com `grep -rln
    "coletaAtual\|PostoNoMapa" features components`, para passarem `combustivel:
    'gasolina_comum'`. Os testes da 001 continuam verdes sem mudar o que esperam.
- [X] T056 [US2] Criar `features/postos/domain/combustivel-do-posto.ts` para o T046.
  - Contém `vendeCombustivel` e `postosDoCombustivel`.
  - Puro e sem I/O.
  - **Depende de**: T014 e T055.
- [X] T057 [US2] Implementar o T047 em `features/postos/services/linha-postos.ts`, com a
  `LinhaPostosComCombustiveis` e a `linhaParaPostoComCombustiveis`.
  - **`features/postos/services/postos.service.ts`**: `buscarPostosNaArea` passa a chamar
    `postos_com_combustiveis_na_area` e devolve `PostoComCombustiveis[]`.
  - **`features/postos/viewmodels/chaves.ts`**: a chave fica
    `['postos-com-combustiveis', ...bbox]`.
  - **Registro (16/12/2026)**: a `LinhaPostosNaArea` e a `linhaParaPosto` da 001 saíram, porque
    nada mais chama o `postos_na_area`. Uma data fora de `AAAA-MM-DD` também descarta a entrada
    (o `formatarData` lançaria erro).
- [X] T058 [US2] Implementar o T048 em `features/postos/domain/rotulos.ts` e
  `features/postos/viewmodels/montar-vm.ts`.
  - A unidade e o `nomeEmFrase` vêm de `infoCombustivel(posto.combustivel)`.
  - Na régua, vêm do primeiro posto, porque todos são do mesmo combustível.
  - Nada mais muda na ordenação, no agrupamento e no "mais barato".
  - **Registro (16/12/2026)**: os textos para leitores de tela usam "por metro cúbico", como o R9
    pede, e não o "/m³" visível: o `acessivel` da variação usa `formatarVariacao(…, { unidade,
    acessivel: true })`, e a `descricao` da régua usa `formatarPrecoAcessivel` no menor e no
    maior. O item da lista ganhou `precoAcessivel`, para a `LinhaPosto` repetir o padrão do
    detalhe (visível `aria-hidden` e o texto falado em `sr-only`).
- [X] T059 [US2] Atualizar `features/postos/viewmodels/usePostosNaArea.ts`.
  - **Antes de qualquer outro cálculo**: lê `useCombustivel()` e aplica
    `postosDoCombustivel(dados, combustivel)` dentro de um `useMemo`.
  - **`totalNaArea`**: expõe a contagem dos postos visíveis antes do filtro.
  - **Troca de combustível**: não refaz a consulta, porque a chave continua sendo só a área.
  - **Posto selecionado que não vende o escolhido**:
    - o marcador dele sai do mapa, e o `selecionado` não força a volta dele;
    - nada fecha o painel do detalhe, porque a troca não muda a URL;
    - o destaque do detalhe passa ao primeiro combustível que o posto vende, como o T031 já
      testa;
    - o T048 testa o caso no `montarMarcadores`.
  - **Marca de desempenho**: em `components/mapa/MapaPostos.tsx`, gravar
    `performance.mark('gasosinha:marcadores-do-combustivel')` quando os marcadores de um
    combustível recém-escolhido estiverem na tela (efeito depois da pintura), sem afetar a marca
    `gasosinha:marcadores-na-tela` da 001.
  - **Depende de**: T020, T056 e T057.
  - **Registro (16/12/2026)**: a marca é gravada num `setTimeout` dentro de um
    `requestAnimationFrame`, depois da pintura, porque a escolha é um clique, e o React roda os
    efeitos de eventos discretos antes de pintar.
- [X] T060 [US2] Implementar o T049 em `features/postos/viewmodels/useListaPostos.ts`, com o
  `subtitulo` e o `textoVazia`.
  - **Registro (16/12/2026)**: a chave da paginação ganhou o combustível, para a lista voltar à
    primeira página ao trocar de combustível mesmo quando o conjunto de postos é o mesmo.
- [X] T061 [P] [US2] Criar, para o T050:
  - `components/combustivel/SeletorCombustivel.tsx`, sobre `components/ui/radio-group.tsx`. São
    chips com o ícone de marcação no escolhido e alvos de pelo menos 44 px no celular. Quebram em
    linhas e nunca cortam o nome (FR-022).
  - `components/combustivel/AnuncioCombustivel.tsx`.
  - `components/combustivel/FolhaCombustivel.tsx`, com o `Drawer` do `vaul`, como a
    `FolhaLista`.
  - Os três só renderizam.
- [X] T062 [US2] Implementar o T051 e o T052.
  - **`components/lista/ListaPostos.tsx`**: o slot `seletor`, o `subtitulo` da prop e o
    `textoVazia`.
  - **`components/lista/PilulaLista.tsx`**:
    - a `PilulaLista` mostra o combustível;
    - a `PilulaCelular` ganha o botão do combustível e quebra em duas linhas em 320 px, se
      preciso.
  - **`components/mapa/BarraApp.tsx`**: a variante `celular` deixa de ter "Gasolina comum" fixo e
    recebe o nome do combustível por prop.
  - **Registro (16/12/2026)**, mobile first:
    - **`PilulaCelular`**: abaixo de 640 px, são sempre duas linhas, e não só em 320 px. Na
      primeira, o botão do combustível, com a largura toda; na segunda, a lista e a busca. Mesmo em
      360 px, "Gasolina comum" e "403 postos · Ver lista" não cabem numa linha, e duas linhas fixas
      evitam que a barra mude de altura (e o enquadramento do mapa) conforme o nome do
      combustível. Abaixo de 360 px, o botão mostra só a seta, sem a palavra "Trocar", para
      "Gasolina aditivada" caber numa linha; o "Trocar" continua no nome acessível. O botão de
      localização ficou alinhado à linha da lista.
    - **`Moeda`**: o "/m³" do GNV fica pequeno, como o "R$", e o valor não quebra a linha.
    - Conferido no Chrome sem interface em 320 px e 360 px: sem rolagem lateral, o nome do
      combustível inteiro, chips de 44 px na folha. Escolher fecha a folha, devolve o foco ao botão
      da pílula e anuncia "Mostrando os preços de gasolina aditivada". No computador (1280 px), o
      seletor fica no cabeçalho do cartão, com chips de 32 px, e a pílula recolhida mostra
      "Etanol · … · Ver lista".
- [X] T063 [US2] Ligar tudo em `components/mapa/TelaMapa.tsx`.
  - **Combustível**: chama `useCombustivel()` e passa o `<SeletorCombustivel>` ao slot da
    `ListaPostos` (computador), o nome às pílulas e o `<AnuncioCombustivel>` com o `anuncio`.
  - **Celular**: a `<FolhaCombustivel>`, com o estado `aberta` em memória. Fechar devolve o foco
    ao botão da pílula.
  - **Lista**: `totalNaArea` e `combustivel` vão ao `useListaPostos`.
  - **Textos fixos**: trocar o `h1` `sr-only` para "Gasosinha: preço dos combustíveis nos postos
    da Região Metropolitana do Recife" e a descrição em `app/layout.tsx` para "…com o preço dos
    combustíveis, a data da coleta e como o preço variou." (contrato de UI, "Textos fixos que
    mudam").
  - **Depende de**: T059 a T062.
  - **Registro (16/12/2026)**: na folha do celular, só a escolha por toque ou clique fecha a folha.
    As setas também escolhem (é um grupo de rádios), e fechar a cada seta impediria quem usa
    teclado de passar pelas opções; Esc e "Fechar" fecham sempre. O `h1`, a descrição do layout
    e o `combustivel` do `MapaPostos` (para a marca da troca) foram ligados aqui.
- [X] T064 [US2] Validar a US2.
  1. Rodar `npm run typecheck`, `npm run lint` e `npm test`.
  2. Seguir o quickstart, seção 5, "Seletor", com todos os itens: GNV, os 8 postos sem gasolina
     comum, a navegação privada e o celular em 360 px e 320 px.
  3. Conferir no Network que a troca não faz requisição.
  4. Conferir o teclado e o anúncio com o leitor de tela (seção 9).
  5. Rodar `npm run build`.
  - **Registro (17/12/2026)**: validado no build de produção (`next start`) com o banco remoto,
    pelo Chrome sem interface.
    - **Qualidade**: typecheck e lint verdes, 599 testes verdes, build verde (412 páginas).
    - **Seletor no computador (1280 px)**: abre na gasolina comum. Com o etanol, a lista, a régua
      (de R$ 4,43 a R$ 4,99) e os nomes dos marcadores passam ao etanol. A troca não faz
      requisição: a página continua com uma só chamada ao RPC da área. Os marcadores do combustível
      novo chegam 44 ms depois da escolha (entre as marcas `gasosinha:combustivel-trocado` e
      `gasosinha:marcadores-do-combustivel`), e o anúncio é "Mostrando os preços de etanol".
      Depois de recarregar, o GNV continua escolhido.
    - **GNV**: 109 postos na RMR, como na consulta. O preço da lista é "R$ 4,89/m³", com "R$ 4,89
      por metro cúbico" para o leitor de tela, e o marcador diz "…, GNV R$ 4,89 por metro cúbico
      há 8 d, coletado em 09/12/2026".
    - **Lista vazia**: com o diesel S500 (os 8 postos que o vendem ficam em Goiana, fora da área
      inicial no computador), a lista diz "Nenhum posto desta área vende diesel S500", com "Ver a
      região inteira". Em volta de Ilha de Itamaracá, a área ainda pega um posto de GNV de
      Igarassu.
    - **Postos sem gasolina comum**: no celular, a gasolina comum mostra 395 dos 403 postos. O
      01720723000128 (só diesel S10), aberto pela página dele com o etanol escolhido, fica sem
      marcador e fora da lista. O painel continua aberto, com o destaque no Diesel S10. Ao escolher
      o Diesel S10, o marcador volta, destacado, e o posto entra na lista; ao voltar à gasolina
      comum, ele sai de novo, e o painel continua aberto.
    - **Navegação privada**: com o `localStorage` lançando erro, o site abre na gasolina comum,
      sem erro no console, e a escolha do etanol vale na visita.
    - **Celular (360 px e 320 px)**: sem rolagem lateral. A pílula mostra "Gasolina comum" e "395
      postos · Ver lista", e depois "GNV" e "109 postos · Ver lista", sempre com 101 px de altura.
      A folha abre, a escolha a fecha e devolve o foco ao botão da pílula. Na folha da lista, o
      subtítulo é "Área visível do mapa · GNV", e a régua cabe em 320 px ("R$ 4,79/m³ mais barato").
    - **Teclado**: com o foco no chip escolhido, a seta para a esquerda escolhe o vizinho, e o foco
      fica visível (contorno sólido de 2 px, `:focus-visible`).
    - **Fica para o T077**: o leitor de tela de verdade (o anúncio foi conferido no DOM, na região
      `aria-live`) e o Lighthouse, que não está instalado aqui.
    - **Achados fora do escopo**, ambos já no site publicado (001) e corrigidos em 17/12/2026
      como D11 e D12 da 001:
      - Na página `/postos/<cnpj>`, o HTML traz uma segunda cópia da tela (lista, seletor e `h1`)
        dentro de `<div hidden id="S:0">`, o bloco do streaming que nunca é trocado de lugar. Ela
        fica escondida e não é lida, mas pesa no DOM. Parece ligado ao achado do T044 (o HTML
        estático dessa página só tem o "Carregando posto…").
      - No computador, em telas largas (1280 × 800), nem a abertura nem "Ver a região inteira"
        mostram Goiana: o `maxBounds` do mapa (a região ±0,3°) é estreito na longitude, e o
        MapLibre aproxima o zoom para não passar dele. São 27 dos 403 postos fora da área inicial,
        entre eles os 8 do diesel S500. No celular, em pé, a região inteira aparece.

**Checkpoint**: as US1 e US2 funcionam. O usuário commita a fase e faz o push, que publica a US1 e
a US2 **juntas** (T075). A Fase 2 já gravou as listas e o histórico.

---

## Phase 5: User Story 3 — Etanol compensa? (Priority: P3)

**Goal**: no detalhe, quando o posto tem coleta de etanol e de gasolina comum na mesma data, o
site mostra o percentual e a conclusão pela regra dos 70%, com a data.

**Independent Test**: abrir postos com pares abaixo, igual e acima de 70% e postos sem par.
Conferir o texto, a data e a ausência de comparação sem par (cenários 1 a 5 da US3).

**Depende de**: US1 (o VM do detalhe com vários combustíveis).

### Tests for User Story 3 (escrever primeiro; devem falhar) ⚠️

- [X] T065 [P] [US3] Escrever `features/postos/domain/etanol-gasolina.test.ts` para
  `compararEtanolGasolina(etanol: Coleta[], gasolina: Coleta[]): ComparacaoEtanol | null`.
  - **Arredondamento**:
    - 4490 / 6590 em 20/10 → `{ data: '2026-10-20', percentual: 68.1, compensa: 'etanol' }`;
    - 4790 / 6590 → `72.7` e `'gasolina'`;
    - 4613 / 6590, que dá 70,0% arredondado → `'etanol'`;
    - 4620 / 6590, que dá 70,1% → `'gasolina'`.
  - **Par**:
    - o etanol em 20/10 e a gasolina em 13/10 → `null`;
    - pares em 13/10 e 20/10 → usa 20/10;
    - um par em 13/10 e só etanol em 27/10 → usa 13/10.
  - **Listas vazias**: dão `null`.
  - **Restrição**: a conta é feita com inteiros, reaproveitando `percentualComUmaCasa`.
- [X] T066 [P] [US3] Acrescentar a `features/postos/domain/detalhe.test.ts` o
  `comparacaoEtanol` do VM.
  - **Com par**:
    - `texto` = "O etanol custa 68,1% do preço da gasolina comum. Pela regra dos 70%, o etanol
      compensa. Coletas de 20/10/2026.";
    - `aviso` = "A regra dos 70% é uma referência geral: o rendimento varia com o carro.";
    - o par com mais de 28 dias → `idadeAntiga: true`.
  - **Vende os dois e não há par** → `{ semPar: 'Não há coleta de etanol e de gasolina comum na
    mesma data para comparar.' }`.
  - **Não vende os dois** → `null`.
  - **Feito (18/12/2026)**: o VM ganhou também `idade` ("há 5 semanas"), para o destaque da coleta
    antiga mostrar a idade, como pede o FR-019; o data-model e o contrato de UI foram atualizados.
    O teste do foco da US1, que compara o VM campo a campo, passou a separar a `comparacaoEtanol`.
- [X] T067 [P] [US3] Escrever `components/posto/ComparacaoEtanol.test.tsx`.
  - Renderiza o `texto` e o `aviso` como texto.
  - O ícone é `aria-hidden`.
  - A conclusão está no texto, e não só na cor.
  - Com `semPar`, mostra só a frase.
  - Com `idadeAntiga`, mostra o destaque de coleta antiga com ícone e texto, como na 001.
  - **Feito (18/12/2026)**: o `DetalhePosto.test.tsx` também confere que a comparação vem logo
    depois da tabela e antes do histórico, e que nada aparece com `comparacaoEtanol: null`.

### Implementation for User Story 3

- [X] T068 [US3] Criar `features/postos/domain/etanol-gasolina.ts` para o T065.
  - Puro.
  - Usa `percentualComUmaCasa` de `variacao.ts` e compara o percentual arredondado com 70,0.
- [X] T069 [US3] Implementar o T066 em `features/postos/domain/detalhe.ts`.
  - Os textos vêm de `lib/formato` (`formatarPercentualSemSinal` e `formatarData`).
  - A idade vem de `calcularIdade`.
  - **Depende de**: T040 e T068.
- [X] T070 [US3] Criar `components/posto/ComparacaoEtanol.tsx` para o T067 e encaixá-lo em
  `components/posto/DetalhePosto.tsx`, logo depois da `TabelaCombustiveis`.
  - **Feito (18/12/2026)**: título "Etanol compensa?", o texto ao lado de um ícone de balança
    decorativo (`IconeBalanca`, novo em `components/marca/Icones.tsx`, `aria-hidden`), o
    `SeloIdadeAntiga` da tabela quando a coleta é antiga e o aviso em `ink-2`. A cor não muda com
    a conclusão.
- [X] T071 [US3] Validar a US3.
  1. Rodar `npm run typecheck`, `npm run lint` e `npm test`.
  2. Seguir o quickstart, seção 5, "Etanol compensa?", conferindo pelo menos um posto contra a
     conta à mão.
  3. Conferir a comparação com o leitor de tela.
  - **Resultado (18/12/2026)**:
    1. `npm run typecheck` e `npm run lint` sem erros; `npm test` com 636 testes passando.
    2. No servidor local, com os dados de produção, quatro postos conferidos contra a conta à mão:
       - 00672715000190: 4,47 / 6,59 = 67,83% → "67,8%", o etanol compensa, coletas de 07/12/2026;
       - 01457180000106: 4,99 / 6,77 = 73,71% → "73,7%", a gasolina compensa, coletas de
         11/12/2026;
       - 03008754000186: o par mais recente é de 16/11/2026 (32 dias), 4,65 / 6,75 = 68,89% →
         "68,9%", o etanol compensa, com o selo "há 4 semanas";
       - 09798307000316: o cadastro lista os dois, mas só há coleta de gasolina comum → a frase de
         que não há par.
       - Nenhum posto da RMR tem os dois combustíveis coletados só em datas diferentes, nem par em
         exatamente 70,0%; os dois casos ficam cobertos pelos testes do T065 e do T066.
       - A comparação aparece uma vez só no HTML de cada página do posto.
       - Em 360 px e 320 px, emulados pelo protocolo de depuração do Chromium, a página não rola
         para o lado, e nenhum elemento da seção passa da borda.
    3. A árvore de acessibilidade do Chromium lê o título, a frase com o percentual, a conclusão e
       a data, "há 4 semanas · coleta antiga" e o aviso, sem nenhuma imagem exposta. O teste com o
       NVDA fica no T077, com o cenário 7 da US1.

**Checkpoint**: as três histórias funcionam. O usuário commita a fase.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: publicação, medições, auditoria, limpeza do contrato antigo e documentação.

- [X] T072 [P] Atualizar o `README.md`, em pt-BR, com:
  - os seis combustíveis;
  - o seletor e a escolha guardada no aparelho;
  - a regra dos 70%;
  - a unidade do GNV;
  - na parte de operação, o `backfill-precos.ts --completar` e a ordem remota do quickstart.
  - **Registro (19/12/2026)**:
    - seção nova "Combustíveis": os seis, o seletor, a chave `gasosinha-combustivel`, o "sem
      preço" por combustível, o detalhe, o GNV por m³ e a regra dos 70%, com o arredondamento e o
      aviso;
    - fontes e arquitetura com os RPCs novos, o que cada sync grava e a escolha do combustível na
      parte de privacidade;
    - seção nova "Operação": o agendamento, a carga e o `--completar`, e a ordem remota do
      quickstart (seções 2.1 → 3 → 4 → 2.2 → 2.3 → 6 → 8).
- [X] T073 [P] Atualizar `docs/proximas-features.md`, marcando a frente 2 (outros combustíveis)
  como entregue na feature 002, com o link para `specs/002-outros-combustiveis/`. Manter a frente
  3 (comunidade) como estudo.
  - **Registro (19/12/2026)**: a situação no topo; a frente 2 marcada como entregue, com o link e
    o que mudou em relação ao estudo; a frente 1 com a parte da ANP entregue e o Menor Preço em
    aberto; a frente 3 continua como estudo.
- [X] T074 Fazer a auditoria da constituição v1.3.0 (Quality Gates) sobre o diff da feature.
  - **Os itens a conferir**:
    1. Todo preço exibido de qualquer combustível tem data e fonte, e o GNV tem a unidade.
    2. Nenhum segredo vai para o cliente.
    3. As tabelas e os RPCs só têm leitura para `anon`.
    4. A posição não aparece em nenhum armazenamento. A chave `gasosinha-combustivel` não é
       posição.
    5. Não há regra de negócio em componente.
    6. Nenhum preço é copiado entre combustíveis.
    7. Quem não vende o combustível exibido não aparece na visão dele.
    8. Toda tela nova (seletor, folha, tabela e comparação) passa em celular, teclado, contraste,
       `prefers-reduced-motion` e nos estados de carregando, vazio, erro e "sem preço".
  - **Registrar** o resultado aqui.
  - **Resultado (19/12/2026)**: sobre o diff do código da feature (`b6fc066..HEAD`) e o build de
    produção. Passa nos oito itens, com uma correção no item 8.
    1. **Data e fonte**:
       - o marcador mostra preço e idade, e o nome acessível traz o combustível, a unidade e a data
         completa, com a atribuição sempre visível na tela;
       - a lista mostra a data e a sigla "ANP", com a fonte completa para o leitor de tela;
       - o destaque do detalhe tem "Coletado em" e "Fonte:", e cada linha da tabela tem a data, a
         sigla e a fonte completa;
       - o histórico tem a data em cada coleta, como na 001, com a fonte na linha do combustível;
       - o GNV leva "/m³" no marcador, na lista, na régua, na tabela, no histórico e no gráfico, e
         "por metro cúbico" no leitor de tela. As diferenças curtas ("+0,40") ficam sem unidade,
         como decidido no R9.
    2. **Segredo**:
       - o front só usa `NEXT_PUBLIC_SUPABASE_URL`, a chave publishable e `NEXT_PUBLIC_SITE_URL`;
       - nenhum `.env` com valor está versionado, só o `.env.example`;
       - no bundle do navegador, não há chave secreta: a única ocorrência de `sb_secret_` é o
         código do supabase-js que testa o prefixo da chave;
       - o `backfill-precos.ts` não imprime a chave.
    3. **Só leitura**:
       - não há tabela nova, e as colunas novas herdam a política de `postos` (leitura pública) e
         de `edicoes_lpc` (sem acesso para `anon`);
       - os RPCs da A2 e da A3 são `security invoker`, só leem e dão `execute` a `anon` e
         `authenticated`. Não há política de escrita nova.
    4. **Posição**:
       - o único armazenamento novo é `localStorage["gasosinha-combustivel"]`, com o id do
         combustível;
       - a busca usa só a área quantizada, e a navegação leva só o CNPJ;
       - o indicador de busca da localização (D10 da 001) não grava nem registra a posição.
    5. **Regra fora dos componentes**: `vendeCombustivel`, `postosDoCombustivel`,
       `compararEtanolGasolina` e `montarDetalheVM` ficam em `domain/`, e os componentes novos só
       leem o VM. As contas que sobram nos componentes são de layout: a largura dos rótulos do
       gráfico e a rolagem da faixa de abas.
    6. **Nenhum preço entre combustíveis**:
       - `linhaParaPostoComCombustiveis` lê cada combustível da sua própria chave;
       - `postosDoCombustivel` e `montarLinha` só leem as coletas do próprio combustível;
       - a comparação só usa um par da mesma data, e o RPC agrupa por `produto`.
    7. **Quem não vende some**:
       - `postosDoCombustivel` filtra por `vendeCombustivel` (cadastro com bicos ou coleta) antes
         do agrupamento, da ordenação, da régua e do "mais barato";
       - o detalhe só mostra os combustíveis vendidos, e o foco vai para o primeiro deles;
       - no T064, foram 395 dos 403 postos na gasolina comum e 109 no GNV.
    8. **Telas novas**:
       - celular conferido no T045, no T064, no T071 e de novo em 19/12, em 320 e 360 px, sem
         rolagem lateral;
       - teclado e contraste conferidos no T077;
       - estados: carregando; vazio ("Nenhum posto desta área vende …"); erro com a lista
         anterior; "sem preço" por linha; "sem par" na comparação; e o posto sem nenhum dos seis.
       - **Achado e corrigido**: com `prefers-reduced-motion`, a `FolhaCombustivel` ainda subia em
         0,5 s, e o fundo escurecia com fade. A `vaul` anima sem olhar a preferência, com seletores
         mais específicos que uma classe. A folha e o fundo ganharam `motion-reduce:animate-none!`
         e `motion-reduce:transition-none!`, com o teste antes, em `SeletorCombustivel.test.tsx`.
         - No Chromium, com `reduce`: sem animação, e a folha some em 5 ms e devolve o foco à
           pílula.
         - Sem a preferência: a folha continua animando e fecha em cerca de 630 ms.
         - O gráfico, as abas do histórico, os chips e o indicador da localização já respeitavam.
       - **Fora da 002**: a `FolhaLista` da 001 também deslizava 0,5 s com `reduce`. Corrigido em
         22/12/2026, no D13 da 001.
- [X] T075 🙋 Publicar o front na Vercel, pelo push do usuário (quickstart, seção 6).
  - **Primeira publicação da 002**: no checkpoint da US2, logo depois do T064. Ela leva a US1 e a
    US2 **juntas**. A US1 nunca vai ao ar sozinha (análise C1).
  - **US3**: vai no push seguinte, depois do T071.
  - **Depois de cada publicação**: repetir no endereço público os principais pontos do
    quickstart, seção 5.
  - **Registro da primeira publicação (17/12/2026)**: com a autorização do usuário, o push de
    `main` (7cff7e0..711749e) levou a US1, a US2 e o D10, D11 e D12 da 001, e o deploy da Vercel
    terminou com sucesso. Conferido no endereço público:
    - só o RPC novo, `postos_com_combustiveis_na_area`, é chamado, uma vez;
    - no computador, a gasolina comum mostra 395 postos, o GNV 109 e o diesel S500 os 8 de
      Goiana, com a região inteira na abertura;
    - no celular (360 px), sem rolagem lateral: a pílula mostra o combustível e a contagem, e a
      lista do GNV mostra "R$ 4,79/m³", com "por metro cúbico" para o leitor de tela;
    - a página do posto chega pronta no HTML (nome e preço, sem `$RX`), com uma tela só no DOM.
    - Fica aberto até a publicação da US3.
  - **Registro da publicação da US3 (18/12/2026)**: com a autorização do usuário, o push de `main`
    (711749e..7eb4ba7) levou a fase 5, e o deploy da Vercel terminou com sucesso. Conferido no
    endereço público:
    - os quatro postos do T071 mostram o mesmo texto do servidor local (67,8% e o etanol compensa;
      73,7% e a gasolina compensa; 68,9% com o selo "há 4 semanas"; a frase de que não há par), com
      a comparação uma vez só no HTML de cada página;
    - em 320 px, sem rolagem lateral e sem nada passando da borda da seção.
- [ ] T076 🙋 Medir em produção (quickstart, seção 7) e registrar os números aqui.
  - **SC-004**: a média de 3 tentativas de `gasosinha:marcadores-na-tela`, com a CPU calibrada
    pelo BenchmarkIndex. O limite é 3,88 s.
  - **SC-003**: a distância entre `gasosinha:combustivel-trocado` e
    `gasosinha:marcadores-do-combustivel`, que tem de ficar abaixo de 1 s, sem requisição.
  - **Se o SC-004 passar do limite**: abrir uma tarefa para enxugar o JSON do RPC (R12) e avisar
    o usuário antes de qualquer mudança no contrato.
  - **SC-007**: na primeira edição do LPC publicada depois do T028, conferir que o
    `sync-precos-diario` a gravou sozinho em até 48 h, com `por_combustivel` preenchido nos
    combustíveis coletados.
    - A consulta é `select contagens from execucoes_sync where fonte = 'precos' order by
      iniciada_em desc limit 1;` (quickstart, seção 4).
    - Registrar a data de publicação e a data da gravação.
    - **Indício (19/12/2026), ainda sem a consulta**: no T071 (18/12), os postos 00672715000190 e
      03008754000186 tinham pares de 07/12 e de 16/11. Em 19/12, o servidor local, com o banco
      remoto, já mostrava pares de 14/12 e de 15/12. Ou seja, uma edição nova entrou sozinha, com
      etanol e gasolina comum. Falta a consulta, com as datas de publicação e de gravação.
- [ ] T077 Conferir a acessibilidade (quickstart, seção 9): teclado, leitor de tela, contraste AA
  dos chips, da tabela e da comparação, e o Lighthouse de acessibilidade em 100 na home e na
  página do posto. Registrar aqui.
  - Inclui o cenário 7 da US1 (o detalhe com o NVDA), que ficou pendente no T045.
  - **Registro parcial (19/12/2026)**: a parte automática foi feita no build de produção
    (`next start`), com o banco remoto, pelo Chromium com o protocolo de depuração. **Falta, com o
    usuário**: o NVDA (inclusive o cenário 7 da US1) e o Lighthouse de verdade, que não está
    instalado aqui.
    - **axe-core 4.14**, o motor das notas de acessibilidade do Lighthouse, já instalado pelo
      ESLint:
      - rodou na home e em duas páginas de posto, em 360 e 1280 px, nos temas claro e escuro, e
        na folha do combustível aberta;
      - com as regras A e AA da WCAG 2.0, 2.1 e 2.2 e as boas práticas.
    - **Achado e corrigido (002), nome da pílula**:
      - no celular, o texto visível era "Gasolina comumTrocar", com dois `span` sem espaço;
      - o nome "Combustível: Gasolina comum. Trocar" não continha esse texto
        (`label-content-name-mismatch`, WCAG 2.5.3);
      - agora um espaço separa os dois, e o botão continua com 260 × 44 px.
    - **Achado e corrigido (002), foco da folha**:
      - a folha do combustível abria com o foco na pílula, atrás dela, porque a `vaul` desliga o
        foco automático do Radix. O leitor de tela não ficava sabendo que a folha abriu;
      - agora o foco vai para o combustível escolhido, com o teste antes;
      - pelo teclado: Enter abre com o foco no escolhido, a seta escolhe o vizinho sem fechar, e
        Esc fecha e devolve o foco à pílula;
      - pelo toque: a folha abre sem anel de foco à vista, e a escolha fecha e devolve o foco;
      - caso-limite: com a seta apertada 300 ms depois de abrir, o foco andou, mas o combustível
        não foi escolhido. O Radix só escolhe se a tecla ainda estiver apertada quando o foco
        chega. Nesse caso, o Espaço escolhe.
    - **Depois das correções**: a folha não tem nenhuma violação. Sobravam dois achados da 001,
      iguais desde novembro, corrigidos em 22/12/2026 no D13 da 001:
      - **computador, crítico** (`aria-valid-attr-value`): o campo da `BuscaCidade` (cmdk) tem
        `aria-expanded="true"` e `aria-controls` apontando para a lista, que só existe enquanto se
        digita. O Lighthouse conta essa regra. No celular o campo só aparece depois do toque na
        lupa, por isso o Lighthouse em modo celular não o pega;
      - **todas as telas, moderado** (`region`, boa prática que o Lighthouse não conta): o `h1`
        `sr-only` da `TelaMapa` fica fora de qualquer landmark.
    - **Contraste AA**, medido pelos pixels da tela, porque o axe não decide texto sobre o vidro
      com o mapa atrás. O fundo é a cor mais comum em volta de cada texto. Todos passam do mínimo
      de 4,5:1:

      | Parte | Menor razão |
      |---|---|
      | Pílula ("Trocar", celular, tema claro) | 5,43:1 |
      | Tabela | 6,10:1 |
      | Abas do histórico | 6,29:1 |
      | Comparação (selo "coleta antiga") | 6,31:1 |
      | Chips do seletor | 6,44:1 |

      O chip escolhido não depende só da cor: ele tem a marca ✓.
    - **Teclado**:
      - no computador, o Tab chega ao seletor em 3 toques, e o foco é visível (contorno sólido de
        2 px);
      - a seta para a direita escolhe "Gasolina aditivada", e a região `aria-live` diz "Mostrando
        os preços de gasolina aditivada";
      - na página do posto, a seta troca a aba do histórico, com o foco visível.
    - **Leitor de tela**, pela árvore de acessibilidade do Chromium:
      - a tabela "Preços por combustível" tem os cabeçalhos Combustível, Preço, Coleta e Variação,
        e cada combustível é um cabeçalho de linha;
      - a célula do GNV lê "R$ 4,79 por metro cúbico. Fonte: ANP – Levantamento de Preços de
        Combustíveis";
      - a comparação é lida inteira como texto, sem imagem exposta. Exemplo: "O etanol custa 73,4%
        do preço da gasolina comum. Pela regra dos 70%, a gasolina compensa. Coletas de
        14/12/2026.", seguido do aviso;
      - no zoom inicial do computador, só há grupos de marcadores. O nome do marcador do GNV já
        foi conferido no T064.
    - **Celular**: em 320 e 360 px, sem rolagem lateral na home, nas páginas do posto e com a
      folha aberta.
    - `npm run typecheck`, `npm run lint` e `npm test` (639 testes) verdes; build verde.
- [X] T078 🔒 Criar a migration B, `supabase/migrations/<timestamp do dia>_limpeza_rpc_001.sql`,
  com um timestamp maior que os anteriores.
  - `drop function public.postos_na_area(double precision, double precision, double precision,
    double precision);`.
  - `create or replace function public.detalhe_posto(p_cnpj text)` igual à T036, **sem** a chave
    `'coletas'`.
  - **Só depois do T075**.
  - **Registro (30/12/2026)**: criada em `20261230120000_limpeza_rpc_001.sql`, aplicada na
    T079. Num Postgres descartável (PGlite), com três postos de teste (com coletas, sem
    coletas e inexistente), o `detalhe_posto` devolve o mesmo JSON da A2 menos a chave `coletas`, e o
    `postos_na_area` deixa de existir.
- [X] T079 🙋 Aplicar a T078 (quickstart, seção 8).
  1. Confirmar no Network do endereço público que só o RPC novo é chamado.
  2. `db push --dry-run` e depois `--remote`.
  3. Regenerar `lib/supabase/tipos.ts`. Ao rodar `npm run typecheck`, nada pode referenciar
     `postos_na_area`.
  4. No SQL Editor, `to_regproc('public.postos_na_area')` tem de dar `null`, e
     `detalhe_posto('<cnpj>')::jsonb ? 'coletas'` tem de dar `false`.
  5. Conferir que o site continua funcionando.
  - **Registro (30/12/2026)**, com a aprovação do usuário para aplicar em produção:
    - o JavaScript da home publicada só cita `postos_com_combustiveis_na_area`;
    - o `--dry-run` listou só esta migration, e o `db push --remote` a aplicou;
    - pela API pública, o `detalhe_posto` do posto 00191498001350 perdeu a chave `coletas`, e o resto
      do JSON ficou idêntico ao de antes;
    - os tipos gerados do banco remoto não têm mais `postos_na_area`, e o `typecheck` passa.

---

## Phase 7: Detalhes (ajustes de experiência apontados pelo usuário)

**Purpose**: os ajustes de UI e UX que o usuário apontar durante a implementação viram tarefas
aqui (D1, D2…), com a data em que foram apontados, salvo pedido para aplicar na hora. Um candidato
já registrado no R8 é a posição do seletor no celular: a folha curta a partir da pílula pode
virar outra forma, se o usuário preferir.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Fase 1)**: não depende de nada. O T001 é pré-requisito dos testes T008 e T021.
- **Foundational (Fase 2)**: depende do Setup e **bloqueia todas as histórias**.
  - Os testes (T005 a T012) vêm antes das implementações (T013 a T020).
  - A infraestrutura (T021 a T025) depende das implementações do domínio da ingestão.
  - As tarefas remotas vêm por último e nesta ordem: T026 → T027 → T028 → T029.
- **US1 (Fase 3)**: depende da Fase 2. Não vai ao ar sozinha: é publicada junto com a US2 (C1).
- **US2 (Fase 4)**: depende da Fase 2, com as tarefas remotas **concluídas**. Antes disso, a visão
  de gasolina comum esconderia quase todos os postos. Não depende da US1.
- **US3 (Fase 5)**: depende da US1 (`montarDetalheVM` com vários combustíveis).
- **Polish (Fase 6)**: depende das histórias que forem publicadas.
  - A T075 roda pela primeira vez no checkpoint da US2.
  - A T076 e a T077 vêm depois dessa publicação.
  - A T078 e a T079 só vêm depois da T075.
- **Detalhes (Fase 7)**: quando o usuário apontar algo.

### User Story Dependencies

- **US1 (P1)**: só a Fase 2.
- **US2 (P2)**: só a Fase 2. Usa o `useCombustivel` (T020), que a US1 também usa, mas sem
  depender dela.
- **US3 (P3)**: a US1.

### Within Each User Story

- Os testes vêm antes e devem falhar. Depois vem a implementação, até passarem.
- A migration do RPC (🔒) e a aplicação (🙋) vêm antes dos serviços que chamam o RPC novo.
- Domínio → serviços → viewmodels → componentes → ligação na tela → validação.

### Parallel Opportunities

- **Fase 1**: T002 e T003 em paralelo com o T001.
- **Fase 2**:
  - os testes T005 a T012 são todos [P];
  - T013, T014 e T015 são [P];
  - T018 e T019 são [P];
  - T016 e T017 são em sequência, porque mexem no mesmo `schemas.ts`.
- **US1**: os testes T030 a T035 são [P]; o T042 é [P] com o T038 a T041.
- **US2**: os testes T046 a T052 são [P]; o T061 é [P] com o T055 a T060.
- **US3**: os testes T065 a T067 são [P].
- **Entre histórias**: depois da Fase 2, a US1 e a US2 podem andar em paralelo.

---

## Parallel Example: Foundational (testes primeiro)

```text
Task: "T005 Escrever supabase/functions/_shared/combustiveis.test.ts"
Task: "T006 Escrever features/combustiveis/domain/combustiveis.test.ts (com a paridade)"
Task: "T007 Acrescentar os casos de m³ a lib/formato/formato.test.ts"
Task: "T008 Atualizar supabase/functions/_shared/lpc.test.ts"
Task: "T009 Atualizar supabase/functions/_shared/revendedores.test.ts"
Task: "T010 Atualizar supabase/functions/_shared/lote-precos.test.ts"
Task: "T011 Atualizar supabase/functions/_shared/retrato-postos.test.ts"
Task: "T012 Escrever features/combustiveis/viewmodels/useCombustivel.test.tsx"
```

## Parallel Example: User Story 2

```text
Task: "T046 Escrever features/postos/domain/combustivel-do-posto.test.ts"
Task: "T047 Atualizar features/postos/services/linha-postos.test.ts"
Task: "T048 Atualizar rotulos.test.ts e montar-vm.test.ts"
Task: "T049 Atualizar features/postos/viewmodels/useListaPostos.test.tsx"
Task: "T050 Escrever components/combustivel/SeletorCombustivel.test.tsx"
Task: "T051 Atualizar components/lista/PilulaLista.test.tsx"
Task: "T052 Atualizar components/lista/ListaPostos.test.tsx"
```

---

## Implementation Strategy

### MVP First (Fase 2 + US1 + US2)

1. **Setup e Foundational**, com as tarefas remotas T026 a T029. Em produção, os seis
   combustíveis passam a ser gravados, os postos ganham a lista e o histórico é completado, sem
   mudar nada no site.
2. **US1**: o detalhe com todos os combustíveis.
   - **Parar e validar** (T045).
   - Commitar **sem** publicar.
3. **US2**: o seletor no mapa.
   - **Parar e validar** (T064).
   - Publicar a US1 e a US2 juntas (T075).

O MVP inclui a US2 porque, sozinha, a US1 deixaria no mapa da gasolina comum os postos que não a
vendem, contra o Princípio I (v1.3.0). Foi a decisão de 15/12/2026, na análise C1.

### Incremental Delivery

1. Fase 2: os dados dos seis combustíveis em produção.
2. US1: a tabela de combustíveis no detalhe. Validar e commitar, sem publicar.
3. US2: o seletor no mapa. Validar e publicar junto com a US1.
4. US3: a comparação etanol × gasolina. Validar e publicar.
5. Polish: as medições, a auditoria, a limpeza do contrato antigo (migration B) e o README.

Essa é a ordem de implementação pedida na spec: ingestão, tabela no detalhe, seletor e
comparação. Só a publicação junta a US1 e a US2.

### Antes do `/speckit-implement`

- Ter as credenciais do projeto Supabase, usadas por T026 a T029, T037, T054 e T079, e o
  `SUPABASE_SERVICE_ROLE_KEY` no `.env.local`, para o T029.
- Lembrar que cada 🙋 pede uma autorização própria. O T029 pede duas: a simulação e a carga.

---

## Notes

- **[P]**: arquivos diferentes, sem dependência de tarefa incompleta.
- **[USx]**: liga a tarefa à história, para rastreabilidade.
- **Marcas**: 🔒 exige revisão humana do diff, e 🙋 exige autorização para executar no ambiente
  remoto.
- **Testes**: confirmar que cada teste falha antes de implementar.
- **Commits**: o trabalho é feito direto na `main`, sem branch nem worktree. O agente não commita:
  o usuário commita ao fim de cada fase, com `npm run typecheck`, `npm run lint` e `npm test`
  passando.
- **Checkpoints**: parar em qualquer um para validar a história de forma independente.
- **Registros**: os números das tarefas 🙋 (contagens, tamanhos e medições) ficam escritos na
  própria tarefa, como na 001.
