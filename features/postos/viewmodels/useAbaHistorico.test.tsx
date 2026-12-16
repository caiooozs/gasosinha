import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Combustivel } from "@/features/combustiveis/domain/combustiveis";
import { useAbaHistorico } from "./useAbaHistorico";

type Props = { cnpj: string; opcoes: Combustivel[]; emFoco: Combustivel | null };

const renderizar = (inicial: Props) =>
  renderHook(({ cnpj, opcoes, emFoco }: Props) => useAbaHistorico(cnpj, opcoes, emFoco), { initialProps: inicial });

describe("useAbaHistorico", () => {
  it("abre na aba do combustível em foco, quando ele tem coleta", () => {
    const { result } = renderizar({ cnpj: "11694577000167", opcoes: ["gasolina_comum", "etanol"], emFoco: "etanol" });
    expect(result.current.aba).toBe("etanol");
  });

  it("sem coleta do combustível em foco, abre na primeira das opções", () => {
    const { result } = renderizar({ cnpj: "11694577000167", opcoes: ["etanol", "gnv"], emFoco: "diesel_s10" });
    expect(result.current.aba).toBe("etanol");
  });

  it("sem opções, não há aba", () => {
    const { result } = renderizar({ cnpj: "11694577000167", opcoes: [], emFoco: "gasolina_comum" });
    expect(result.current.aba).toBeNull();
  });

  it("escolher troca a aba", () => {
    const { result } = renderizar({ cnpj: "11694577000167", opcoes: ["gasolina_comum", "etanol"], emFoco: "gasolina_comum" });
    act(() => result.current.escolher("etanol"));
    expect(result.current.aba).toBe("etanol");
  });

  it("a escolha continua quando o foco muda, mas volta à aba inicial ao mudar de posto", () => {
    const opcoes: Combustivel[] = ["gasolina_comum", "etanol", "gnv"];
    const { result, rerender } = renderizar({ cnpj: "11694577000167", opcoes, emFoco: "gasolina_comum" });
    act(() => result.current.escolher("gnv"));
    rerender({ cnpj: "11694577000167", opcoes, emFoco: "etanol" });
    expect(result.current.aba).toBe("gnv");
    rerender({ cnpj: "01457180000106", opcoes, emFoco: "etanol" });
    expect(result.current.aba).toBe("etanol");
  });

  it("sem escolha, a aba acompanha o combustível em foco", () => {
    const opcoes: Combustivel[] = ["gasolina_comum", "etanol"];
    const { result, rerender } = renderizar({ cnpj: "11694577000167", opcoes, emFoco: "gasolina_comum" });
    rerender({ cnpj: "11694577000167", opcoes, emFoco: "etanol" });
    expect(result.current.aba).toBe("etanol");
  });

  it("uma escolha que deixou de estar nas opções volta à aba inicial", () => {
    const { result, rerender } = renderizar({ cnpj: "11694577000167", opcoes: ["gasolina_comum", "etanol"], emFoco: "gasolina_comum" });
    act(() => result.current.escolher("etanol"));
    rerender({ cnpj: "11694577000167", opcoes: ["gasolina_comum"], emFoco: "gasolina_comum" });
    expect(result.current.aba).toBe("gasolina_comum");
  });
});
