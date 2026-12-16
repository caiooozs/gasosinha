import { z } from "zod";
import { COMBUSTIVEIS, type Combustivel } from "@/features/combustiveis/domain/combustiveis";
import type { DetalhePostoDados } from "../domain/detalhe";
import type { Coleta } from "../domain/tipos";

/** Reais → milésimos inteiros (6.59 → 6590), sem deixar o artefato de ponto flutuante passar. */
const precoEmMilesimos = z.union([z.number(), z.string()]).transform((valor, ctx) => {
  const milesimos = Math.round(Number(valor) * 1000);
  if (!Number.isFinite(milesimos) || milesimos <= 0) {
    ctx.addIssue({ code: "custom", message: `preço inválido: ${valor}` });
    return z.NEVER;
  }
  return milesimos;
});

const ColetaRpc = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  preco: precoEmMilesimos,
  fonte: z.string().min(1),
});

/**
 * O JSON do RPC `detalhe_posto` da 002 (specs/002-outros-combustiveis/contracts/supabase-rpc.md).
 * A chave `coletas` da 001, que sai na migration B, não é lida: o Zod a descarta.
 */
const DetalheRpc = z.object({
  cnpj: z.string().regex(/^\d{14}$/),
  nome: z.string(),
  bandeira: z.string().nullable(),
  endereco: z.string(),
  bairro: z.string().nullable(),
  municipio: z.string(),
  lat: z.number().nullable(),
  lng: z.number().nullable(),
  ativo: z.boolean(),
  combustiveis: z.array(z.string()),
  // Os valores só são validados nas chaves dos seis combustíveis; as outras são ignoradas.
  historicos: z.record(z.string(), z.unknown()).nullish(),
});

const maisRecentePrimeiro = (a: Coleta, b: Coleta) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0);

/**
 * Valida e converte o JSON do RPC `detalhe_posto`. `null` quando o posto não existe; um formato
 * inesperado lança erro, para a tela mostrar a falha em vez de um dado errado (Princípio I).
 * Combustíveis fora dos seis são descartados da lista do cadastro e dos históricos.
 */
export function lerDetalheRpc(json: unknown): DetalhePostoDados | null {
  if (json === null || json === undefined) return null;
  const { combustiveis, historicos, ...cadastro } = DetalheRpc.parse(json);

  const listados = new Set(combustiveis);
  const combustiveisCadastro = COMBUSTIVEIS.filter(({ id }) => listados.has(id)).map(({ id }) => id);

  const lidos: Partial<Record<Combustivel, Coleta[]>> = {};
  for (const { id } of COMBUSTIVEIS) {
    const bruto = historicos?.[id];
    if (bruto === undefined) continue;
    const coletas = z
      .array(ColetaRpc)
      .parse(bruto)
      .map((c) => ({ data: c.data, precoMilesimos: c.preco, fonte: c.fonte }))
      .sort(maisRecentePrimeiro);
    if (coletas.length > 0) lidos[id] = coletas;
  }

  return { ...cadastro, combustiveisCadastro, historicos: lidos };
}
