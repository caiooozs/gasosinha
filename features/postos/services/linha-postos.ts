import { COMBUSTIVEIS, type Combustivel } from "@/features/combustiveis/domain/combustiveis";
import type { ColetasDoCombustivel, PostoComCombustiveis, PrecoDatado } from "../domain/tipos";

/** Uma entrada de `coletas`: as duas últimas coletas de um combustível no posto. */
export type EntradaColetasRpc = {
  preco_atual?: number | string | null;
  data_atual?: string | null;
  fonte?: string | null;
  preco_anterior?: number | string | null;
  data_anterior?: string | null;
};

/**
 * Uma linha do RPC `postos_com_combustiveis_na_area` (specs/002-outros-combustiveis/contracts/
 * supabase-rpc.md), tratada como dado externo: os campos podem chegar nulos, o `numeric` às vezes
 * vem como texto e `coletas` é um JSON livre, mesmo que os tipos gerados digam outra coisa.
 */
export type LinhaPostosComCombustiveis = {
  cnpj: string | null;
  nome: string | null;
  bandeira: string | null;
  municipio: string | null;
  lat: number | null;
  lng: number | null;
  combustiveis: readonly string[] | null;
  coletas: Record<string, EntradaColetasRpc | null | undefined> | null;
};

const DATA_ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Reais → milésimos inteiros (6.59 → 6590), sem deixar o artefato de ponto flutuante passar. */
function emMilesimos(preco: number | string | null | undefined): number | null {
  if (preco === null || preco === undefined) return null;
  const milesimos = Math.round(Number(preco) * 1000);
  return Number.isFinite(milesimos) && milesimos > 0 ? milesimos : null;
}

function precoDatado(preco: number | string | null | undefined, data: string | null | undefined): PrecoDatado | undefined {
  const precoMilesimos = emMilesimos(preco);
  if (precoMilesimos === null || !data || !DATA_ISO.test(data)) return undefined;
  return { data, precoMilesimos };
}

/**
 * As coletas de um combustível. Sem preço válido, sem data ou sem fonte, a entrada é ignorada e o
 * combustível fica sem coleta (Princípio I); uma coleta anterior inválida só some.
 */
function lerEntrada(entrada: EntradaColetasRpc | null | undefined): ColetasDoCombustivel | undefined {
  if (!entrada || typeof entrada !== "object") return undefined;
  const atual = precoDatado(entrada.preco_atual, entrada.data_atual);
  if (!atual || !entrada.fonte) return undefined;
  const anterior = precoDatado(entrada.preco_anterior, entrada.data_anterior);
  return { atual: { ...atual, fonte: entrada.fonte }, ...(anterior && { anterior }) };
}

/**
 * Converte a linha do RPC em `PostoComCombustiveis`. Nomes de combustível fora dos seis são
 * ignorados, no cadastro e nas coletas. Linha sem CNPJ, nome ou coordenada é descartada, como na
 * 001.
 */
export function linhaParaPostoComCombustiveis(linha: LinhaPostosComCombustiveis): PostoComCombustiveis | null {
  const { cnpj, nome, lat, lng } = linha;
  if (!cnpj || !nome || lat === null || lng === null || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const listados = new Set(linha.combustiveis ?? []);
  const combustiveisCadastro: Combustivel[] = COMBUSTIVEIS.filter(({ id }) => listados.has(id)).map(({ id }) => id);

  const coletas: PostoComCombustiveis["coletas"] = {};
  for (const { id } of COMBUSTIVEIS) {
    const lida = lerEntrada(linha.coletas?.[id]);
    if (lida) coletas[id] = lida;
  }

  return { cnpj, nome, bandeira: linha.bandeira, municipio: linha.municipio ?? "", lat, lng, combustiveisCadastro, coletas };
}
