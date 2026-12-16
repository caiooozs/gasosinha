import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { BotaoLocalizacao } from "./BotaoLocalizacao";

const PARADO = { seguindo: false, pedindo: false, resultado: null } as const;

describe("BotaoLocalizacao (D7)", () => {
  it("é um botão de alternar que diz se o mapa está seguindo a pessoa (aria-pressed)", async () => {
    const onUsar = vi.fn();
    const { rerender } = render(<BotaoLocalizacao estado={PARADO} onUsar={onUsar} />);
    const botao = screen.getByRole("button", { name: "Usar minha localização" });
    expect(botao.getAttribute("aria-pressed")).toBe("false");
    await userEvent.click(botao);
    expect(onUsar).toHaveBeenCalledTimes(1);
    rerender(<BotaoLocalizacao estado={{ ...PARADO, seguindo: true, resultado: "centralizado" }} onUsar={onUsar} />);
    expect(botao.getAttribute("aria-pressed")).toBe("true");
  });

  it("enquanto pede a localização, fica ocupado", () => {
    render(<BotaoLocalizacao estado={{ ...PARADO, pedindo: true }} onUsar={() => {}} />);
    expect(screen.getByRole("button", { name: "Usar minha localização" }).getAttribute("aria-busy")).toBe("true");
  });

  describe("enquanto busca a localização, a tela mostra que está trabalhando", () => {
    it.each(["redondo", "pilula"] as const)("%s: o ícone vira um indicador que gira, sem parecer desligado", (variante) => {
      const { container } = render(<BotaoLocalizacao variante={variante} estado={{ ...PARADO, pedindo: true }} onUsar={() => {}} />);
      const indicador = container.querySelector('[data-icone="carregando"]');
      expect(indicador).not.toBeNull();
      expect(indicador?.getAttribute("class")).toContain("motion-safe:animate-spin");
      expect(container.querySelector('[data-icone="localizacao"]')).toBeNull();
      expect(screen.getByRole("button", { name: "Usar minha localização" }).className).not.toContain("opacity-70");
    });

    it("o balão diz que está buscando, e a região de status anuncia (FR-003)", () => {
      render(<BotaoLocalizacao variante="redondo" estado={{ ...PARADO, pedindo: true }} onUsar={() => {}} />);
      const status = screen.getByRole("status");
      expect(status.textContent).toBe("Buscando sua localização…");
      expect(status.className).not.toContain("sr-only");
    });

    it("continua focável (aria-disabled, e não disabled): o foco de teclado e do leitor de tela não se perde", () => {
      render(<BotaoLocalizacao estado={{ ...PARADO, pedindo: true }} onUsar={() => {}} />);
      const botao = screen.getByRole("button", { name: "Usar minha localização" });
      expect(botao.hasAttribute("disabled")).toBe(false);
      expect(botao.getAttribute("aria-disabled")).toBe("true");
    });

    it("ao achar a posição, o indicador e o balão somem e o ícone volta", () => {
      const { container, rerender } = render(<BotaoLocalizacao estado={{ ...PARADO, pedindo: true }} onUsar={() => {}} />);
      rerender(<BotaoLocalizacao estado={{ seguindo: true, pedindo: false, resultado: "centralizado" }} onUsar={() => {}} />);
      expect(container.querySelector('[data-icone="carregando"]')).toBeNull();
      expect(container.querySelector('[data-icone="localizacao"]')).not.toBeNull();
      expect(screen.getByRole("status").textContent).toBe("");
    });
  });

  it("mostra o aviso de localização negada, indisponível ou fora da área (FR-005)", () => {
    const { rerender } = render(<BotaoLocalizacao estado={{ ...PARADO, resultado: "negado" }} onUsar={() => {}} />);
    expect(screen.getByRole("status").textContent).toBe("Localização não permitida. O mapa continua na região padrão.");
    rerender(<BotaoLocalizacao estado={{ ...PARADO, resultado: "fora_da_regiao" }} onUsar={() => {}} />);
    expect(screen.getByRole("status").textContent).toBe("Você está fora da área coberta");
  });

  it("no celular é redondo, só com o ícone, e o mesmo nome acessível", () => {
    render(<BotaoLocalizacao variante="redondo" estado={PARADO} onUsar={() => {}} />);
    const botao = screen.getByRole("button", { name: "Usar minha localização" });
    expect(botao.textContent).toBe("");
  });
});
