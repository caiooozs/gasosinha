import { describe, expect, it } from "vitest";
import { lerDetalheRpc } from "./detalhe-rpc";

const FONTE = "ANP – Levantamento de Preços de Combustíveis";

// O formato do contrato da 002 (specs/002-outros-combustiveis/contracts/supabase-rpc.md).
const json = {
  cnpj: "11694577000167",
  nome: "IGUEP INCORPORADORA GUEDES PEREIRA LTDA",
  bandeira: "VIBRA",
  endereco: "AVENIDA ENG ABDIAS DE CARVALHO, 1142",
  bairro: "PRADO",
  municipio: "RECIFE",
  lat: -8.06246,
  lng: -34.91138,
  ativo: true,
  combustiveis: ["gasolina_comum", "etanol", "diesel_s10"],
  historicos: {
    gasolina_comum: [
      { data: "2026-10-20", preco: 6.59, fonte: FONTE },
      { data: "2026-10-13", preco: 6.49, fonte: FONTE },
    ],
    etanol: [{ data: "2026-10-20", preco: 4.59, fonte: FONTE }],
  },
  // O campo da 001 continua no JSON até a migration B; o front novo não o lê.
  coletas: [{ data: "2026-10-20", preco: 6.59, fonte: FONTE }],
};

const cadastro = {
  cnpj: json.cnpj,
  nome: json.nome,
  bandeira: json.bandeira,
  endereco: json.endereco,
  bairro: json.bairro,
  municipio: json.municipio,
  lat: json.lat,
  lng: json.lng,
  ativo: json.ativo,
};

describe("lerDetalheRpc", () => {
  it("converte o JSON novo: a lista do cadastro e um histórico por combustível, em milésimos", () => {
    expect(lerDetalheRpc(json)).toEqual({
      ...cadastro,
      combustiveisCadastro: ["gasolina_comum", "etanol", "diesel_s10"],
      historicos: {
        gasolina_comum: [
          { data: "2026-10-20", precoMilesimos: 6590, fonte: FONTE },
          { data: "2026-10-13", precoMilesimos: 6490, fonte: FONTE },
        ],
        etanol: [{ data: "2026-10-20", precoMilesimos: 4590, fonte: FONTE }],
      },
    });
  });

  it("ignora a chave antiga `coletas`, sem erro, e não a devolve", () => {
    const dados = lerDetalheRpc(json);
    expect(dados).not.toHaveProperty("coletas");
    expect(lerDetalheRpc({ ...json, coletas: "qualquer coisa" })).toEqual(dados);
  });

  it("garante cada histórico da coleta mais recente para a mais antiga", () => {
    const fora = { ...json, historicos: { gasolina_comum: [...json.historicos.gasolina_comum].reverse() } };
    expect(lerDetalheRpc(fora)?.historicos.gasolina_comum?.map((c) => c.data)).toEqual(["2026-10-20", "2026-10-13"]);
  });

  it("ignora as chaves de `historicos` fora dos seis combustíveis, mesmo com coletas fora do formato", () => {
    const dados = lerDetalheRpc({
      ...json,
      historicos: { ...json.historicos, glp: [{ data: "20/10/2026", preco: "x", fonte: "" }] },
    });
    expect(Object.keys(dados?.historicos ?? {})).toEqual(["gasolina_comum", "etanol"]);
  });

  it("descarta os combustíveis do cadastro fora dos seis", () => {
    expect(lerDetalheRpc({ ...json, combustiveis: ["glp", "etanol", "querosene"] })?.combustiveisCadastro).toEqual(["etanol"]);
  });

  it("devolve a lista do cadastro na ordem fixa, sem repetições", () => {
    expect(lerDetalheRpc({ ...json, combustiveis: ["gnv", "etanol", "gnv", "gasolina_comum"] })?.combustiveisCadastro).toEqual([
      "gasolina_comum",
      "etanol",
      "gnv",
    ]);
  });

  it("`historicos` ausente ou nulo vira {}", () => {
    expect(lerDetalheRpc({ ...cadastro, combustiveis: json.combustiveis })?.historicos).toEqual({});
    expect(lerDetalheRpc({ ...json, historicos: null })?.historicos).toEqual({});
  });

  it("um histórico vazio não vira chave", () => {
    expect(lerDetalheRpc({ ...json, historicos: { etanol: [] } })?.historicos).toEqual({});
  });

  it("aceita o numeric como texto e arredonda o artefato de ponto flutuante", () => {
    const dados = lerDetalheRpc({ ...json, historicos: { gnv: [{ data: "2026-10-20", preco: "4.899", fonte: FONTE }] } });
    expect(dados?.historicos.gnv?.[0].precoMilesimos).toBe(4899);
  });

  it("null (CNPJ inexistente ou fora do formato) → null", () => {
    expect(lerDetalheRpc(null)).toBeNull();
  });

  it("coleta com preço inválido → erro, em vez de mostrar dado errado", () => {
    expect(() => lerDetalheRpc({ ...json, historicos: { etanol: [{ data: "2026-10-20", preco: 0, fonte: FONTE }] } })).toThrow();
    expect(() => lerDetalheRpc({ ...json, historicos: { etanol: [{ data: "2026-10-20", preco: "abc", fonte: FONTE }] } })).toThrow();
  });

  it("formato inesperado → erro", () => {
    expect(() => lerDetalheRpc({ ...json, cnpj: 123 })).toThrow();
    expect(() => lerDetalheRpc({ ...json, combustiveis: "etanol" })).toThrow();
    expect(() => lerDetalheRpc({ ...json, historicos: { etanol: [{ data: "20/10/2026", preco: 4.59, fonte: FONTE }] } })).toThrow();
  });
});
