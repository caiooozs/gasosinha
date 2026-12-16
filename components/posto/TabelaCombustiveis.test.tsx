import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { CombustivelDetalheVM } from "@/features/postos/domain/detalhe";
import { TabelaCombustiveis } from "./TabelaCombustiveis";

const NBSP = " ";
const FONTE = "ANP – Levantamento de Preços de Combustíveis";

const linhas: CombustivelDetalheVM[] = [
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
    variacao: { texto: `+R$${NBSP}0,10 (+1,5%) desde 13/10/2026`, acessivel: `+R$${NBSP}0,10 (+1,5%) desde 13/10/2026` },
  },
  {
    combustivel: "etanol",
    nome: "Etanol",
    semPreco: false,
    preco: `R$${NBSP}4,59`,
    precoAcessivel: `R$${NBSP}4,59`,
    data: "22/09/2026",
    idade: "há 5 semanas",
    idadeAntiga: true,
    fonte: FONTE,
    fonteCurta: "ANP",
    variacao: null,
  },
  { combustivel: "diesel_s10", nome: "Diesel S10", semPreco: true, idadeAntiga: false, variacao: null },
  {
    combustivel: "gnv",
    nome: "GNV",
    semPreco: false,
    preco: `R$${NBSP}4,99/m³`,
    precoAcessivel: `R$${NBSP}4,99 por metro cúbico`,
    data: "20/10/2026",
    idade: "há 7 dias",
    idadeAntiga: false,
    fonte: FONTE,
    fonteCurta: "ANP",
    variacao: {
      texto: `+R$${NBSP}0,10/m³ (+2,0%) desde 13/10/2026`,
      acessivel: `+R$${NBSP}0,10 por metro cúbico (+2,0%) desde 13/10/2026`,
    },
  },
];

const linhaDe = (nome: string) => screen.getByRole("rowheader", { name: nome }).closest("tr") as HTMLTableRowElement;
const textoSrOnly = (elemento: Element) => [...elemento.querySelectorAll(".sr-only")].map((e) => e.textContent).join(" | ");

describe("TabelaCombustiveis", () => {
  it("é uma tabela com a legenda e os cabeçalhos das colunas", () => {
    render(<TabelaCombustiveis linhas={linhas} emFoco="gasolina_comum" />);
    const tabela = screen.getByRole("table", { name: "Preços por combustível" });
    expect(within(tabela).getAllByRole("columnheader").map((c) => c.textContent)).toEqual(["Combustível", "Preço", "Coleta", "Variação"]);
  });

  it("uma linha por combustível, na ordem recebida, com o nome como cabeçalho da linha", () => {
    render(<TabelaCombustiveis linhas={linhas} emFoco="gasolina_comum" />);
    expect(screen.getAllByRole("rowheader").map((c) => c.textContent)).toEqual(["Gasolina comum", "Etanol", "Diesel S10", "GNV"]);
  });

  it("mostra os textos do VM como vieram, sem formatar nada", () => {
    render(<TabelaCombustiveis linhas={linhas} emFoco="gasolina_comum" />);
    const gasolina = linhaDe("Gasolina comum");
    expect(gasolina.textContent).toContain(`R$${NBSP}6,59`);
    expect(gasolina.textContent).toContain("20/10/2026");
    expect(gasolina.textContent).toContain("há 7 dias");
    expect(gasolina.textContent).toContain(`+R$${NBSP}0,10 (+1,5%) desde 13/10/2026`);
  });

  it("'sem preço' é texto, e não um traço (FR-008)", () => {
    render(<TabelaCombustiveis linhas={linhas} emFoco="gasolina_comum" />);
    const diesel = linhaDe("Diesel S10");
    expect(diesel.textContent).toContain("sem preço");
    expect(diesel.textContent).not.toContain("R$");
  });

  it("a fonte: a sigla visível e o nome completo para leitores de tela (Princípio I)", () => {
    render(<TabelaCombustiveis linhas={linhas} emFoco="gasolina_comum" />);
    const gasolina = linhaDe("Gasolina comum");
    expect(within(gasolina).getByText("ANP")).toBeTruthy();
    expect(textoSrOnly(gasolina)).toContain(`Fonte: ${FONTE}`);
  });

  it("a coleta antiga tem o ícone e o texto 'coleta antiga' (FR-029)", () => {
    render(<TabelaCombustiveis linhas={linhas} emFoco="gasolina_comum" />);
    const etanol = linhaDe("Etanol");
    expect(etanol.textContent).toContain("coleta antiga");
    expect(etanol.querySelector('[data-icone="relogio"]')).not.toBeNull();
    expect(linhaDe("Gasolina comum").textContent).not.toContain("coleta antiga");
  });

  it("sem coleta anterior, a variação diz que não há com o que comparar", () => {
    render(<TabelaCombustiveis linhas={linhas} emFoco="gasolina_comum" />);
    expect(linhaDe("Etanol").textContent).toContain("sem coleta anterior");
  });

  it("a linha em foco tem o destaque e o texto 'em foco' para leitores de tela", () => {
    render(<TabelaCombustiveis linhas={linhas} emFoco="etanol" />);
    const etanol = linhaDe("Etanol");
    expect(etanol.getAttribute("data-em-foco")).toBe("true");
    expect(textoSrOnly(etanol)).toContain("em foco");
    const gasolina = linhaDe("Gasolina comum");
    expect(gasolina.getAttribute("data-em-foco")).toBe("false");
    expect(textoSrOnly(gasolina)).not.toContain("em foco");
  });

  it("o GNV: o visível com '/m³' fica escondido dos leitores de tela, que leem 'por metro cúbico' (R9)", () => {
    render(<TabelaCombustiveis linhas={linhas} emFoco="gasolina_comum" />);
    const gnv = linhaDe("GNV");
    const visivelPreco = within(gnv).getByText(`R$${NBSP}4,99/m³`, { normalizer: (t) => t });
    expect(visivelPreco.closest("[aria-hidden='true']")).not.toBeNull();
    const visivelVariacao = within(gnv).getByText(`+R$${NBSP}0,10/m³ (+2,0%) desde 13/10/2026`, { normalizer: (t) => t });
    expect(visivelVariacao.closest("[aria-hidden='true']")).not.toBeNull();

    expect(within(gnv).getByRole("cell", { name: /4,99 por metro cúbico/ })).toBeTruthy();
    expect(within(gnv).getByRole("cell", { name: /0,10 por metro cúbico \(\+2,0%\) desde 13\/10\/2026/ })).toBeTruthy();
  });

  it("cenário 7: cada célula de preço é lida com o valor e a fonte, e a de coleta com a data completa", () => {
    render(<TabelaCombustiveis linhas={linhas} emFoco="gasolina_comum" />);
    const gasolina = linhaDe("Gasolina comum");
    expect(within(gasolina).getByRole("cell", { name: new RegExp(`6,59.*Fonte: ${FONTE}`) })).toBeTruthy();
    expect(within(gasolina).getByRole("cell", { name: /20\/10\/2026/ })).toBeTruthy();
  });
});
