import type { DataISO } from "@/lib/formato";
import type { Coleta } from "./tipos";
import { percentualComUmaCasa } from "./variacao";

/** Até este percentual do preço da gasolina comum, o etanol compensa (regra dos 70%). */
const LIMITE_ETANOL_COMPENSA = 70;

/** A comparação etanol × gasolina comum num posto, numa data em que os dois foram coletados (R10). */
export type ComparacaoEtanol = {
  data: DataISO;
  /** O preço do etanol como percentual do da gasolina comum, com 1 casa decimal. */
  percentual: number;
  compensa: "etanol" | "gasolina";
};

/**
 * Compara o etanol com a gasolina comum de um posto (FR-019, FR-020, R10). Usa a data mais recente
 * em que os dois foram coletados, mesmo que um deles tenha coleta mais nova em outra data; sem
 * essa data, devolve `null`. Nunca mistura datas nem copia preço entre combustíveis.
 *
 * O percentual é calculado com inteiros, com o arredondamento de `percentualComUmaCasa`, e a
 * conclusão compara o percentual **arredondado** com 70,0: o texto nunca contradiz o número
 * mostrado (70,04% aparece como "70,0%" e conta como "etanol compensa").
 */
export function compararEtanolGasolina(etanol: Coleta[], gasolina: Coleta[]): ComparacaoEtanol | null {
  const gasolinaPorData = new Map(gasolina.map((c) => [c.data, c]));
  let par: { etanol: Coleta; gasolina: Coleta } | null = null;
  for (const coleta of etanol) {
    const mesmaData = gasolinaPorData.get(coleta.data);
    // Datas ISO (aaaa-mm-dd) se comparam como texto.
    if (mesmaData && (!par || coleta.data > par.etanol.data)) par = { etanol: coleta, gasolina: mesmaData };
  }
  if (!par) return null;

  const percentual = percentualComUmaCasa(par.etanol.precoMilesimos, par.gasolina.precoMilesimos);
  return { data: par.etanol.data, percentual, compensa: percentual <= LIMITE_ETANOL_COMPENSA ? "etanol" : "gasolina" };
}
