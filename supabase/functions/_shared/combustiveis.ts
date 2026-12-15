/**
 * Os seis combustíveis da ingestão (feature 002, T013): os ids canônicos, os nomes do LPC e do
 * cadastro e a unidade exigida no LPC. A tabela está em specs/002-outros-combustiveis/data-model.md.
 *
 * O front declara a mesma lista de ids em features/combustiveis/domain/combustiveis.ts, porque o
 * bundler das Edge Functions só enxerga supabase/functions/. Um teste de paridade confere as duas.
 *
 * Sem APIs de Deno nem de Node.
 */
import { normalizarNomeMunicipio } from "./regiao-rmr.ts";

/** Os ids canônicos, na ordem fixa (FR-007). */
export const COMBUSTIVEIS = [
  "gasolina_comum",
  "gasolina_aditivada",
  "etanol",
  "diesel_s10",
  "diesel_s500",
  "gnv",
] as const;

export type Combustivel = (typeof COMBUSTIVEIS)[number];

/** O nome exato do produto no LPC (aparado e em maiúsculas) → id (R1). */
const DO_LPC: Readonly<Record<string, Combustivel>> = {
  "GASOLINA COMUM": "gasolina_comum",
  "GASOLINA ADITIVADA": "gasolina_aditivada",
  ETANOL: "etanol",
  "DIESEL S10": "diesel_s10",
  "DIESEL S500": "diesel_s500",
  GNV: "gnv",
};

/** O nome do produto no cadastro, normalizado (sem acento, maiúsculas, espaços aparados) → id (R2). */
const DO_CADASTRO: Readonly<Record<string, Combustivel>> = {
  "GASOLINA C COMUM": "gasolina_comum",
  "GASOLINA C COMUM ADITIVADA": "gasolina_aditivada",
  "ETANOL HIDRATADO COMUM": "etanol",
  "ETANOL HIDRATADO ADITIVADO": "etanol",
  "OLEO DIESEL B S10 - COMUM": "diesel_s10",
  "OLEO DIESEL B S10 - ADITIVADO": "diesel_s10",
  "OLEO DIESEL B S500 - COMUM": "diesel_s500",
  "OLEO DIESEL B S500 - ADITIVADO": "diesel_s500",
  "GAS NATURAL VEICULAR": "gnv",
};

/**
 * Os seis nomes do LPC, comparados aparados e em maiúsculas, como o filtro da 001; qualquer outro
 * produto (GLP, nome novo) não é da feature.
 */
export function combustivelDoLpc(produto: string): Combustivel | null {
  return DO_LPC[produto.trim().toUpperCase()] ?? null;
}

/** A unidade que a linha do LPC precisa trazer para o combustível. */
export function unidadeEsperadaLpc(combustivel: Combustivel): string {
  return combustivel === "gnv" ? "R$ / m³" : "R$ / litro";
}

/**
 * Os combustíveis que o cadastro diz que o posto vende: só itens com bicos, sem repetição e na
 * ordem fixa. Premium, aviação e nomes desconhecidos ficam fora, sem erro.
 */
export function combustiveisDoCadastro(
  produtos: readonly { produto: string; qtdeBicos: number }[],
): Combustivel[] {
  const vendidos = new Set<Combustivel>();
  for (const { produto, qtdeBicos } of produtos) {
    if (qtdeBicos <= 0) continue;
    const combustivel = DO_CADASTRO[normalizarNomeMunicipio(produto)];
    if (combustivel) vendidos.add(combustivel);
  }
  return COMBUSTIVEIS.filter((c) => vendidos.has(c));
}

/** A lista cobre os seis combustíveis. */
export function cobreOsSeis(combustiveis: readonly string[]): boolean {
  return COMBUSTIVEIS.every((c) => combustiveis.includes(c));
}
