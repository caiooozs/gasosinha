-- Limpeza dos RPCs da 001 (feature 002, migration B, T078). ÁREA SENSÍVEL (Princípio IX): só entra
-- depois de revisão humana. Contrato: specs/002-outros-combustiveis/contracts/supabase-rpc.md.
--
-- É a contração (R5): o front publicado desde 18/12/2026 (T075) não usa mais nada disto.
--   - postos_na_area sai: o mapa usa postos_com_combustiveis_na_area;
--   - o detalhe_posto perde a chave coletas (só gasolina comum): o front lê historicos. O resto é
--     igual à migration A2, e o create or replace mantém a assinatura e os privilégios.
--
-- Nenhuma tabela, linha ou política de RLS muda.

drop function public.postos_na_area(double precision, double precision, double precision, double precision);

create or replace function public.detalhe_posto(p_cnpj text)
returns json
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select json_build_object(
    'cnpj', p.cnpj::text,
    'nome', p.razao_social,
    'bandeira', p.bandeira,
    'endereco', p.endereco,
    'bairro', p.bairro,
    'municipio', p.municipio,
    'lat', p.lat,
    'lng', p.lng,
    'ativo', p.ativo,
    -- Os combustíveis que o cadastro diz que o posto vende (R2).
    'combustiveis', p.combustiveis,
    -- O histórico de cada combustível coletado, da coleta mais recente para a mais antiga (R6). Usa
    -- o índice único (cnpj, produto, data_coleta) de precos.
    'historicos', coalesce(
      (
        select json_object_agg(h.produto, h.coletas)
        from (
          select
            pr.produto,
            json_agg(
              json_build_object('data', pr.data_coleta, 'preco', pr.preco, 'fonte', pr.fonte)
              order by pr.data_coleta desc
            ) as coletas
          from public.precos pr
          where pr.cnpj = p.cnpj
          group by pr.produto
        ) h
      ),
      '{}'::json
    )
  )
  from public.postos p
  where detalhe_posto.p_cnpj ~ '^\d{14}$'
    and p.cnpj = detalhe_posto.p_cnpj;
$$;

comment on function public.detalhe_posto(text) is
  'Detalhe do posto: a lista de combustíveis do cadastro (combustiveis) e o histórico de cada combustível coletado (historicos). null se o CNPJ não existir.';

grant execute on function public.detalhe_posto(text) to anon, authenticated;
