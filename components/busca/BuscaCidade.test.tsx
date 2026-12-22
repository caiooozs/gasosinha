import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { BuscaCidade } from "./BuscaCidade";

// O cmdk mede a lista e rola até o item; o jsdom não tem nenhum dos dois.
beforeAll(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  Element.prototype.scrollIntoView = () => {};
});

const campo = () => screen.getByRole("combobox", { name: "Buscar cidade da Região Metropolitana do Recife" });

describe("BuscaCidade: o estado do campo para o leitor de tela (D13)", () => {
  // O cmdk diz sempre `aria-expanded="true"` e aponta para a lista, que só existe enquanto se digita.
  it("sem resultados à vista, o campo está recolhido e não aponta para uma lista que não existe", async () => {
    render(<BuscaCidade variante="painel" aoSelecionar={() => {}} />);
    expect(campo().getAttribute("aria-expanded")).toBe("false");
    expect(campo().hasAttribute("aria-controls")).toBe(false);

    await userEvent.click(campo());
    expect(campo().getAttribute("aria-expanded")).toBe("false");
  });

  it("com resultados, o campo está expandido e aponta para a lista", async () => {
    render(<BuscaCidade variante="painel" aoSelecionar={() => {}} />);
    await userEvent.type(campo(), "olinda");
    expect(campo().getAttribute("aria-expanded")).toBe("true");
    expect(campo().getAttribute("aria-controls")).toBe(screen.getByRole("listbox").id);
  });

  it("Esc fecha os resultados e recolhe o campo, sem apontar para o que sumiu", async () => {
    render(<BuscaCidade variante="painel" aoSelecionar={() => {}} />);
    await userEvent.type(campo(), "olinda{Escape}");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(campo().getAttribute("aria-expanded")).toBe("false");
    expect(campo().hasAttribute("aria-controls")).toBe(false);
    expect(campo().hasAttribute("aria-activedescendant")).toBe(false);
  });

  it("digitar e apertar Enter continua escolhendo a cidade", async () => {
    const aoSelecionar = vi.fn();
    render(<BuscaCidade variante="painel" aoSelecionar={aoSelecionar} />);
    await userEvent.type(campo(), "olinda{Enter}");
    expect(aoSelecionar).toHaveBeenCalledTimes(1);
  });
});
