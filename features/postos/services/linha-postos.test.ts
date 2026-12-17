import { describe, expect, it } from "vitest";
import { linhaParaPostoComCombustiveis, type LinhaPostosComCombustiveis } from "./linha-postos";

const FONTE = "ANP – Levantamento de Preços de Combustíveis";

const linha: LinhaPostosComCombustiveis = {
  cnpj: "11694577000167",
  nome: "IGUEP INCORPORADORA GUEDES PEREIRA LTDA",
  bandeira: "VIBRA",
  municipio: "RECIFE",
  lat: -8.06246,
  lng: -34.91138,
  combustiveis: ["gasolina_comum", "etanol", "diesel_s10"],
  coletas: {
    etanol: { preco_atual: 4.59, data_atual: "2026-10-20", fonte: FONTE, preco_anterior: 4.49, data_anterior: "2026-10-13" },
    gnv: { preco_atual: 4.89, data_atual: "2026-10-21", fonte: FONTE, preco_anterior: null, data_anterior: null },
  },
};

describe("linhaParaPostoComCombustiveis (contracts/supabase-rpc.md)", () => {
  it("converte a linha completa, com os preços em milésimos inteiros", () => {
    expect(linhaParaPostoComCombustiveis(linha)).toEqual({
      cnpj: "11694577000167",
      nome: "IGUEP INCORPORADORA GUEDES PEREIRA LTDA",
      bandeira: "VIBRA",
      municipio: "RECIFE",
      lat: -8.06246,
      lng: -34.91138,
      combustiveisCadastro: ["gasolina_comum", "etanol", "diesel_s10"],
      coletas: {
        etanol: {
          atual: { data: "2026-10-20", precoMilesimos: 4590, fonte: FONTE },
          anterior: { data: "2026-10-13", precoMilesimos: 4490 },
        },
        gnv: { atual: { data: "2026-10-21", precoMilesimos: 4890, fonte: FONTE } },
      },
    });
  });

  it("preco_anterior nulo vira só a coleta atual", () => {
    const posto = linhaParaPostoComCombustiveis(linha);
    expect(posto?.coletas.gnv).toEqual({ atual: { data: "2026-10-21", precoMilesimos: 4890, fonte: FONTE } });
  });

  it("arredonda o artefato de ponto flutuante e aceita o numeric como texto", () => {
    const posto = linhaParaPostoComCombustiveis({
      ...linha,
      coletas: { etanol: { ...linha.coletas!.etanol!, preco_atual: 4.599, preco_anterior: "4.490" } },
    });
    expect(posto?.coletas.etanol?.atual.precoMilesimos).toBe(4599);
    expect(posto?.coletas.etanol?.anterior?.precoMilesimos).toBe(4490);
  });

  describe("entradas descartadas: o combustível fica sem coleta", () => {
    it("sem fonte (Princípio I)", () => {
      const posto = linhaParaPostoComCombustiveis({ ...linha, coletas: { etanol: { ...linha.coletas!.etanol!, fonte: null } } });
      expect(posto?.coletas).toEqual({});
    });

    it("com preço inválido", () => {
      for (const preco_atual of [null, 0, -1, "abc"]) {
        const posto = linhaParaPostoComCombustiveis({ ...linha, coletas: { etanol: { ...linha.coletas!.etanol!, preco_atual } } });
        expect(posto?.coletas).toEqual({});
      }
    });

    it("sem data", () => {
      const posto = linhaParaPostoComCombustiveis({ ...linha, coletas: { etanol: { ...linha.coletas!.etanol!, data_atual: null } } });
      expect(posto?.coletas).toEqual({});
    });

    it("com uma chave fora dos seis", () => {
      const posto = linhaParaPostoComCombustiveis({
        ...linha,
        coletas: { glp: { preco_atual: 9.9, data_atual: "2026-10-20", fonte: FONTE, preco_anterior: null, data_anterior: null } },
      });
      expect(posto?.coletas).toEqual({});
    });

    it("a coleta anterior inválida some, e a atual fica", () => {
      const posto = linhaParaPostoComCombustiveis({
        ...linha,
        coletas: { etanol: { ...linha.coletas!.etanol!, preco_anterior: 0 } },
      });
      expect(posto?.coletas.etanol).toEqual({ atual: { data: "2026-10-20", precoMilesimos: 4590, fonte: FONTE } });
    });
  });

  it("coletas nulo ou {} vira {}", () => {
    expect(linhaParaPostoComCombustiveis({ ...linha, coletas: null })?.coletas).toEqual({});
    expect(linhaParaPostoComCombustiveis({ ...linha, coletas: {} })?.coletas).toEqual({});
  });

  it("o cadastro descarta nomes fora dos seis e aceita a lista nula", () => {
    expect(linhaParaPostoComCombustiveis({ ...linha, combustiveis: ["etanol", "glp"] })?.combustiveisCadastro).toEqual(["etanol"]);
    expect(linhaParaPostoComCombustiveis({ ...linha, combustiveis: null })?.combustiveisCadastro).toEqual([]);
  });

  it("linha sem CNPJ, nome ou coordenada é descartada, como na 001", () => {
    expect(linhaParaPostoComCombustiveis({ ...linha, cnpj: null })).toBeNull();
    expect(linhaParaPostoComCombustiveis({ ...linha, nome: null })).toBeNull();
    expect(linhaParaPostoComCombustiveis({ ...linha, lat: null })).toBeNull();
    expect(linhaParaPostoComCombustiveis({ ...linha, lng: Number.NaN })).toBeNull();
  });

  it("bandeira nula continua nula, e município nulo vira texto vazio", () => {
    const posto = linhaParaPostoComCombustiveis({ ...linha, bandeira: null, municipio: null });
    expect(posto?.bandeira).toBeNull();
    expect(posto?.municipio).toBe("");
  });
});
