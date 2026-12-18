import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ComparacaoEtanolVM } from "@/features/postos/domain/detalhe";
import { ComparacaoEtanol } from "./ComparacaoEtanol";

const AVISO = "A regra dos 70% é uma referência geral: o rendimento varia com o carro.";
const SEM_PAR = "Não há coleta de etanol e de gasolina comum na mesma data para comparar.";
const TEXTO_ETANOL = "O etanol custa 68,1% do preço da gasolina comum. Pela regra dos 70%, o etanol compensa. Coletas de 20/10/2026.";
const TEXTO_GASOLINA = "O etanol custa 72,7% do preço da gasolina comum. Pela regra dos 70%, a gasolina compensa. Coletas de 20/10/2026.";

const comPar: ComparacaoEtanolVM = { texto: TEXTO_ETANOL, aviso: AVISO, idade: "há 7 dias", idadeAntiga: false };
const textoSrOnly = (elemento: Element) => [...elemento.querySelectorAll(".sr-only")].map((e) => e.textContent).join(" | ");

describe("ComparacaoEtanol (US3, FR-019 a FR-021)", () => {
  it("tem o título da seção e mostra o texto e o aviso do VM como texto", () => {
    render(<ComparacaoEtanol vm={comPar} />);
    expect(screen.getByRole("heading", { name: "Etanol compensa?" })).toBeTruthy();
    expect(screen.getByText(TEXTO_ETANOL).textContent).toBe(TEXTO_ETANOL);
    expect(screen.getByText(AVISO).textContent).toBe(AVISO);
  });

  it("o ícone é decorativo: aria-hidden", () => {
    const { container } = render(<ComparacaoEtanol vm={comPar} />);
    const icones = [...container.querySelectorAll("svg")];
    expect(icones.length).toBeGreaterThan(0);
    for (const icone of icones) expect(icone.getAttribute("aria-hidden")).toBe("true");
  });

  it("a conclusão está no texto, e não só na cor: as duas conclusões só mudam o texto", () => {
    const { container, unmount } = render(<ComparacaoEtanol vm={comPar} />);
    const marcacaoEtanol = container.innerHTML.replace(TEXTO_ETANOL, "TEXTO");
    unmount();

    const gasolina = render(<ComparacaoEtanol vm={{ ...comPar, texto: TEXTO_GASOLINA }} />);
    expect(screen.getByText(/a gasolina compensa/).textContent).toBe(TEXTO_GASOLINA);
    expect(gasolina.container.innerHTML.replace(TEXTO_GASOLINA, "TEXTO")).toBe(marcacaoEtanol);
  });

  it("nada do texto fica escondido dos leitores de tela (FR-021)", () => {
    const { container } = render(<ComparacaoEtanol vm={comPar} />);
    expect(container.querySelector("[aria-hidden='true']:not(svg)")).toBeNull();
    expect(textoSrOnly(container)).toBe("");
  });

  it("com semPar, mostra só a frase: sem aviso, sem ícone e sem idade", () => {
    const { container } = render(<ComparacaoEtanol vm={{ semPar: SEM_PAR }} />);
    expect(screen.getByText(SEM_PAR).textContent).toBe(SEM_PAR);
    expect(screen.queryByText(AVISO)).toBeNull();
    expect(container.querySelector("svg")).toBeNull();
    expect(container.textContent).toBe(`Etanol compensa?${SEM_PAR}`);
  });

  it("sem idadeAntiga, a idade não aparece: a data já está no texto", () => {
    const { container } = render(<ComparacaoEtanol vm={comPar} />);
    expect(container.textContent).not.toContain("há 7 dias");
    expect(container.querySelector("[data-icone='relogio']")).toBeNull();
  });

  it("com idadeAntiga, mostra o destaque de coleta antiga com ícone e texto, como na 001", () => {
    const antiga: ComparacaoEtanolVM = {
      texto: "O etanol custa 68,1% do preço da gasolina comum. Pela regra dos 70%, o etanol compensa. Coletas de 22/09/2026.",
      aviso: AVISO,
      idade: "há 5 semanas",
      idadeAntiga: true,
    };
    const { container } = render(<ComparacaoEtanol vm={antiga} />);
    const relogio = container.querySelector("[data-icone='relogio']");
    expect(relogio?.getAttribute("aria-hidden")).toBe("true");
    const selo = relogio?.parentElement as HTMLElement;
    expect(selo.textContent).toContain("há 5 semanas");
    expect(selo.textContent).toContain("coleta antiga");
  });
});
