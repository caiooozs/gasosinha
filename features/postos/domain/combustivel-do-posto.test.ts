import { describe, expect, it } from "vitest";
import { postosDoCombustivel, vendeCombustivel } from "./combustivel-do-posto";
import type { PostoComCombustiveis } from "./tipos";

const FONTE = "ANP – Levantamento de Preços de Combustíveis";
const base = { bandeira: "VIBRA", municipio: "RECIFE", lat: -8.06, lng: -34.91 };

/** Vende gasolina comum e etanol pelo cadastro; tem coleta dos dois. */
const completo: PostoComCombustiveis = {
  ...base,
  cnpj: "1",
  nome: "COMPLETO",
  combustiveisCadastro: ["gasolina_comum", "etanol"],
  coletas: {
    gasolina_comum: {
      atual: { data: "2026-10-20", precoMilesimos: 6590, fonte: FONTE },
      anterior: { data: "2026-10-13", precoMilesimos: 6490 },
    },
    etanol: { atual: { data: "2026-10-20", precoMilesimos: 4590, fonte: FONTE } },
  },
};

/** O cadastro lista etanol e diesel S10, sem gasolina comum, e não há coleta nenhuma. */
const semGasolina: PostoComCombustiveis = {
  ...base,
  cnpj: "2",
  nome: "SEM GASOLINA",
  combustiveisCadastro: ["etanol", "diesel_s10"],
  coletas: {},
};

/** O cadastro não lista GNV, mas há coleta de GNV: a coleta prevalece (R3). */
const soColetaGnv: PostoComCombustiveis = {
  ...base,
  cnpj: "3",
  nome: "SO COLETA GNV",
  combustiveisCadastro: [],
  coletas: { gnv: { atual: { data: "2026-10-21", precoMilesimos: 4890, fonte: FONTE } } },
};

/** Não vende nenhum dos seis. */
const nenhum: PostoComCombustiveis = { ...base, cnpj: "4", nome: "NENHUM", combustiveisCadastro: [], coletas: {} };

describe("vendeCombustivel (R3)", () => {
  it("verdadeiro pelo cadastro", () => {
    expect(vendeCombustivel(semGasolina, "diesel_s10")).toBe(true);
  });

  it("verdadeiro por haver coleta, mesmo sem o cadastro", () => {
    expect(vendeCombustivel(soColetaGnv, "gnv")).toBe(true);
  });

  it("falso sem os dois", () => {
    expect(vendeCombustivel(semGasolina, "gasolina_comum")).toBe(false);
    expect(vendeCombustivel(nenhum, "etanol")).toBe(false);
  });
});

describe("postosDoCombustivel (FR-006, FR-015)", () => {
  const todos = [completo, semGasolina, soColetaGnv, nenhum];

  it("devolve só os postos que vendem, no formato do mapa, com as coletas daquele combustível", () => {
    expect(postosDoCombustivel(todos, "gasolina_comum")).toEqual([
      {
        ...base,
        cnpj: "1",
        nome: "COMPLETO",
        combustivel: "gasolina_comum",
        coletaAtual: { data: "2026-10-20", precoMilesimos: 6590, fonte: FONTE },
        coletaAnterior: { data: "2026-10-13", precoMilesimos: 6490 },
      },
    ]);
  });

  it("um posto que vende sem coleta fica sem coletaAtual ('sem preço')", () => {
    const [, semColeta] = postosDoCombustivel(todos, "etanol");
    expect(semColeta.cnpj).toBe("2");
    expect(semColeta.coletaAtual).toBeUndefined();
    expect(semColeta.coletaAnterior).toBeUndefined();
  });

  it("na visão do etanol, o preço é o do etanol, e nunca o da gasolina (FR-006)", () => {
    const [posto] = postosDoCombustivel([completo], "etanol");
    expect(posto.combustivel).toBe("etanol");
    expect(posto.coletaAtual?.precoMilesimos).toBe(4590);
    expect(posto.coletaAnterior).toBeUndefined();
  });

  it("na visão da gasolina comum, o posto sem ela no cadastro e sem coleta não aparece (cenário 7 da US2)", () => {
    expect(postosDoCombustivel([semGasolina], "gasolina_comum")).toEqual([]);
  });

  it("o mesmo posto aparece na visão do etanol", () => {
    expect(postosDoCombustivel([semGasolina], "etanol").map((p) => p.cnpj)).toEqual(["2"]);
  });

  it("a coleta faz o posto aparecer mesmo fora do cadastro", () => {
    expect(postosDoCombustivel(todos, "gnv").map((p) => p.cnpj)).toEqual(["3"]);
  });

  it("um posto sem nenhum dos seis não aparece em nenhuma visão", () => {
    for (const c of ["gasolina_comum", "gasolina_aditivada", "etanol", "diesel_s10", "diesel_s500", "gnv"] as const) {
      expect(postosDoCombustivel([nenhum], c)).toEqual([]);
    }
  });

  it("mantém a ordem de entrada", () => {
    const outroComEtanol: PostoComCombustiveis = { ...completo, cnpj: "0", nome: "OUTRO" };
    expect(postosDoCombustivel([semGasolina, completo, outroComEtanol], "etanol").map((p) => p.cnpj)).toEqual(["2", "1", "0"]);
  });
});
