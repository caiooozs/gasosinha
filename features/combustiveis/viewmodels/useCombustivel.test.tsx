import { act, renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCombustivel } from "./useCombustivel";

const CHAVE = "gasosinha-combustivel";

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("useCombustivel: leitura", () => {
  it("sem nada guardado, vale gasolina comum e não há anúncio", () => {
    const { result } = renderHook(() => useCombustivel());
    expect(result.current.combustivel).toBe("gasolina_comum");
    expect(result.current.nome).toBe("Gasolina comum");
    expect(result.current.anuncio).toBeNull();
  });

  it("lê a escolha guardada", () => {
    localStorage.setItem(CHAVE, "etanol");
    const { result } = renderHook(() => useCombustivel());
    expect(result.current.combustivel).toBe("etanol");
    expect(result.current.nome).toBe("Etanol");
  });

  it("com um valor inválido guardado, vale gasolina comum", () => {
    localStorage.setItem(CHAVE, "querosene");
    const { result } = renderHook(() => useCombustivel());
    expect(result.current.combustivel).toBe("gasolina_comum");
  });

  it("as opções são os seis, na ordem fixa, com o nome de exibição", () => {
    const { result } = renderHook(() => useCombustivel());
    expect(result.current.opcoes.map((o) => o.nome)).toEqual([
      "Gasolina comum",
      "Gasolina aditivada",
      "Etanol",
      "Diesel S10",
      "Diesel S500",
      "GNV",
    ]);
  });
});

describe("useCombustivel: escolher", () => {
  it("grava a chave, atualiza o combustível, anuncia a troca e marca o tempo", () => {
    const marcar = vi.spyOn(performance, "mark");
    const { result } = renderHook(() => useCombustivel());
    act(() => result.current.escolher("gnv"));
    expect(localStorage.getItem(CHAVE)).toBe("gnv");
    expect(result.current.combustivel).toBe("gnv");
    expect(result.current.anuncio).toBe("Mostrando os preços de GNV");
    expect(marcar).toHaveBeenCalledWith("gasosinha:combustivel-trocado");
  });

  it("o anúncio usa o nome em frase", () => {
    const { result } = renderHook(() => useCombustivel());
    act(() => result.current.escolher("etanol"));
    expect(result.current.anuncio).toBe("Mostrando os preços de etanol");
  });

  it("dois hooks montados ficam iguais depois de um escolher", () => {
    const a = renderHook(() => useCombustivel());
    const b = renderHook(() => useCombustivel());
    act(() => a.result.current.escolher("diesel_s10"));
    expect(a.result.current.combustivel).toBe("diesel_s10");
    expect(b.result.current.combustivel).toBe("diesel_s10");
  });
});

describe("useCombustivel: armazenamento bloqueado", () => {
  it("vale gasolina comum, e o escolher não lança e muda o valor só na memória da página", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("bloqueado");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("bloqueado");
    });
    const { result } = renderHook(() => useCombustivel());
    expect(result.current.combustivel).toBe("gasolina_comum");
    expect(() => act(() => result.current.escolher("etanol"))).not.toThrow();
    expect(result.current.combustivel).toBe("etanol");
  });
});

describe("useCombustivel: servidor", () => {
  it("no servidor (getServerSnapshot) vale gasolina comum, mesmo com outra escolha guardada", () => {
    localStorage.setItem(CHAVE, "gnv");
    let noServidor: string | undefined;
    function Sonda() {
      noServidor = useCombustivel().combustivel;
      return null;
    }
    renderToString(<Sonda />);
    expect(noServidor).toBe("gasolina_comum");
  });
});
