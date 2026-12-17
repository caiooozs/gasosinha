import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { COMBUSTIVEIS } from "@/features/combustiveis/domain/combustiveis";
import { AnuncioCombustivel } from "./AnuncioCombustivel";
import { FolhaCombustivel } from "./FolhaCombustivel";
import { SeletorCombustivel } from "./SeletorCombustivel";

const OPCOES = COMBUSTIVEIS.map(({ id, nome }) => ({ id, nome }));

describe("SeletorCombustivel (R8)", () => {
  it("é um grupo de rádios 'Combustível', com os seis nomes do FR-022 na ordem fixa e o escolhido marcado", () => {
    render(<SeletorCombustivel valor="etanol" opcoes={OPCOES} onEscolher={() => {}} />);
    const grupo = screen.getByRole("radiogroup", { name: "Combustível" });
    const radios = screen.getAllByRole("radio");
    expect(grupo).toBeTruthy();
    expect(radios.map((r) => r.textContent)).toEqual(["Gasolina comum", "Gasolina aditivada", "Etanol", "Diesel S10", "Diesel S500", "GNV"]);
    expect(screen.getByRole("radio", { name: "Etanol" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("radio", { name: "Gasolina comum" }).getAttribute("aria-checked")).toBe("false");
  });

  it("o escolhido tem a marca, além da cor (Princípio VII)", () => {
    render(<SeletorCombustivel valor="etanol" opcoes={OPCOES} onEscolher={() => {}} />);
    expect(screen.getByRole("radio", { name: "Etanol" }).querySelector('[data-icone="marcado"]')).not.toBeNull();
    expect(screen.getByRole("radio", { name: "GNV" }).querySelector('[data-icone="marcado"]')).toBeNull();
  });

  it("a seta para a direita move a escolha (teclado)", async () => {
    const onEscolher = vi.fn();
    render(<SeletorCombustivel valor="gasolina_comum" opcoes={OPCOES} onEscolher={onEscolher} />);
    screen.getByRole("radio", { name: "Gasolina comum" }).focus();
    // O Radix move o foco num setTimeout e só escolhe se a seta ainda estiver pressionada: num
    // teclado de verdade, a tecla sobe depois. Aqui, ela fica pressionada até a escolha.
    await userEvent.keyboard("{ArrowRight>}");
    await waitFor(() => expect(onEscolher).toHaveBeenCalledWith("gasolina_aditivada"));
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "Gasolina aditivada" }));
    await userEvent.keyboard("{/ArrowRight}");
  });

  it("clicar em 'GNV' escolhe o GNV", async () => {
    const onEscolher = vi.fn();
    render(<SeletorCombustivel valor="gasolina_comum" opcoes={OPCOES} onEscolher={onEscolher} />);
    await userEvent.click(screen.getByRole("radio", { name: "GNV" }));
    expect(onEscolher).toHaveBeenCalledWith("gnv");
  });

  it("o foco fica visível", () => {
    render(<SeletorCombustivel valor="gasolina_comum" opcoes={OPCOES} onEscolher={() => {}} />);
    expect(screen.getByRole("radio", { name: "Etanol" }).className).toContain("focus-visible:outline");
  });

  it("mobile first: chips de 44 px que quebram linha em vez de cortar o nome (FR-022)", () => {
    render(<SeletorCombustivel valor="gasolina_comum" opcoes={OPCOES} onEscolher={() => {}} />);
    expect(screen.getByRole("radiogroup").className).toContain("flex-wrap");
    const chip = screen.getByRole("radio", { name: "Gasolina aditivada" });
    expect(chip.className).toContain("min-h-11");
    expect(chip.className).not.toMatch(/truncate|text-ellipsis/);
  });
});

describe("AnuncioCombustivel (FR-018)", () => {
  it("põe o texto numa região aria-live polida", () => {
    render(<AnuncioCombustivel texto="Mostrando os preços de etanol" />);
    const regiao = screen.getByText("Mostrando os preços de etanol");
    expect(regiao.getAttribute("aria-live")).toBe("polite");
  });

  it("sem texto, a região continua no documento, vazia, para o próximo anúncio ser lido", () => {
    const { container } = render(<AnuncioCombustivel texto={null} />);
    expect(container.querySelector('[aria-live="polite"]')?.textContent).toBe("");
  });
});

describe("FolhaCombustivel (celular)", () => {
  it("aberta, é um diálogo 'Escolher combustível' com o seletor dentro", () => {
    render(
      <FolhaCombustivel aberta onFechar={() => {}}>
        <SeletorCombustivel valor="etanol" opcoes={OPCOES} onEscolher={() => {}} />
      </FolhaCombustivel>,
    );
    const folha = screen.getByRole("dialog", { name: "Escolher combustível" });
    expect(folha.querySelector('[role="radiogroup"]')).not.toBeNull();
  });

  it("fechada, não aparece", () => {
    render(<FolhaCombustivel aberta={false} onFechar={() => {}}>seletor</FolhaCombustivel>);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("Esc fecha", async () => {
    const onFechar = vi.fn();
    render(
      <FolhaCombustivel aberta onFechar={onFechar}>
        seletor
      </FolhaCombustivel>,
    );
    await userEvent.keyboard("{Escape}");
    expect(onFechar).toHaveBeenCalled();
  });

  it("'Fechar' fecha", async () => {
    const onFechar = vi.fn();
    render(
      <FolhaCombustivel aberta onFechar={onFechar}>
        seletor
      </FolhaCombustivel>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(onFechar).toHaveBeenCalled();
  });
});
