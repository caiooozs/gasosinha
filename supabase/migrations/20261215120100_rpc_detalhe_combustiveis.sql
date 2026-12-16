-- O detalhe do posto com os seis combustíveis (feature 002, migration A2, T036). ÁREA SENSÍVEL
-- (Princípio IX): só entra depois de revisão humana. Contrato:
-- specs/002-outros-combustiveis/contracts/supabase-rpc.md.
--
-- É a segunda parte da expansão (R5). O JSON do detalhe_posto ganha duas chaves:
--   - combustiveis: a lista do cadastro (postos.combustiveis, na ordem fixa);
--   - historicos: um objeto com uma chave por combustível com coleta, cada uma com o histórico
--     completo dele, da coleta mais recente para a mais antiga (FR-011); sem coleta, {}.
-- A chave coletas (só gasolina comum) fica igual até a migration B, para o front publicado (001)
-- não quebrar nem mostrar coletas de outro combustível como se fossem de gasolina (R6). O retorno
-- continua json, então o create or replace mantém a assinatura e os privilégios.
--
-- Continua só lendo tabelas com select público e rodando como quem chama (security invoker), então
-- passa pela RLS de só leitura (Princípio II).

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
    ),
    -- Da 001: todo o histórico de gasolina comum. Sai na migration B, depois do deploy do front novo.
    'coletas', coalesce(
      (
        select json_agg(
          json_build_object('data', pr.data_coleta, 'preco', pr.preco, 'fonte', pr.fonte)
          order by pr.data_coleta desc
        )
        from public.precos pr
        where pr.cnpj = p.cnpj
          and pr.produto = 'gasolina_comum'
      ),
      '[]'::json
    )
  )
  from public.postos p
  where detalhe_posto.p_cnpj ~ '^\d{14}$'
    and p.cnpj = detalhe_posto.p_cnpj;
$$;

comment on function public.detalhe_posto(text) is
  'Detalhe do posto: a lista de combustíveis do cadastro (combustiveis) e o histórico de cada combustível coletado (historicos). A chave coletas, só de gasolina comum, fica até a migration B. null se o CNPJ não existir.';

grant execute on function public.detalhe_posto(text) to anon, authenticated;
