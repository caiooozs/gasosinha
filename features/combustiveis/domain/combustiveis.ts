/**
 * Os seis combustíveis no front (feature 002): ids, nomes de exibição (FR-022), ordem fixa
 * (FR-007) e unidade (R9). A tabela está em specs/002-outros-combustiveis/data-model.md.
 *
 * A ingestão declara a mesma lista de ids em supabase/functions/_shared/combustiveis.ts; o teste de
 * paridade confere as duas. Nenhum outro módulo declara a lista por conta própria. Sem React e sem
 * I/O (Princípio IV).
 */

export type Combustivel = "gasolina_comum" | "gasolina_aditivada" | "etanol" | "diesel_s10" | "diesel_s500" | "gnv";

export type UnidadeCombustivel = "litro" | "m3";

export type InfoCombustivel = {
  readonly id: Combustivel;
  /** O nome de exibição (FR-022). */
  readonly nome: string;
  /** O nome no meio de uma frase ("gasolina comum", "diesel S10"); a sigla "GNV" fica igual. */
  readonly nomeEmFrase: string;
  readonly unidade: UnidadeCombustivel;
};

/** Os seis, na ordem fixa (FR-007). */
export const COMBUSTIVEIS: readonly InfoCombustivel[] = [
  { id: "gasolina_comum", nome: "Gasolina comum", nomeEmFrase: "gasolina comum", unidade: "litro" },
  { id: "gasolina_aditivada", nome: "Gasolina aditivada", nomeEmFrase: "gasolina aditivada", unidade: "litro" },
  { id: "etanol", nome: "Etanol", nomeEmFrase: "etanol", unidade: "litro" },
  { id: "diesel_s10", nome: "Diesel S10", nomeEmFrase: "diesel S10", unidade: "litro" },
  { id: "diesel_s500", nome: "Diesel S500", nomeEmFrase: "diesel S500", unidade: "litro" },
  { id: "gnv", nome: "GNV", nomeEmFrase: "GNV", unidade: "m3" },
];

/** O combustível de quem ainda não escolheu, ou cuja escolha guardada é inválida (R7). */
export const COMBUSTIVEL_PADRAO: Combustivel = "gasolina_comum";

const POR_ID = new Map(COMBUSTIVEIS.map((c) => [c.id as string, c]));

/** A escolha guardada vale só se for um dos seis ids exatos; senão, gasolina comum (FR-017, R7). */
export function resolverCombustivel(guardado: string | null): Combustivel {
  return guardado !== null && POR_ID.has(guardado) ? (guardado as Combustivel) : COMBUSTIVEL_PADRAO;
}

export function infoCombustivel(combustivel: Combustivel): InfoCombustivel {
  const info = POR_ID.get(combustivel);
  if (!info) throw new RangeError(`combustível desconhecido: ${combustivel}`);
  return info;
}
