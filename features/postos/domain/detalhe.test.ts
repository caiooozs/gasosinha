import { describe, expect, it } from "vitest";
import { montarDetalheVM, montarMetadadosPosto, type DetalhePostoDados } from "./detalhe";

const HOJE = "2026-10-27";
const NBSP = " ";
const FONTE = "ANP – Levantamento de Preços de Combustíveis";

const base: Omit<DetalhePostoDados, "combustiveisCadastro" | "historicos"> = {
  cnpj: "11694577000167",
  nome: "IGUEP INCORPORADORA GUEDES PEREIRA LTDA",
  bandeira: "VIBRA",
  endereco: "AVENIDA ENG ABDIAS DE CARVALHO, 1142",
  bairro: "PRADO",
  municipio: "RECIFE",
  lat: -8.06246,
  lng: -34.91138,
  ativo: true,
};
const coleta = (data: string, precoMilesimos: number) => ({ data, precoMilesimos, fonte: FONTE });

/** Cenários 1 e 2 da US1: vende gasolina comum, etanol e diesel S10; o diesel não tem coleta. */
const cenario1: DetalhePostoDados = {
  ...base,
  combustiveisCadastro: ["gasolina_comum", "etanol", "diesel_s10"],
  historicos: {
    gasolina_comum: [coleta("2026-10-20", 6590), coleta("2026-10-13", 6490)],
    etanol: [coleta("2026-10-20", 4590), coleta("2026-10-13", 4490)],
  },
};

/** Só gasolina comum, para os casos da 001 que continuam valendo no combustível em foco. */
const soGasolina = (...coletas: ReturnType<typeof coleta>[]): DetalhePostoDados => ({
  ...base,
  combustiveisCadastro: ["gasolina_comum"],
  historicos: coletas.length > 0 ? { gasolina_comum: coletas } : {},
});

const comGnv: DetalhePostoDados = {
  ...base,
  combustiveisCadastro: ["gasolina_comum", "gnv"],
  historicos: { gnv: [coleta("2026-10-20", 4990), coleta("2026-10-13", 4890)] },
};

describe("montarDetalheVM: a tabela de combustíveis", () => {
  it("cenário 1: cada combustível que o posto vende, na ordem fixa, com preço, data, idade e fonte, ou 'sem preço'", () => {
    expect(montarDetalheVM(cenario1, HOJE, "gasolina_comum").combustiveis).toEqual([
      {
        combustivel: "gasolina_comum",
        nome: "Gasolina comum",
        semPreco: false,
        preco: `R$${NBSP}6,59`,
        precoAcessivel: `R$${NBSP}6,59`,
        data: "20/10/2026",
        idade: "há 7 dias",
        idadeAntiga: false,
        fonte: FONTE,
        fonteCurta: "ANP",
        variacao: {
          texto: `+R$${NBSP}0,10 (+1,5%) desde 13/10/2026`,
          acessivel: `+R$${NBSP}0,10 (+1,5%) desde 13/10/2026`,
        },
      },
      {
        combustivel: "etanol",
        nome: "Etanol",
        semPreco: false,
        preco: `R$${NBSP}4,59`,
        precoAcessivel: `R$${NBSP}4,59`,
        data: "20/10/2026",
        idade: "há 7 dias",
        idadeAntiga: false,
        fonte: FONTE,
        fonteCurta: "ANP",
        // Cenário 2: calculada só com as coletas de etanol.
        variacao: {
          texto: `+R$${NBSP}0,10 (+2,2%) desde 13/10/2026`,
          acessivel: `+R$${NBSP}0,10 (+2,2%) desde 13/10/2026`,
        },
      },
      { combustivel: "diesel_s10", nome: "Diesel S10", semPreco: true, idadeAntiga: false, variacao: null },
    ]);
  });

  it("cenário 3: sem GNV no cadastro e sem coleta de GNV, o GNV não aparece", () => {
    const nomes = montarDetalheVM(cenario1, HOJE, "gasolina_comum").combustiveis.map((c) => c.combustivel);
    expect(nomes).not.toContain("gnv");
  });

  it("cenário 4: o GNV mostra o preço e a variação por m³, e a versão acessível diz 'por metro cúbico' (R9)", () => {
    const gnv = montarDetalheVM(comGnv, HOJE, "gnv").combustiveis.find((c) => c.combustivel === "gnv");
    expect(gnv).toMatchObject({
      preco: `R$${NBSP}4,99/m³`,
      precoAcessivel: `R$${NBSP}4,99 por metro cúbico`,
      variacao: {
        texto: `+R$${NBSP}0,10/m³ (+2,0%) desde 13/10/2026`,
        acessivel: `+R$${NBSP}0,10 por metro cúbico (+2,0%) desde 13/10/2026`,
      },
    });
  });

  it("uma coleta só: a linha tem preço e não tem variação", () => {
    const [linha] = montarDetalheVM(soGasolina(coleta("2026-10-20", 6590)), HOJE, "gasolina_comum").combustiveis;
    expect(linha).toMatchObject({ semPreco: false, preco: `R$${NBSP}6,59`, variacao: null });
  });

  it("a coleta prevalece: uma coleta de GNV sem GNV no cadastro faz o GNV aparecer (R3)", () => {
    const dados: DetalhePostoDados = { ...cenario1, historicos: { ...cenario1.historicos, gnv: [coleta("2026-10-20", 4990)] } };
    const nomes = montarDetalheVM(dados, HOJE, "gasolina_comum").combustiveis.map((c) => c.combustivel);
    expect(nomes).toEqual(["gasolina_comum", "etanol", "diesel_s10", "gnv"]);
  });

  it("cenário 6: a coleta de etanol com mais de 28 dias continua visível, com a idade em destaque", () => {
    const dados: DetalhePostoDados = { ...cenario1, historicos: { etanol: [coleta("2026-09-22", 4590)] } };
    const etanol = montarDetalheVM(dados, HOJE, "gasolina_comum").combustiveis.find((c) => c.combustivel === "etanol");
    expect(etanol).toMatchObject({ preco: `R$${NBSP}4,59`, idade: "há 5 semanas", idadeAntiga: true });
  });

  it("segue a ordem fixa mesmo com o cadastro e os históricos fora de ordem (FR-007)", () => {
    const dados: DetalhePostoDados = {
      ...base,
      combustiveisCadastro: ["gnv", "diesel_s10", "etanol", "gasolina_comum"],
      historicos: { gnv: [coleta("2026-10-20", 4990)], etanol: [coleta("2026-10-20", 4590)], gasolina_comum: [coleta("2026-10-20", 6590)] },
    };
    const vm = montarDetalheVM(dados, HOJE, "gasolina_comum");
    expect(vm.combustiveis.map((c) => c.combustivel)).toEqual(["gasolina_comum", "etanol", "diesel_s10", "gnv"]);
    expect(vm.historicos.map((h) => h.combustivel)).toEqual(["gasolina_comum", "etanol", "gnv"]);
  });

  it("nada é copiado entre combustíveis: o combustível vendido sem coleta fica 'sem preço' (FR-006)", () => {
    const vm = montarDetalheVM(cenario1, HOJE, "diesel_s10");
    const diesel = vm.combustiveis.find((c) => c.combustivel === "diesel_s10");
    expect(diesel?.preco).toBeUndefined();
    expect(vm.precoAtual).toBeNull();
  });
});

describe("montarDetalheVM: o combustível em foco (FR-012, R6)", () => {
  it("o escolhido que o posto vende fica em foco, e o destaque e o Gasosinha falam dele", () => {
    // A comparação etanol × gasolina tem os testes dela, mais abaixo (US3).
    const { combustiveis, historicos, comparacaoEtanol, ...vm } = montarDetalheVM(cenario1, HOJE, "etanol");
    expect(combustiveis).toHaveLength(3);
    expect(historicos).toHaveLength(2);
    expect(comparacaoEtanol).not.toBeNull();
    expect(vm).toEqual({
      cnpj: "11694577000167",
      nome: "IGUEP INCORPORADORA GUEDES PEREIRA LTDA",
      bandeira: "VIBRA",
      endereco: "AVENIDA ENG ABDIAS DE CARVALHO, 1142 · PRADO · Recife",
      avisoInativo: null,
      emFoco: { combustivel: "etanol", nome: "Etanol" },
      semCombustivel: null,
      semPreco: false,
      textoSemPreco: null,
      precoAtual: `R$${NBSP}4,59`,
      precoAtualAcessivel: `R$${NBSP}4,59`,
      dataAtual: "20/10/2026",
      idadeTexto: "coletado há 7 dias",
      idadeAntiga: false,
      fonte: FONTE,
      variacaoPercentual: "+2,2%",
      direcaoVariacao: "subiu",
      reacao: "subiu",
      textoReacao: `Etanol subiu R$${NBSP}0,10 (+2,2%) desde 13/10/2026`,
    });
  });

  it("o escolhido que o posto não vende: o foco vai para o primeiro combustível que ele vende", () => {
    const vm = montarDetalheVM(cenario1, HOJE, "gnv");
    expect(vm.emFoco).toEqual({ combustivel: "gasolina_comum", nome: "Gasolina comum" });
    expect(vm.precoAtual).toBe(`R$${NBSP}6,59`);
  });

  it("o primeiro que o posto vende pode não ter coleta: o foco fica nele, 'sem preço'", () => {
    const dados: DetalhePostoDados = { ...base, combustiveisCadastro: ["diesel_s10", "gnv"], historicos: { gnv: [coleta("2026-10-20", 4990)] } };
    const vm = montarDetalheVM(dados, HOJE, "gasolina_comum");
    expect(vm.emFoco).toEqual({ combustivel: "diesel_s10", nome: "Diesel S10" });
    expect(vm.semPreco).toBe(true);
  });

  it("o foco vendido sem coleta: 'sem preço', com o texto que cita o combustível e o Gasosinha neutro", () => {
    expect(montarDetalheVM(cenario1, HOJE, "diesel_s10")).toMatchObject({
      emFoco: { combustivel: "diesel_s10", nome: "Diesel S10" },
      semPreco: true,
      textoSemPreco: "A ANP ainda não coletou o preço de diesel S10 neste posto.",
      precoAtual: null,
      precoAtualAcessivel: null,
      dataAtual: null,
      idadeTexto: null,
      idadeAntiga: false,
      fonte: null,
      variacaoPercentual: null,
      direcaoVariacao: null,
      reacao: "neutro",
      textoReacao: "Sem preço coletado",
    });
  });

  it("o GNV em foco: o preço do destaque leva a unidade, com a versão acessível, e o Gasosinha também", () => {
    expect(montarDetalheVM(comGnv, HOJE, "gnv")).toMatchObject({
      emFoco: { combustivel: "gnv", nome: "GNV" },
      precoAtual: `R$${NBSP}4,99/m³`,
      precoAtualAcessivel: `R$${NBSP}4,99 por metro cúbico`,
      textoReacao: `GNV subiu R$${NBSP}0,10/m³ (+2,0%) desde 13/10/2026`,
    });
  });

  it("posto sem nenhum dos seis e sem coleta: sem tabela, sem foco, sem preço em destaque e o texto do caso de borda", () => {
    const vm = montarDetalheVM({ ...base, combustiveisCadastro: [], historicos: {} }, HOJE, "etanol");
    expect(vm).toMatchObject({
      combustiveis: [],
      historicos: [],
      emFoco: null,
      semCombustivel: "O cadastro da ANP não lista nenhum dos seis combustíveis para este posto.",
      semPreco: true,
      textoSemPreco: null,
      precoAtual: null,
      reacao: "neutro",
    });
  });

  it("os casos da 001 continuam valendo no combustível em foco", () => {
    const umaColeta = montarDetalheVM(soGasolina(coleta("2026-10-20", 6590)), HOJE, "gasolina_comum");
    expect(umaColeta).toMatchObject({
      variacaoPercentual: null,
      direcaoVariacao: null,
      reacao: "neutro",
      textoReacao: "Ainda não há coleta anterior para comparar",
      idadeTexto: "coletado há 7 dias",
    });
    expect(montarDetalheVM(soGasolina(coleta(HOJE, 6590)), HOJE, "gasolina_comum").idadeTexto).toBe("coletado hoje");

    const queda = montarDetalheVM(soGasolina(coleta("2026-10-20", 6390), coleta("2026-10-13", 6590)), HOJE, "gasolina_comum");
    expect(queda).toMatchObject({ direcaoVariacao: "caiu", reacao: "caiu" });
    expect(queda.textoReacao).toBe(`Gasolina comum caiu R$${NBSP}0,20 (−3,0%) desde 13/10/2026`);

    const estavel = montarDetalheVM(soGasolina(coleta("2026-10-20", 6490), coleta("2026-10-13", 6490)), HOJE, "gasolina_comum");
    expect(estavel).toMatchObject({ direcaoVariacao: "igual", variacaoPercentual: "0,0%", reacao: "estavel" });
    expect(estavel.textoReacao).toBe("Mesmo preço da coleta de 13/10/2026");
  });
});

describe("montarDetalheVM: os históricos por combustível", () => {
  const variasColetas = soGasolina(coleta("2026-09-22", 6590), coleta("2026-09-15", 6490), coleta("2026-09-08", 6490));

  it("só os combustíveis com coleta, cada um com o histórico da mais recente para a mais antiga", () => {
    const { historicos } = montarDetalheVM(cenario1, HOJE, "gasolina_comum");
    expect(historicos.map(({ combustivel, nome, historico }) => ({ combustivel, nome, historico }))).toEqual([
      {
        combustivel: "gasolina_comum",
        nome: "Gasolina comum",
        historico: [
          { data: "20/10/2026", preco: `R$${NBSP}6,59` },
          { data: "13/10/2026", preco: `R$${NBSP}6,49` },
        ],
      },
      {
        combustivel: "etanol",
        nome: "Etanol",
        historico: [
          { data: "20/10/2026", preco: `R$${NBSP}4,59` },
          { data: "13/10/2026", preco: `R$${NBSP}4,49` },
        ],
      },
    ]);
  });

  it("o gráfico vem com as datas das pontas, as marcas do eixo e a descrição, que cita o combustível", () => {
    const [{ grafico }] = montarDetalheVM(variasColetas, HOJE, "gasolina_comum").historicos;
    expect(grafico).toMatchObject({ inicio: "08/09", fim: "22/09" });
    expect(grafico?.pontos).toHaveLength(3);
    expect(grafico?.rotulosY.map((r) => r.texto)).toEqual(["6,50", "6,55", "6,60"]);
    expect(grafico?.referenciaY).toBe(grafico?.pontos[1].y);
    expect(grafico?.descricao).toBe(
      `Gasolina comum, preço por coleta: 08/09, R$${NBSP}6,49; 15/09, R$${NBSP}6,49; 22/09, R$${NBSP}6,59. A linha tracejada marca a coleta anterior.`,
    );
  });

  it("a grade de variações mostra a diferença de cada coleta para a anterior, com a direção", () => {
    const [{ variacoesColetas }] = montarDetalheVM(variasColetas, HOJE, "gasolina_comum").historicos;
    expect(variacoesColetas).toEqual([
      { data: "15/09", texto: "0,00", direcao: "igual" },
      { data: "22/09", texto: "+0,10", direcao: "subiu" },
    ]);
  });

  it("uma coleta só: sem gráfico e sem grade", () => {
    const [historico] = montarDetalheVM(soGasolina(coleta("2026-10-20", 6590)), HOJE, "gasolina_comum").historicos;
    expect(historico.grafico).toBeNull();
    expect(historico.variacoesColetas).toEqual([]);
  });

  it("o GNV: o histórico e os rótulos do gráfico levam '/m³', e a descrição diz 'por metro cúbico'", () => {
    const [gnv] = montarDetalheVM(comGnv, HOJE, "gnv").historicos;
    expect(gnv.historico[0]).toEqual({ data: "20/10/2026", preco: `R$${NBSP}4,99/m³` });
    expect(gnv.grafico?.rotulosY.length).toBeGreaterThan(0);
    for (const rotulo of gnv.grafico?.rotulosY ?? []) expect(rotulo.texto).toMatch(/^\d+,\d{2}\/m³$/);
    expect(gnv.grafico?.descricao).toBe(
      `GNV, preço por coleta: 13/10, R$${NBSP}4,89 por metro cúbico; 20/10, R$${NBSP}4,99 por metro cúbico. A linha tracejada marca a coleta anterior.`,
    );
  });
});

describe("montarDetalheVM: etanol compensa? (US3, FR-019 a FR-021)", () => {
  const AVISO = "A regra dos 70% é uma referência geral: o rendimento varia com o carro.";
  const SEM_PAR = "Não há coleta de etanol e de gasolina comum na mesma data para comparar.";
  const comEtanolEGasolina = (etanol: ReturnType<typeof coleta>[], gasolina: ReturnType<typeof coleta>[]): DetalhePostoDados => ({
    ...base,
    combustiveisCadastro: ["gasolina_comum", "etanol"],
    historicos: { gasolina_comum: gasolina, etanol },
  });

  it("cenário 1: o par em 20/10 dá 68,1%, e o etanol compensa, com a data e o aviso da regra geral", () => {
    const dados = comEtanolEGasolina([coleta("2026-10-20", 4490)], [coleta("2026-10-20", 6590)]);
    expect(montarDetalheVM(dados, HOJE, "gasolina_comum").comparacaoEtanol).toEqual({
      texto: "O etanol custa 68,1% do preço da gasolina comum. Pela regra dos 70%, o etanol compensa. Coletas de 20/10/2026.",
      aviso: AVISO,
      idade: "há 7 dias",
      idadeAntiga: false,
    });
  });

  it("cenário 2: 72,7%, e a gasolina compensa", () => {
    const dados = comEtanolEGasolina([coleta("2026-10-20", 4790)], [coleta("2026-10-20", 6590)]);
    expect(montarDetalheVM(dados, HOJE, "etanol").comparacaoEtanol).toMatchObject({
      texto: "O etanol custa 72,7% do preço da gasolina comum. Pela regra dos 70%, a gasolina compensa. Coletas de 20/10/2026.",
    });
  });

  it("não depende do combustível em foco: é a mesma com qualquer escolha", () => {
    const dados = comEtanolEGasolina([coleta("2026-10-20", 4490)], [coleta("2026-10-20", 6590)]);
    const comGasolina = montarDetalheVM(dados, HOJE, "gasolina_comum").comparacaoEtanol;
    expect(montarDetalheVM(dados, HOJE, "etanol").comparacaoEtanol).toEqual(comGasolina);
    expect(montarDetalheVM(dados, HOJE, "gnv").comparacaoEtanol).toEqual(comGasolina);
  });

  it("cenário 4: o par com mais de 28 dias aparece com a data e a idade em destaque", () => {
    // O etanol de 20/10 não tem par; o par mais recente é o de 22/09, há 35 dias.
    const dados = comEtanolEGasolina([coleta("2026-10-20", 4390), coleta("2026-09-22", 4490)], [coleta("2026-09-22", 6590)]);
    expect(montarDetalheVM(dados, HOJE, "gasolina_comum").comparacaoEtanol).toEqual({
      texto: "O etanol custa 68,1% do preço da gasolina comum. Pela regra dos 70%, o etanol compensa. Coletas de 22/09/2026.",
      aviso: AVISO,
      idade: "há 5 semanas",
      idadeAntiga: true,
    });
  });

  it("28 dias ainda não é antiga (FR-011 da 001)", () => {
    const dados = comEtanolEGasolina([coleta("2026-09-29", 4490)], [coleta("2026-09-29", 6590)]);
    expect(montarDetalheVM(dados, HOJE, "gasolina_comum").comparacaoEtanol).toMatchObject({ idadeAntiga: false });
  });

  it("cenário 3: vende os dois e não há coleta na mesma data → a frase de que não há par, sem comparação", () => {
    const dados = comEtanolEGasolina([coleta("2026-10-20", 4490)], [coleta("2026-10-13", 6590)]);
    expect(montarDetalheVM(dados, HOJE, "gasolina_comum").comparacaoEtanol).toEqual({ semPar: SEM_PAR });
  });

  it("vende os dois, mas um deles nunca foi coletado → a frase de que não há par", () => {
    expect(montarDetalheVM(cenario1, HOJE, "gasolina_comum").comparacaoEtanol).not.toHaveProperty("semPar");
    const semEtanolColetado = comEtanolEGasolina([], [coleta("2026-10-20", 6590)]);
    expect(montarDetalheVM(semEtanolColetado, HOJE, "gasolina_comum").comparacaoEtanol).toEqual({ semPar: SEM_PAR });
  });

  it("a coleta prevalece: com par e sem etanol no cadastro, a comparação aparece (R3)", () => {
    const dados: DetalhePostoDados = {
      ...base,
      combustiveisCadastro: ["gasolina_comum"],
      historicos: { gasolina_comum: [coleta("2026-10-20", 6590)], etanol: [coleta("2026-10-20", 4490)] },
    };
    expect(montarDetalheVM(dados, HOJE, "gasolina_comum").comparacaoEtanol).toMatchObject({ idadeAntiga: false });
  });

  it("não vende os dois → nada aparece", () => {
    expect(montarDetalheVM(soGasolina(coleta("2026-10-20", 6590)), HOJE, "gasolina_comum").comparacaoEtanol).toBeNull();
    expect(montarDetalheVM(comGnv, HOJE, "gnv").comparacaoEtanol).toBeNull();
    expect(montarDetalheVM({ ...base, combustiveisCadastro: [], historicos: {} }, HOJE, "etanol").comparacaoEtanol).toBeNull();
    const soEtanol: DetalhePostoDados = { ...base, combustiveisCadastro: ["etanol"], historicos: { etanol: [coleta("2026-10-20", 4490)] } };
    expect(montarDetalheVM(soEtanol, HOJE, "etanol").comparacaoEtanol).toBeNull();
  });
});

describe("montarDetalheVM: cadastro do posto", () => {
  it("posto inativo: aviso de que não consta mais como autorizado", () => {
    expect(montarDetalheVM({ ...cenario1, ativo: false }, HOJE, "gasolina_comum").avisoInativo).toBe(
      "Este posto não consta mais como autorizado pela ANP.",
    );
  });

  it("bandeira nula → 'bandeira não informada'; sem bairro, o endereço não tem o separador a mais", () => {
    const vm = montarDetalheVM({ ...cenario1, bandeira: null, bairro: null }, HOJE, "gasolina_comum");
    expect(vm.bandeira).toBe("bandeira não informada");
    expect(vm.endereco).toBe("AVENIDA ENG ABDIAS DE CARVALHO, 1142 · Recife");
  });
});

describe("montarMetadadosPosto (R6)", () => {
  it("lista cada combustível com coleta, com preço e data, e a fonte no fim (Princípio I)", () => {
    expect(montarMetadadosPosto(cenario1)).toEqual({
      titulo: "IGUEP INCORPORADORA GUEDES PEREIRA LTDA — Gasosinha",
      descricao: `Gasolina comum R$${NBSP}6,59 (20/10/2026) · Etanol R$${NBSP}4,59 (20/10/2026) · ANP`,
    });
  });

  it("o GNV leva a unidade", () => {
    expect(montarMetadadosPosto(comGnv).descricao).toBe(`GNV R$${NBSP}4,99/m³ (20/10/2026) · ANP`);
  });

  it("sem coleta → 'Sem preço coletado'", () => {
    expect(montarMetadadosPosto({ ...cenario1, historicos: {} }).descricao).toBe("Sem preço coletado");
  });
});
