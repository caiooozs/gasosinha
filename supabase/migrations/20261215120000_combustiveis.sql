-- Os seis combustíveis (feature 002, migration A1, T004). ÁREA SENSÍVEL (Princípio IX): só entra
-- depois de revisão humana. O modelo e as regras de cada campo estão em
-- specs/002-outros-combustiveis/data-model.md.
--
-- É a primeira parte da expansão (R5): só tabelas e colunas. Os RPCs mudam nas migrations A2
-- (detalhe_posto, US1) e A3 (postos_com_combustiveis_na_area, US2). Nenhuma linha existente muda
-- (FR-004). RLS e privilégios não mudam: as colunas novas herdam a política de cada tabela.

-- precos: aceita os seis combustíveis. O nome da restrição é o que o Postgres deu à restrição de
-- coluna da 001 (tabela_coluna_check); se não existir, o drop falha e a migration inteira volta.
alter table public.precos
  drop constraint precos_produto_check,
  add constraint precos_produto_check check (produto in (
    'gasolina_comum', 'gasolina_aditivada', 'etanol', 'diesel_s10', 'diesel_s500', 'gnv'
  ));

comment on table public.precos is 'Coletas dos seis combustíveis do LPC (gasolina comum e aditivada, etanol, diesel S10 e S500, GNV). No GNV, o preço é por m³. A chave única (cnpj, produto, data_coleta) atende às buscas pelas últimas coletas do posto em cada combustível.';

-- postos: os combustíveis que o cadastro diz que o posto vende.
alter table public.postos
  add column combustiveis text[] not null default '{}'
    check (combustiveis <@ array[
      'gasolina_comum', 'gasolina_aditivada', 'etanol', 'diesel_s10', 'diesel_s500', 'gnv'
    ]::text[]);

comment on column public.postos.combustiveis is 'Os combustíveis que o cadastro diz que o posto vende, com bicos; ordem fixa. Lista vazia: não vende nenhum dos seis, ou a lista do cadastro veio fora do formato (contada em produtos_invalidos).';

-- edicoes_lpc: os combustíveis que a ingestão já cobriu. As edições da 001 ficam com
-- {gasolina_comum}; o código novo conclui toda edição com os seis.
alter table public.edicoes_lpc
  add column combustiveis text[] not null default '{gasolina_comum}'
    check (combustiveis <@ array[
      'gasolina_comum', 'gasolina_aditivada', 'etanol', 'diesel_s10', 'diesel_s500', 'gnv'
    ]::text[]);

comment on column public.edicoes_lpc.combustiveis is 'Os combustíveis que a ingestão já cobriu nesta edição. Uma edição concluída que não cobre os seis é completada pela recarga (decidirEdicao: completar).';
