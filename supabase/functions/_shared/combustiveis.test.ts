import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { COMBUSTIVEIS, combustiveisDoCadastro, combustivelDoLpc, unidadeEsperadaLpc } from "./combustiveis.ts";

const fixture = (nome: string) => readFileSync(fileURLToPath(new URL(`./fixtures/${nome}`, import.meta.url)));

describe("COMBUSTIVEIS", () => {
  test("são os seis ids, na ordem fixa (FR-007)", () => {
    expect(COMBUSTIVEIS).toEqual(["gasolina_comum", "gasolina_aditivada", "etanol", "diesel_s10", "diesel_s500", "gnv"]);
  });
});

describe("combustivelDoLpc", () => {
  test("os seis nomes exatos do LPC viram o id", () => {
    expect(combustivelDoLpc("GASOLINA COMUM")).toBe("gasolina_comum");
    expect(combustivelDoLpc("GASOLINA ADITIVADA")).toBe("gasolina_aditivada");
    expect(combustivelDoLpc("ETANOL")).toBe("etanol");
    expect(combustivelDoLpc("DIESEL S10")).toBe("diesel_s10");
    expect(combustivelDoLpc("DIESEL S500")).toBe("diesel_s500");
    expect(combustivelDoLpc("GNV")).toBe("gnv");
  });

  test("apara os espaços nas pontas", () => {
    expect(combustivelDoLpc("  GNV ")).toBe("gnv");
  });

  test("GLP, nome parecido e texto vazio não são combustíveis da feature", () => {
    expect(combustivelDoLpc("GLP")).toBeNull();
    expect(combustivelDoLpc("ETANOL HIDRATADO")).toBeNull();
    expect(combustivelDoLpc("")).toBeNull();
  });
});

describe("unidadeEsperadaLpc", () => {
  test("R$ / m³ no GNV e R$ / litro nos outros cinco", () => {
    expect(unidadeEsperadaLpc("gnv")).toBe("R$ / m³");
    for (const c of COMBUSTIVEIS.filter((x) => x !== "gnv")) expect(unidadeEsperadaLpc(c)).toBe("R$ / litro");
  });
});

describe("combustiveisDoCadastro", () => {
  const item = (produto: string, qtdeBicos = 2) => ({ produto, qtdeBicos });

  test("cada nome da tabela do data-model vira o seu id", () => {
    expect(combustiveisDoCadastro([item("GASOLINA C COMUM")])).toEqual(["gasolina_comum"]);
    expect(combustiveisDoCadastro([item("GASOLINA C COMUM ADITIVADA")])).toEqual(["gasolina_aditivada"]);
    expect(combustiveisDoCadastro([item("ETANOL HIDRATADO COMUM")])).toEqual(["etanol"]);
    expect(combustiveisDoCadastro([item("ETANOL HIDRATADO ADITIVADO")])).toEqual(["etanol"]);
    expect(combustiveisDoCadastro([item("ÓLEO DIESEL B S10 - COMUM")])).toEqual(["diesel_s10"]);
    expect(combustiveisDoCadastro([item("ÓLEO DIESEL B S10 - ADITIVADO")])).toEqual(["diesel_s10"]);
    expect(combustiveisDoCadastro([item("ÓLEO DIESEL B S500 - COMUM")])).toEqual(["diesel_s500"]);
    expect(combustiveisDoCadastro([item("ÓLEO DIESEL B S500 - ADITIVADO")])).toEqual(["diesel_s500"]);
    expect(combustiveisDoCadastro([item("GÁS NATURAL VEICULAR")])).toEqual(["gnv"]);
  });

  test("a comparação ignora acento e caixa", () => {
    expect(combustiveisDoCadastro([item("GAS NATURAL VEICULAR")])).toEqual(["gnv"]);
    expect(combustiveisDoCadastro([item("  gasolina c comum ")])).toEqual(["gasolina_comum"]);
  });

  test("item com 0 bicos não conta", () => {
    expect(combustiveisDoCadastro([item("GÁS NATURAL VEICULAR", 0)])).toEqual([]);
  });

  test("premium, aviação, MGO e nomes desconhecidos ficam fora", () => {
    expect(
      combustiveisDoCadastro([
        item("GASOLINA C PREMIUM"),
        item("GASOLINA C PREMIUM ADITIVADA"),
        item("GASOLINA DE AVIAÇÃO"),
        item("DMA - MGO"),
        item("COMBUSTÍVEL INVENTADO"),
      ]),
    ).toEqual([]);
  });

  test("S10 comum e aditivado juntos viram um só diesel_s10", () => {
    expect(
      combustiveisDoCadastro([item("ÓLEO DIESEL B S10 - COMUM"), item("ÓLEO DIESEL B S10 - ADITIVADO")]),
    ).toEqual(["diesel_s10"]);
  });

  test("o resultado vem sem repetição e na ordem fixa", () => {
    expect(
      combustiveisDoCadastro([
        item("GÁS NATURAL VEICULAR"),
        item("ETANOL HIDRATADO ADITIVADO"),
        item("GASOLINA C COMUM"),
        item("ETANOL HIDRATADO COMUM"),
      ]),
    ).toEqual(["gasolina_comum", "etanol", "gnv"]);
  });

  test("o primeiro registro real da fixture vende os cinco combustíveis do cadastro dele", () => {
    const envelope = JSON.parse(fixture("revendedores-pe-amostra.json").toString("utf8")) as {
      data: { cnpj: string; produtos: { produto: string; qtdeBicos: number }[] }[];
    };
    const primeiro = envelope.data[0];
    expect(primeiro.cnpj).toBe("01457180000106");
    expect(combustiveisDoCadastro(primeiro.produtos)).toEqual([
      "gasolina_comum",
      "gasolina_aditivada",
      "etanol",
      "diesel_s10",
      "gnv",
    ]);
  });
});
