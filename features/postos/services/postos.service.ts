import { supabaseNavegador } from "@/lib/supabase/cliente-navegador";
import type { BboxQuantizada } from "../domain/bbox";
import type { DetalhePostoDados } from "../domain/detalhe";
import type { PostoComCombustiveis } from "../domain/tipos";
import { lerDetalheRpc } from "./detalhe-rpc";
import { linhaParaPostoComCombustiveis, type LinhaPostosComCombustiveis } from "./linha-postos";

/**
 * Todos os postos da área visível, com as coletas dos seis combustíveis, pelo RPC
 * `postos_com_combustiveis_na_area` (specs/002-outros-combustiveis/contracts/supabase-rpc.md). O
 * filtro pelo combustível escolhido é do front (R3). Só a área quantizada sai do aparelho; nunca a
 * posição da pessoa (Princípio III, R13).
 */
export async function buscarPostosNaArea([oeste, sul, leste, norte]: BboxQuantizada): Promise<PostoComCombustiveis[]> {
  const { data, error } = await supabaseNavegador.rpc("postos_com_combustiveis_na_area", { oeste, sul, leste, norte });
  if (error) throw new Error(`Falha ao buscar os postos da área: ${error.message}`);
  // `coletas` é um JSON livre: a linha é lida como dado externo (linha-postos.ts).
  const linhas = (data ?? []) as unknown as readonly LinhaPostosComCombustiveis[];
  return linhas.map(linhaParaPostoComCombustiveis).filter((p): p is PostoComCombustiveis => p !== null);
}

/** Detalhe e histórico do posto, pelo RPC `detalhe_posto`. `null` se o posto não existir. */
export async function buscarDetalhePosto(cnpj: string): Promise<DetalhePostoDados | null> {
  const { data, error } = await supabaseNavegador.rpc("detalhe_posto", { p_cnpj: cnpj });
  if (error) throw new Error(`Falha ao buscar o posto: ${error.message}`);
  return lerDetalheRpc(data);
}
