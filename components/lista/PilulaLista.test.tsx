import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { BotaoRecolherLista, PilulaCelular, PilulaLista, type PilulaCelularProps } from "./PilulaLista";

describe("PilulaCelular (D9)", () => {
  const base: PilulaCelularProps = {
    titulo: "8 postos",
    estado: "pronto",
    vazia: false,
    aberta: false,
    controla: "folha",
    onAbrir: () => {},
    onBuscar: () => {},
    onTentarDeNovo: () => {},
    onVerRegiaoInteira: () => {},
    combustivel: "Etanol",
    onTrocarCombustivel: () => {},
  };

  it("com postos: a contagem curta abre a lista, dizendo se ela está aberta; a busca fica ao lado", async () => {
    const onAbrir = vi.fn();
    const onBuscar = vi.fn();
    const { rerender } = render(<PilulaCelular {...base} onAbrir={onAbrir} onBuscar={onBuscar} />);
    const abrir = screen.getByRole("button", { name: "8 postos · Ver lista" });
    expect(abrir.getAttribute("aria-expanded")).toBe("false");
    expect(abrir.getAttribute("aria-controls")).toBe("folha");
    await userEvent.click(abrir);
    expect(onAbrir).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole("button", { name: "Buscar cidade da região" }));
    expect(onBuscar).toHaveBeenCalledTimes(1);
    rerender(<PilulaCelular {...base} aberta />);
    expect(screen.getByRole("button", { name: "8 postos · Ver lista" }).getAttribute("aria-expanded")).toBe("true");
  });

  it("carregando: avisa sem interromper, em role=status", () => {
    render(<PilulaCelular {...base} estado="carregando" vazia />);
    expect(screen.getByRole("status").textContent).toBe("Buscando os preços…");
    expect(screen.queryByRole("button", { name: /Ver lista/ })).toBeNull();
  });

  it("vazio: 'Nenhum posto aqui', com 'Ver a região inteira'", async () => {
    const onVerRegiaoInteira = vi.fn();
    render(<PilulaCelular {...base} vazia onVerRegiaoInteira={onVerRegiaoInteira} />);
    expect(screen.getByText("Nenhum posto aqui")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Ver a região inteira" }));
    expect(onVerRegiaoInteira).toHaveBeenCalledTimes(1);
  });

  it("erro sem postos: alerta, com 'Tentar de novo'", async () => {
    const onTentarDeNovo = vi.fn();
    render(<PilulaCelular {...base} estado="erro" vazia onTentarDeNovo={onTentarDeNovo} />);
    expect(screen.getByRole("alert").textContent).toContain("Não deu para carregar");
    await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(onTentarDeNovo).toHaveBeenCalledTimes(1);
  });

  it("erro com postos anteriores: a lista continua abrível", () => {
    render(<PilulaCelular {...base} estado="erro" />);
    expect(screen.getByRole("button", { name: "8 postos · Ver lista" })).toBeTruthy();
  });
  describe("o combustível escolhido (US2)", () => {
    it("mostra o combustível num botão 'Combustível: Etanol. Trocar', que chama onTrocarCombustivel", async () => {
      const onTrocarCombustivel = vi.fn();
      render(<PilulaCelular {...base} onTrocarCombustivel={onTrocarCombustivel} />);
      const trocar = screen.getByRole("button", { name: "Combustível: Etanol. Trocar" });
      expect(trocar.textContent).toContain("Etanol");
      expect(trocar.textContent).toContain("Trocar");
      await userEvent.click(trocar);
      expect(onTrocarCombustivel).toHaveBeenCalledTimes(1);
    });

    it("o botão do combustível continua lá em todos os estados, inclusive na área sem posto que venda o escolhido", () => {
      for (const extra of [{ estado: "carregando" as const, vazia: true }, { vazia: true }, { estado: "erro" as const, vazia: true }]) {
        const { unmount } = render(<PilulaCelular {...base} {...extra} combustivel="GNV" />);
        expect(screen.getByRole("button", { name: "Combustível: GNV. Trocar" })).toBeTruthy();
        unmount();
      }
    });

    it("mobile first: o combustível ocupa uma linha inteira, e o nome nunca é cortado (320 px)", () => {
      render(<PilulaCelular {...base} combustivel="Gasolina aditivada" />);
      const trocar = screen.getByRole("button", { name: "Combustível: Gasolina aditivada. Trocar" });
      expect(trocar.className).toContain("basis-full");
      expect(trocar.className).toContain("min-h-11");
      const nome = screen.getByText("Gasolina aditivada");
      expect(nome.className).not.toMatch(/truncate|text-ellipsis/);
    });

    // T077 (WCAG 2.5.3): o texto visível, palavra por palavra, está dentro do nome acessível. Sem o
    // espaço entre o nome e o "Trocar", o texto vira "EtanolTrocar", uma palavra que o nome não tem.
    it("o texto visível do botão do combustível está, palavra por palavra, no nome acessível", () => {
      render(<PilulaCelular {...base} combustivel="Gasolina comum" />);
      const trocar = screen.getByRole("button", { name: "Combustível: Gasolina comum. Trocar" });
      const palavras = (texto: string) => texto.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
      expect(palavras(trocar.textContent ?? "")).toEqual(["gasolina", "comum", "trocar"]);
      expect(palavras(trocar.getAttribute("aria-label") ?? "").join(" ")).toContain("gasolina comum trocar");
    });

    it("o botão do combustível vem antes da lista e da busca, na ordem do Tab", () => {
      render(<PilulaCelular {...base} />);
      const nomes = screen.getAllByRole("button").map((b) => b.getAttribute("aria-label") ?? b.textContent);
      expect(nomes).toEqual(["Combustível: Etanol. Trocar", "8 postos · Ver lista", "Buscar cidade da região"]);
    });
  });
});

describe("PilulaLista (D6)", () => {
  it("mostra o combustível junto do título (FR-013)", () => {
    render(<PilulaLista titulo="360 postos nesta área" combustivel="Etanol" controla="lista" onExpandir={() => {}} onBuscar={() => {}} />);
    expect(screen.getByRole("button", { name: "Etanol · 360 postos nesta área · Ver lista" })).toBeTruthy();
  });

  it("mostra a contagem da área e abre a lista, dizendo que ela está fechada", async () => {
    const onExpandir = vi.fn();
    render(<PilulaLista titulo="360 postos nesta área" combustivel="Etanol" controla="lista" onExpandir={onExpandir} onBuscar={() => {}} />);
    const abrir = screen.getByRole("button", { name: /360 postos nesta área · Ver lista/ });
    expect(abrir.getAttribute("aria-expanded")).toBe("false");
    expect(abrir.getAttribute("aria-controls")).toBe("lista");
    await userEvent.click(abrir);
    expect(onExpandir).toHaveBeenCalledTimes(1);
  });

  it("a busca de cidade continua alcançável com a lista recolhida", async () => {
    const onBuscar = vi.fn();
    render(<PilulaLista titulo="360 postos nesta área" combustivel="Etanol" controla="lista" onExpandir={() => {}} onBuscar={onBuscar} />);
    await userEvent.click(screen.getByRole("button", { name: "Buscar cidade da região" }));
    expect(onBuscar).toHaveBeenCalledTimes(1);
  });
});

describe("BotaoRecolherLista (D6)", () => {
  it("tem nome acessível, diz que a lista está aberta e recolhe", async () => {
    const onRecolher = vi.fn();
    render(<BotaoRecolherLista controla="lista" onRecolher={onRecolher} />);
    const botao = screen.getByRole("button", { name: "Recolher lista" });
    expect(botao.getAttribute("aria-expanded")).toBe("true");
    expect(botao.getAttribute("aria-controls")).toBe("lista");
    await userEvent.click(botao);
    expect(onRecolher).toHaveBeenCalledTimes(1);
  });
});
