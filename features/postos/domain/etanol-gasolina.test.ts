import { describe, expect, it } from "vitest";
import { compararEtanolGasolina } from "./etanol-gasolina";

const FONTE = "ANP – Levantamento de Preços de Combustíveis";
const coleta = (data: string, precoMilesimos: number) => ({ data, precoMilesimos, fonte: FONTE });

describe("compararEtanolGasolina (FR-019, FR-020, R10)", () => {
  describe("percentual com uma casa e conclusão pela regra dos 70%", () => {
    it("cenário 1: 4,49 / 6,59 em 20/10 → 68,1%, o etanol compensa", () => {
      expect(compararEtanolGasolina([coleta("2026-10-20", 4490)], [coleta("2026-10-20", 6590)])).toEqual({
        data: "2026-10-20",
        percentual: 68.1,
        compensa: "etanol",
      });
    });

    it("cenário 2: 4,79 / 6,59 → 72,7%, a gasolina compensa", () => {
      expect(compararEtanolGasolina([coleta("2026-10-20", 4790)], [coleta("2026-10-20", 6590)])).toEqual({
        data: "2026-10-20",
        percentual: 72.7,
        compensa: "gasolina",
      });
    });

    it("exatamente 70%: 4,613 / 6,59 → 70,0%, conta como 'etanol compensa'", () => {
      expect(compararEtanolGasolina([coleta("2026-10-20", 4613)], [coleta("2026-10-20", 6590)])).toMatchObject({
        percentual: 70,
        compensa: "etanol",
      });
    });

    it("logo acima de 70%: 4,62 / 6,59 → 70,1%, a gasolina compensa", () => {
      expect(compararEtanolGasolina([coleta("2026-10-20", 4620)], [coleta("2026-10-20", 6590)])).toMatchObject({
        percentual: 70.1,
        compensa: "gasolina",
      });
    });

    it("a conclusão segue o percentual arredondado: 70,04% aparece como 70,0% e o etanol compensa", () => {
      // 4,6156 / 6,59 = 70,04%: o texto nunca contradiz o número mostrado (R10).
      expect(compararEtanolGasolina([coleta("2026-10-20", 4616)], [coleta("2026-10-20", 6590)])).toMatchObject({
        percentual: 70,
        compensa: "etanol",
      });
    });

    it("meio para cima: 68,15% vira 68,2%", () => {
      // 1363 / 2000 = 68,15% exatos.
      expect(compararEtanolGasolina([coleta("2026-10-20", 1363)], [coleta("2026-10-20", 2000)])).toMatchObject({ percentual: 68.2 });
    });
  });

  describe("o par na mesma data", () => {
    it("cenário 3: o etanol em 20/10 e a gasolina em 13/10, sem data em comum → null", () => {
      expect(compararEtanolGasolina([coleta("2026-10-20", 4490)], [coleta("2026-10-13", 6590)])).toBeNull();
    });

    it("pares em 13/10 e em 20/10 → usa o mais recente, 20/10", () => {
      const etanol = [coleta("2026-10-20", 4490), coleta("2026-10-13", 4790)];
      const gasolina = [coleta("2026-10-20", 6590), coleta("2026-10-13", 6590)];
      expect(compararEtanolGasolina(etanol, gasolina)).toEqual({ data: "2026-10-20", percentual: 68.1, compensa: "etanol" });
    });

    it("um par em 13/10 e só o etanol em 27/10 → usa 13/10, sem misturar datas", () => {
      const etanol = [coleta("2026-10-27", 4290), coleta("2026-10-13", 4790)];
      const gasolina = [coleta("2026-10-13", 6590)];
      expect(compararEtanolGasolina(etanol, gasolina)).toEqual({ data: "2026-10-13", percentual: 72.7, compensa: "gasolina" });
    });

    it("não depende da ordem das listas", () => {
      const etanol = [coleta("2026-10-13", 4790), coleta("2026-10-20", 4490)];
      const gasolina = [coleta("2026-10-13", 6590), coleta("2026-10-20", 6590)];
      expect(compararEtanolGasolina(etanol, gasolina)).toMatchObject({ data: "2026-10-20", percentual: 68.1 });
    });
  });

  describe("listas vazias", () => {
    it("sem etanol, sem gasolina ou sem nenhum dos dois → null", () => {
      expect(compararEtanolGasolina([], [coleta("2026-10-20", 6590)])).toBeNull();
      expect(compararEtanolGasolina([coleta("2026-10-20", 4490)], [])).toBeNull();
      expect(compararEtanolGasolina([], [])).toBeNull();
    });
  });
});
