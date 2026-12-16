import type { InfoCombustivel } from "@/features/combustiveis/domain/combustiveis";
import type { PrecoDatado } from "@/features/postos/domain/tipos";
import type { Variacao } from "@/features/postos/domain/variacao";
import { formatarData, formatarPercentual, formatarPreco } from "@/lib/formato";

/** A reação do Gasosinha à variação desde a coleta anterior (FR-018). */
export type Reacao = "subiu" | "caiu" | "estavel" | "neutro";

const SEM_ANTERIOR = "Ainda não há coleta anterior para comparar";
const SEM_PRECO = "Sem preço coletado";

/**
 * Compara a coleta mais recente com a anterior, em milésimos. Sem uma das duas, não há o que
 * comparar, e a reação é neutra.
 */
export function classificarReacao(atual?: PrecoDatado, anterior?: PrecoDatado): Reacao {
  if (!atual || !anterior) return "neutro";
  if (atual.precoMilesimos > anterior.precoMilesimos) return "subiu";
  if (atual.precoMilesimos < anterior.precoMilesimos) return "caiu";
  return "estavel";
}

/**
 * O texto curto que acompanha a reação (FR-019), sobre o combustível em foco: "Etanol subiu R$ 0,10
 * (+2,2%) desde 13/10/2026". O nome vem no começo, sem artigo, para não depender do gênero; no GNV,
 * a diferença leva a unidade ("GNV subiu R$ 0,10/m³ …", R9). O texto diz tudo sozinho, porque a pose
 * é decorativa. Sem variação, nunca inventa uma comparação.
 */
export function textoReacao(reacao: Reacao, variacao: Variacao | null, temPreco: boolean, combustivel: InfoCombustivel): string {
  if (!variacao || reacao === "neutro") return temPreco ? SEM_ANTERIOR : SEM_PRECO;
  const desde = formatarData(variacao.desde);
  if (reacao === "estavel") return `Mesmo preço da coleta de ${desde}`;
  const verbo = reacao === "subiu" ? "subiu" : "caiu";
  const diferenca = formatarPreco(Math.abs(variacao.diferencaMilesimos), combustivel.unidade);
  return `${combustivel.nome} ${verbo} ${diferenca} (${formatarPercentual(variacao.percentual)}) desde ${desde}`;
}
