# Gasosinha

Mapa público e gratuito dos postos de combustível da Região Metropolitana do Recife. Para cada
posto, ele mostra o preço de cada combustível, a data da coleta, o histórico e quanto o preço subiu
ou caiu. Quem apresenta os dados é o Gasosinha, um mascote em pixel art que reage às variações.

O site mostra todos os postos autorizados pela ANP na região. O preço vem de uma pesquisa semanal
feita por amostragem, então só parte dos postos tem preço, e cada preço aparece sempre com a data
da coleta e a fonte.

## Combustíveis

- **Os seis**: gasolina comum, gasolina aditivada, etanol, diesel S10, diesel S500 e GNV, sempre
  nessa ordem. O GLP (botijão de cozinha) fica de fora.
- **O seletor**: o mapa, a lista, a régua de preços, o "mais barato" e o Gasosinha valem para o
  combustível escolhido. Trocar de combustível não recarrega a página, não move o mapa e não faz
  requisição.
- **A escolha fica no aparelho**: ela é guardada no `localStorage` (chave `gasosinha-combustivel`)
  e volta na próxima visita. Quem ainda não escolheu, ou está com o armazenamento bloqueado, vê a
  gasolina comum.
- **"Sem preço" vale por combustível**: o posto que vende o combustível escolhido e não tem coleta
  dele aparece como "sem preço". O posto que não o vende não aparece na visão dele. Um posto
  "vende" um combustível quando o cadastro da ANP o lista com bicos ou quando há ao menos uma
  coleta real dele naquele posto.
- **O detalhe do posto**: tem uma tabela com todos os combustíveis que o posto vende, cada um com
  preço, data, fonte e variação, e o histórico de cada um, numa aba por combustível.
- **GNV por metro cúbico**: o GNV é vendido por m³, e não por litro. O preço aparece como
  "R$ 4,79/m³", na tabela, no histórico, no gráfico e na lista, e o leitor de tela lê "por metro
  cúbico".
- **Etanol compensa?**: o detalhe compara o etanol com a gasolina comum pela regra dos 70%. Se o
  etanol custa até 70% do preço da gasolina, ele compensa; acima disso, compensa a gasolina.
  - A conta só usa coletas dos dois combustíveis **no mesmo posto e na mesma data**, a mais recente
    em que os dois foram coletados. Sem essa data, o site diz que não há par para comparar.
  - A conclusão segue o percentual arredondado que aparece na tela (70,04% aparece como "70,0%" e
    conta como "o etanol compensa"), para o texto nunca contradizer o número.
  - O site avisa que a regra é uma referência geral, porque o rendimento varia com o carro.

## Fontes e atribuição

- **Preços**: ANP, [Levantamento de Preços de Combustíveis](https://www.gov.br/anp/pt-br/assuntos/precos-e-defesa-da-concorrencia/precos/levantamento-de-precos-de-combustiveis-ultimas-semanas-pesquisadas)
  (planilha semanal por posto, com os seis combustíveis).
- **Cadastro de postos**: ANP, [API Revendedores](https://revendedoresapi.anp.gov.br/swagger/index.html),
  que também diz quais combustíveis cada posto vende.
- **Mapa base**: [OpenFreeMap](https://openfreemap.org) © [OpenMapTiles](https://openmaptiles.org)
  © [colaboradores do OpenStreetMap](https://www.openstreetmap.org/copyright).

A atribuição fica sempre visível na tela do mapa. Os dados são públicos, e o Gasosinha não
estima, não completa nem copia preços de um combustível para outro: só mostra coletas reais.

## Arquitetura

A especificação completa está em duas features, cada uma com spec, plano, pesquisa, modelo de
dados, contratos, quickstart e tarefas:

- [`specs/001-gas-price-map/`](specs/001-gas-price-map/): o mapa, a lista e o detalhe do posto, com
  a gasolina comum ([spec](specs/001-gas-price-map/spec.md), [plano](specs/001-gas-price-map/plan.md),
  [tarefas](specs/001-gas-price-map/tasks.md));
- [`specs/002-outros-combustiveis/`](specs/002-outros-combustiveis/): os seis combustíveis, o
  seletor e o "etanol compensa?" ([spec](specs/002-outros-combustiveis/spec.md),
  [plano](specs/002-outros-combustiveis/plan.md), [tarefas](specs/002-outros-combustiveis/tasks.md)).

As regras do projeto estão na [constituição](.specify/memory/constitution.md).

**Site** (Next.js com App Router, React, TypeScript estrito, Tailwind e shadcn/ui; mapa com
MapLibre), organizado em MVVM:

- `app/` e `components/`: as views, que só renderizam o que recebem;
- `features/<nome>/viewmodels`: hooks com TanStack Query que orquestram os dados;
- `features/<nome>/domain`: regras puras e testadas (variação, idade da coleta, ordenação, reação
  do Gasosinha, quem vende cada combustível, etanol × gasolina);
- `features/<nome>/services`: o acesso aos dados, com a chave pública do Supabase;
- `lib/formato`: o único módulo que formata moeda, data e percentual, em pt-BR.

**Dados** (Supabase, com Postgres e PostGIS):

- tabelas com RLS de só leitura para o público; a escrita só acontece pela service role;
- RPCs:
  - `postos_com_combustiveis_na_area`: a busca usa só a área visível do mapa e traz, de cada posto,
    os combustíveis que ele vende e as duas últimas coletas de cada um. A escolha do combustível é
    aplicada no navegador, por isso trocar de combustível não faz requisição;
  - `detalhe_posto`: o posto, com os combustíveis e o histórico de cada um;
- Edge Functions `sync-postos` (cadastro, toda semana) e `sync-precos` (preços, todo dia),
  agendadas com `pg_cron`:
  - o `sync-postos` grava em `postos.combustiveis` o que cada posto vende, contando só os produtos
    do cadastro com bicos;
  - o `sync-precos` grava os seis combustíveis, cada um com a unidade exigida, e ignora e conta o
    GLP;
  - o domínio da ingestão, com validação em zod, fica em `supabase/functions/_shared/`;
- `scripts/backfill-precos.ts`: a carga do histórico de 12 meses (veja [Operação](#operação)).

**Privacidade**: a posição da pessoa só é lida quando ela pede ("usar minha localização"), serve
para centralizar o mapa e mostrar o ponto de "você está aqui", e nunca sai do aparelho nem é
guardada. A escolha do combustível, guardada no aparelho, não é posição e também não sai dele.

## Como rodar

1. Copie o `.env.example` para `.env.local` e preencha a URL e a chave publishable do Supabase. O
   site só usa a chave pública; a service role nunca vai para o `.env` do site.
2. Instale e rode:

   ```bash
   npm ci
   npm run dev
   ```

   O site abre em http://localhost:3000.

## Testes e qualidade

```bash
npm test            # testes unitários (Vitest), incluindo o domínio da ingestão
npm run typecheck   # TypeScript estrito
npm run lint        # ESLint
npm run build       # build de produção (gera as páginas dos postos)
```

As funções que transformam dados têm teste escrito antes da implementação. Nenhuma mudança entra
sem typecheck, lint e testes passando.

O GitHub Actions (`.github/workflows/ci.yml`) roda typecheck, lint e testes a cada push na `main` e em
cada pull request. Ele avisa quando algo quebra, mas não impede o deploy da Vercel.

## Operação

**Atualização automática**: o `pg_cron` chama o `sync-postos` toda segunda às 09:00 UTC (06:00
em Brasília) e o `sync-precos` todo dia às 12:00 UTC (09:00 em Brasília). Assim, uma edição nova
do LPC entra sozinha, com os seis combustíveis.

**Carga do histórico** (`scripts/backfill-precos.ts`, área sensível): roda na sua máquina, com a
`SUPABASE_SERVICE_ROLE_KEY` no `.env.local`. Essa chave é segredo de servidor: nunca use o
prefixo `NEXT_PUBLIC_` nela.

```bash
# a carga dos 12 meses: só confere, depois grava
npx tsx --env-file-if-exists=.env.local scripts/backfill-precos.ts --dry-run
npx tsx --env-file-if-exists=.env.local scripts/backfill-precos.ts

# completa as edições já gravadas que não têm os seis combustíveis (as da 001 só têm gasolina comum)
npx tsx --env-file-if-exists=.env.local scripts/backfill-precos.ts --completar --dry-run
npx tsx --env-file-if-exists=.env.local scripts/backfill-precos.ts --completar
```

- O `--completar` baixa de novo o arquivo de cada edição incompleta e grava só as coletas que
  faltam. As que já estão no banco contam como `ja_existentes`: nada é apagado nem alterado.
  Rodar de novo não acha edição incompleta.
- Rode sempre o `--dry-run` antes, e longe das 12:00 UTC, o horário do `sync-precos`.
- Contra a produção, só com aprovação explícita para aquela execução.

**Ordem no ambiente remoto**: uma mudança como a da feature 002 vai ao ar numa ordem fixa,
descrita no [quickstart](specs/002-outros-combustiveis/quickstart.md). Cada passo precisa de
aprovação:

1. migration A1, com as tabelas e as colunas novas (seção 2.1);
2. deploy do `sync-postos` e uma chamada dele, que grava o que cada posto vende (seção 3);
3. deploy do `sync-precos` e a recarga `--completar` do histórico (seção 4);
4. migration A2, o `detalhe_posto` ampliado (seção 2.2);
5. migration A3, o RPC novo do mapa (seção 2.3);
6. publicação do front na Vercel, pelo push (seção 6);
7. migration B, a limpeza dos RPCs antigos, só depois da publicação (seção 8).

O front novo só vai ao ar depois dos passos 2 e 3. Antes disso, a visão da gasolina comum
esconderia quase todos os postos, porque nenhum teria a lista de combustíveis. As migrations
expandem antes e contraem depois, para o site publicado nunca quebrar entre a migration e o
deploy.

## Áreas sensíveis

Estas áreas definem quem pode escrever no banco e qual dado vira preço na tela. Mudanças nelas só
entram depois de revisão humana do diff e com os testes passando (Princípio IX da constituição):

- migrations (`supabase/migrations/`);
- políticas de RLS;
- Edge Functions (`supabase/functions/`);
- importadores de dados (`scripts/backfill-precos.ts`).

Aplicar migrations no banco remoto, publicar Edge Functions ou rodar importadores contra a
produção exige aprovação explícita para aquela ação. Segredos (service role, `CRON_SECRET`) ficam
só nos secrets das Edge Functions e no ambiente do servidor, nunca em variáveis `NEXT_PUBLIC_*`
nem no repositório.
