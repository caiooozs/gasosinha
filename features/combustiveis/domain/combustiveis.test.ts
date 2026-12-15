import { describe, expect, it } from "vitest";
import { COMBUSTIVEIS as IDS_DA_INGESTAO } from "../../../supabase/functions/_shared/combustiveis.ts";
import { COMBUSTIVEIS, infoCombustivel, resolverCombustivel } from "./combustiveis";

describe("COMBUSTIVEIS", () => {
  it("traz os seis, na ordem fixa (FR-007), com o nome de exibição (FR-022), o nome em frase e a unidade", () => {
    expect(COMBUSTIVEIS).toEqual([
      { id: "gasolina_comum", nome: "Gasolina comum", nomeEmFrase: "gasolina comum", unidade: "litro" },
      { id: "gasolina_aditivada", nome: "Gasolina aditivada", nomeEmFrase: "gasolina aditivada", unidade: "litro" },
      { id: "etanol", nome: "Etanol", nomeEmFrase: "etanol", unidade: "litro" },
      { id: "diesel_s10", nome: "Diesel S10", nomeEmFrase: "diesel S10", unidade: "litro" },
      { id: "diesel_s500", nome: "Diesel S500", nomeEmFrase: "diesel S500", unidade: "litro" },
      { id: "gnv", nome: "GNV", nomeEmFrase: "GNV", unidade: "m3" },
    ]);
  });

  it("tem os mesmos ids, na mesma ordem, que a lista da ingestão (paridade)", () => {
    expect(COMBUSTIVEIS.map((c) => c.id)).toEqual([...IDS_DA_INGESTAO]);
  });
});

describe("resolverCombustivel", () => {
  it("devolve o valor guardado quando é um dos seis ids", () => {
    expect(resolverCombustivel("etanol")).toBe("etanol");
    expect(resolverCombustivel("gnv")).toBe("gnv");
  });

  it("sem escolha ou com valor inválido, vale gasolina comum (R7)", () => {
    expect(resolverCombustivel(null)).toBe("gasolina_comum");
    expect(resolverCombustivel("")).toBe("gasolina_comum");
    expect(resolverCombustivel("diesel")).toBe("gasolina_comum");
  });

  it("só os ids exatos valem", () => {
    expect(resolverCombustivel("GNV")).toBe("gasolina_comum");
    expect(resolverCombustivel(" etanol")).toBe("gasolina_comum");
  });
});

describe("infoCombustivel", () => {
  it("devolve o item do combustível", () => {
    expect(infoCombustivel("diesel_s10")).toEqual({
      id: "diesel_s10",
      nome: "Diesel S10",
      nomeEmFrase: "diesel S10",
      unidade: "litro",
    });
    expect(infoCombustivel("gnv").unidade).toBe("m3");
  });
});
