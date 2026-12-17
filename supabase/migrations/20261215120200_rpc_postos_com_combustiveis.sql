-- RPC postos_com_combustiveis_na_area (feature 002, migration A3, T053). ÁREA SENSÍVEL
-- (Princípio IX): só entra depois de revisão humana. Contrato:
-- specs/002-outros-combustiveis/contracts/supabase-rpc.md.
--
-- É a terceira parte da expansão (R5): o mapa e a lista passam a receber, numa consulta só, todos
-- os postos da área com a lista do cadastro e as duas últimas coletas de cada combustível. O filtro
-- pelo combustível escolhido é do front (R3), então trocar de combustível não faz outra requisição.
-- O postos_na_area da 001 fica intocado até a migration B, para o front publicado não quebrar.
--
-- Como na 001: recebe só a área visível do mapa, já quantizada pelo front na grade de 0,02° (R13),
-- e nunca a posição da pessoa (Princípio III). Só lê tabelas com select público e roda como quem
-- chama (security invoker), então passa pela RLS de só leitura (Princípio II).

create or replace function public.postos_com_combustiveis_na_area(
  oeste double precision,
  sul double precision,
  leste double precision,
  norte double precision
)
returns table (
  cnpj text,
  nome text,
  bandeira text,
  municipio text,
  lat double precision,
  lng double precision,
  combustiveis text[],
  coletas json
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  with area as (
    -- O mesmo da 001: arredonda para fora na grade de 0,02° (em numeric, sem erro de ponto
    -- flutuante) e recorta no retângulo da RMR com 0,05° de margem, já na grade:
    -- [-35.32, -8.66, -34.74, -7.40], o mesmo que quantizarBbox (features/postos/domain/bbox.ts)
    -- calcula a partir de RMR_LIMITES (supabase/functions/_shared/regiao-rmr.ts).
    select
      greatest(floor(postos_com_combustiveis_na_area.oeste::numeric * 50) / 50, -35.32)::double precision as o,
      greatest(floor(postos_com_combustiveis_na_area.sul::numeric * 50) / 50, -8.66)::double precision as s,
      least(ceil(postos_com_combustiveis_na_area.leste::numeric * 50) / 50, -34.74)::double precision as l,
      least(ceil(postos_com_combustiveis_na_area.norte::numeric * 50) / 50, -7.40)::double precision as n
  )
  select
    p.cnpj::text,
    p.razao_social,
    p.bandeira,
    p.municipio,
    p.lat,
    p.lng,
    -- Os combustíveis que o cadastro diz que o posto vende (R2), na ordem fixa. Pode ser vazia.
    p.combustiveis,
    coalesce(ultimas.coletas, '{}'::json)
  from area a
  join public.postos p
    on p.ativo
   and p.localizacao is not null
   and p.localizacao && extensions.st_makeenvelope(a.o, a.s, a.l, a.n, 4326)::extensions.geography
  -- Uma chave por combustível com coleta no posto, com as duas coletas mais recentes dele. Sem
  -- coleta nenhuma, o agregado é nulo e vira {}: o posto aparece como "sem preço".
  left join lateral (
    select json_object_agg(
      c.produto,
      json_build_object(
        'preco_atual', c.preco_atual,
        'data_atual', c.data_atual,
        'fonte', c.fonte,
        'preco_anterior', c.preco_anterior,
        'data_anterior', c.data_anterior
      )
    ) as coletas
    from (
      select
        prod.produto,
        max(u.preco) filter (where u.ordem = 1) as preco_atual,
        max(u.data_coleta) filter (where u.ordem = 1) as data_atual,
        max(u.fonte) filter (where u.ordem = 1) as fonte,
        max(u.preco) filter (where u.ordem = 2) as preco_anterior,
        max(u.data_coleta) filter (where u.ordem = 2) as data_anterior
      -- Os seis produtos de precos (precos_produto_check). Para cada um, as duas coletas mais
      -- recentes vêm do índice único (cnpj, produto, data_coleta), lido de trás para a frente: são
      -- 6 buscas curtas por posto, sem ler o histórico inteiro dele.
      from unnest(array[
        'gasolina_comum', 'gasolina_aditivada', 'etanol', 'diesel_s10', 'diesel_s500', 'gnv'
      ]) as prod(produto)
      cross join lateral (
        select
          pr.preco,
          pr.data_coleta,
          pr.fonte,
          row_number() over (order by pr.data_coleta desc) as ordem
        from public.precos pr
        where pr.cnpj = p.cnpj
          and pr.produto = prod.produto
        order by pr.data_coleta desc
        limit 2
      ) u
      group by prod.produto
    ) c
  ) ultimas on true
  -- Área inválida (oeste >= leste ou sul >= norte, inclusive depois do recorte) não devolve nada.
  where a.o < a.l
    and a.s < a.n
  order by p.cnpj;
$$;

comment on function public.postos_com_combustiveis_na_area(double precision, double precision, double precision, double precision) is
  'Postos ativos com localização na área (quantizada em 0,02°), com a lista de combustíveis do cadastro (combustiveis) e as duas últimas coletas de cada combustível coletado (coletas; sem coleta, {}).';

grant execute on function public.postos_com_combustiveis_na_area(double precision, double precision, double precision, double precision)
  to anon, authenticated;
