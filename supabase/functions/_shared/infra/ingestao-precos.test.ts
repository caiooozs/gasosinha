import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { strToU8, zipSync } from "fflate";
import { describe, expect, test } from "vitest";
import { COMBUSTIVEIS } from "../combustiveis.ts";
import { FormatoInesperadoError } from "../erros.ts";
import { parseArquivoLpc } from "../lpc.ts";
import { lerPlanilha } from "../xlsx.ts";
import { criarBancoEmMemoria } from "./banco-em-memoria.ts";
import { FONTE_PRECOS, ingerirArquivoLpc } from "./ingestao-precos.ts";

const fixture = (nome: string) => new Uint8Array(readFileSync(fileURLToPath(new URL(`../fixtures/${nome}`, import.meta.url))));
const bytes = fixture("lpc-amostra.xlsx");
const validas = parseArquivoLpc(lerPlanilha(bytes)).validas;
const SEIS = [...COMBUSTIVEIS];
// lpc-amostra.xlsx (manifesto.json, seção lpc): na RMR, 20 linhas de gasolina comum, 4 de
// aditivada e 2 de etanol. Desde a 002, as três são válidas.
const POR_COMBUSTIVEL_AMOSTRA = {
  gasolina_comum: 20,
  gasolina_aditivada: 4,
  etanol: 2,
  diesel_s10: 0,
  diesel_s500: 0,
  gnv: 0,
};
const URL_SEMANA = "https://www.gov.br/anp/pt-br/x/arquivos-lpc/2026/revendas_lpc_2026_10_18-2026_10_24.xlsx";
const periodo = { inicio: "2026-10-18", fim: "2026-10-24" };
const agora = new Date("2026-11-04T15:00:00Z");
const JANELA = "2025-11-04";

describe("ingerirArquivoLpc", () => {
  test("primeira vez: conclui a edição, grava as coletas da RMR e registra a URL", async () => {
    const { banco, dados } = criarBancoEmMemoria();
    const r = await ingerirArquivoLpc(banco, bytes, URL_SEMANA, JANELA, agora);
    expect(r).toEqual({
      situacao: "concluida",
      periodo,
      contagens: {
        linhas: 40,
        na_regiao: 26,
        gravadas: 26,
        ja_existentes: 0,
        rejeitadas: 0,
        sem_posto: 26,
        motivos: {},
        por_combustivel: POR_COMBUSTIVEL_AMOSTRA,
        ignoradas_na_regiao: {},
      },
    });
    expect(validas).toHaveLength(26);
    expect(dados.edicoes).toHaveLength(1);
    expect(dados.edicoes[0]).toMatchObject({
      status: "concluida",
      periodo,
      url: URL_SEMANA,
      processadaEm: agora.toISOString(),
      combustiveis: SEIS,
    });
    expect(dados.edicoes[0].sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(dados.precos).toHaveLength(validas.length);
    expect(dados.precos.every((p) => p.fonte === FONTE_PRECOS && /^\d+\.\d{3}$/.test(p.preco))).toBe(true);
    expect(dados.links.get(URL_SEMANA)).toEqual({ edicaoId: dados.edicoes[0].id, resultado: "concluida" });
  });

  test("CNPJ cadastrado em postos não conta em sem_posto", async () => {
    const { banco, dados } = criarBancoEmMemoria();
    const conhecido = validas[0];
    await banco.gravarPostos(
      [
        {
          cnpj: conhecido.cnpj,
          razaoSocial: "POSTO",
          bandeira: null,
          endereco: "RUA",
          bairro: null,
          cep: null,
          municipio: conhecido.municipio,
          uf: "PE",
          localizacao: null,
          localizacaoInvalida: true,
          acuraciaEstimada: null,
          origemLocalizacao: null,
          combustiveis: [],
          produtosInvalidos: false,
        },
      ],
      agora.toISOString(),
    );
    const r = await ingerirArquivoLpc(banco, bytes, URL_SEMANA, JANELA, agora);
    // O posto conhecido tem 2 linhas válidas no recorte (manifesto, posições 22 e 23): gasolina
    // comum e etanol. As duas deixam de contar em sem_posto.
    expect(validas.filter((v) => v.cnpj === conhecido.cnpj).map((v) => v.combustivel)).toEqual(["gasolina_comum", "etanol"]);
    expect(r.situacao === "concluida" && r.contagens.sem_posto).toBe(validas.length - 2);
    expect(dados.precos.some((p) => p.cnpj === conhecido.cnpj)).toBe(true);
  });

  test("a mesma URL de novo é edição já processada e não grava nada (SC-006)", async () => {
    const { banco, dados } = criarBancoEmMemoria();
    await ingerirArquivoLpc(banco, bytes, URL_SEMANA, JANELA, agora);
    const r = await ingerirArquivoLpc(banco, bytes, URL_SEMANA, JANELA, agora);
    expect(r).toEqual({ situacao: "ja_processada", periodo });
    expect(dados.precos).toHaveLength(validas.length);
  });

  test("o mesmo período com outro nome de arquivo é reconhecido, e a URL nova é registrada", async () => {
    const { banco, dados } = criarBancoEmMemoria();
    await ingerirArquivoLpc(banco, bytes, URL_SEMANA, JANELA, agora);
    const outraUrl = URL_SEMANA.replace("revendas_lpc_2026_10_18-2026_10_24", "revendas_lpc-1");
    expect(await ingerirArquivoLpc(banco, bytes, outraUrl, JANELA, agora)).toEqual({ situacao: "ja_processada", periodo });
    expect(dados.links.get(outraUrl)?.resultado).toBe("ja_processada");
  });

  test("retoma uma edição interrompida sem duplicar (FR-022)", async () => {
    const { banco, dados } = criarBancoEmMemoria();
    const edicao = await banco.criarEdicao({ periodo, url: URL_SEMANA, sha256: "a".repeat(64) });
    await banco.gravarPrecos(
      validas.slice(0, 5).map((v) => ({
        cnpj: v.cnpj,
        combustivel: v.combustivel,
        dataColeta: v.dataColeta,
        preco: v.preco,
        fonte: FONTE_PRECOS,
        edicaoId: edicao?.id ?? 0,
      })),
    );
    const r = await ingerirArquivoLpc(banco, bytes, URL_SEMANA, JANELA, agora);
    expect(r).toMatchObject({ situacao: "concluida", contagens: { gravadas: validas.length - 5, ja_existentes: 5 } });
    expect(dados.precos).toHaveLength(validas.length);
    expect(dados.edicoes).toHaveLength(1);
    expect(dados.edicoes[0].status).toBe("concluida");
  });

  test("coleta já gravada com outro preço: o valor gravado é mantido e a linha é rejeitada", async () => {
    const { banco, dados } = criarBancoEmMemoria();
    const alvo = validas[0];
    await banco.gravarPrecos([
      { cnpj: alvo.cnpj, combustivel: alvo.combustivel, dataColeta: alvo.dataColeta, preco: "9.999", fonte: FONTE_PRECOS, edicaoId: 99 },
    ]);
    const r = await ingerirArquivoLpc(banco, bytes, URL_SEMANA, JANELA, agora);
    expect(r).toMatchObject({
      situacao: "concluida",
      contagens: { gravadas: validas.length - 1, rejeitadas: 1, motivos: { conflito_com_existente: 1 } },
    });
    expect(
      dados.precos.find((p) => p.cnpj === alvo.cnpj && p.combustivel === alvo.combustivel && p.dataColeta === alvo.dataColeta)
        ?.preco,
    ).toBe("9.999");
  });

  test("período anterior à janela: registra como fora da janela, sem preços", async () => {
    const { banco, dados } = criarBancoEmMemoria();
    const r = await ingerirArquivoLpc(banco, bytes, URL_SEMANA, "2026-11-01", agora);
    expect(r).toEqual({ situacao: "fora_da_janela", periodo, linhas: 40 });
    expect(dados.precos).toEqual([]);
    expect(dados.edicoes[0]).toMatchObject({ status: "fora_da_janela", contagens: { linhas: 40 } });
    expect(dados.links.get(URL_SEMANA)?.resultado).toBe("fora_da_janela");
  });

  test("outra execução cria a edição no mesmo instante: a ingestão retoma a dela", async () => {
    const { banco, dados } = criarBancoEmMemoria();
    dados.antesDeCriarEdicao = (p) => {
      dados.antesDeCriarEdicao = null;
      dados.edicoes.push({
        id: 50,
        periodo: p,
        url: "outra",
        sha256: "b".repeat(64),
        status: "em_andamento",
        processadaEm: null,
        contagens: null,
        combustiveis: ["gasolina_comum"],
      });
    };
    const r = await ingerirArquivoLpc(banco, bytes, URL_SEMANA, JANELA, agora);
    expect(r.situacao).toBe("concluida");
    expect(dados.edicoes).toHaveLength(1);
    expect(dados.precos.every((p) => p.edicaoId === 50)).toBe(true);
  });

  test("arquivo fora do formato: lança FormatoInesperadoError e não registra nada", async () => {
    const { banco, dados } = criarBancoEmMemoria();
    const quebrado = zipSync({ "outro.xml": strToU8("<x/>") });
    await expect(ingerirArquivoLpc(banco, quebrado, URL_SEMANA, JANELA, agora)).rejects.toThrow(FormatoInesperadoError);
    expect(dados.edicoes).toEqual([]);
    expect(dados.links.size).toBe(0);
  });
});

describe("ingerirArquivoLpc com os seis combustíveis (lpc-amostra-combustiveis.xlsx)", () => {
  const seis = fixture("lpc-amostra-combustiveis.xlsx");
  const arquivo = parseArquivoLpc(lerPlanilha(seis));
  const porCombustivel = (c: string) => arquivo.validas.filter((v) => v.combustivel === c);

  test("uma edição nova grava as linhas de cada combustível e conclui cobrindo os seis", async () => {
    const { banco, dados } = criarBancoEmMemoria();
    const r = await ingerirArquivoLpc(banco, seis, URL_SEMANA, JANELA, agora);
    expect(r.situacao).toBe("concluida");
    if (r.situacao !== "concluida") return;
    expect(r.contagens.por_combustivel).toEqual(arquivo.porCombustivel);
    expect(r.contagens.ignoradas_na_regiao).toEqual({ GLP: 1 });
    expect(r.contagens.gravadas).toBe(arquivo.validas.length);
    for (const c of ["gasolina_comum", "gasolina_aditivada", "etanol", "diesel_s10", "gnv"]) {
      expect(dados.precos.filter((p) => p.combustivel === c)).toHaveLength(porCombustivel(c).length);
      expect(porCombustivel(c).length).toBeGreaterThan(0);
    }
    expect(dados.edicoes[0].combustiveis).toEqual(SEIS);
  });

  function comEdicaoDaGasolina() {
    const { banco, dados } = criarBancoEmMemoria();
    // Como a 001 deixou: a edição concluída só com gasolina comum, e as coletas dela gravadas.
    dados.edicoes.push({
      id: 7,
      periodo,
      url: URL_SEMANA,
      sha256: "c".repeat(64),
      status: "concluida",
      processadaEm: "2026-11-01T12:00:00.000Z",
      contagens: { gravadas: porCombustivel("gasolina_comum").length },
      combustiveis: ["gasolina_comum"],
    });
    dados.links.set(URL_SEMANA, { edicaoId: 7, resultado: "concluida" });
    const daGasolina = porCombustivel("gasolina_comum").map((v) => ({
      cnpj: v.cnpj,
      combustivel: v.combustivel,
      dataColeta: v.dataColeta,
      preco: v.preco,
      fonte: FONTE_PRECOS,
      edicaoId: 7,
    }));
    dados.precos.push(...daGasolina.map((c) => ({ ...c })));
    return { banco, dados, daGasolina };
  }

  test("completar: grava só os outros combustíveis, conta a gasolina como existente e cobre os seis (FR-004)", async () => {
    const { banco, dados, daGasolina } = comEdicaoDaGasolina();
    expect(await banco.edicoesIncompletas()).toEqual([{ id: 7, url: URL_SEMANA, periodo, combustiveis: ["gasolina_comum"] }]);
    const r = await ingerirArquivoLpc(banco, seis, URL_SEMANA, JANELA, agora);
    expect(r).toMatchObject({
      situacao: "concluida",
      contagens: {
        gravadas: arquivo.validas.length - daGasolina.length,
        ja_existentes: daGasolina.length,
        rejeitadas: 0,
        por_combustivel: arquivo.porCombustivel,
      },
    });
    expect(dados.edicoes).toHaveLength(1);
    expect(dados.edicoes[0]).toMatchObject({ id: 7, status: "concluida", combustiveis: SEIS });
    expect(dados.links.get(URL_SEMANA)).toEqual({ edicaoId: 7, resultado: "concluida" });
    expect(dados.precos.filter((p) => p.combustivel !== "gasolina_comum").every((p) => p.edicaoId === 7)).toBe(true);
    // Nenhuma coleta existente foi alterada.
    expect(dados.precos.filter((p) => p.combustivel === "gasolina_comum")).toEqual(daGasolina);
    expect(await banco.edicoesIncompletas()).toEqual([]);
  });

  test("completar não checa a janela: a edição antiga já foi aceita quando estava dentro dela (R4)", async () => {
    const { banco, dados } = comEdicaoDaGasolina();
    const r = await ingerirArquivoLpc(banco, seis, URL_SEMANA, "2026-11-01", agora);
    expect(r.situacao).toBe("concluida");
    expect(dados.edicoes[0]).toMatchObject({ status: "concluida", combustiveis: SEIS });
  });

  test("rodar de novo depois de completar é edição já processada, sem gravar nada (SC-008)", async () => {
    const { banco, dados } = comEdicaoDaGasolina();
    await ingerirArquivoLpc(banco, seis, URL_SEMANA, JANELA, agora);
    const antes = dados.precos.length;
    expect(await ingerirArquivoLpc(banco, seis, URL_SEMANA, JANELA, agora)).toEqual({ situacao: "ja_processada", periodo });
    expect(dados.precos).toHaveLength(antes);
  });
});
