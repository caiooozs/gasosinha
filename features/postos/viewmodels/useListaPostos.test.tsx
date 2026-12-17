import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PostoNoMapa } from "../domain/tipos";
import { useListaPostos } from "./useListaPostos";

const HOJE = "2026-10-27";

// O useHoje troca o "hoje" do servidor pela data do relógio depois da hidratação. Sem fixar o
// relógio, as coletas de 20/10 viram "antigas" com o passar dos dias e saem da régua.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-27T12:00:00-03:00"));
});
afterEach(() => {
  vi.useRealTimers();
});
const FONTE = "ANP – Levantamento de Preços de Combustíveis";

/** `quantidade` postos com coleta recente, do mais barato para o mais caro. */
function postos(quantidade: number, prefixo = "1"): PostoNoMapa[] {
  return Array.from({ length: quantidade }, (_, i) => ({
    cnpj: `${prefixo}${String(i).padStart(13, "0")}`,
    nome: `POSTO ${prefixo}-${i + 1}`,
    bandeira: "VIBRA",
    municipio: "RECIFE",
    lat: -8.05,
    lng: -34.9,
    combustivel: "gasolina_comum" as const,
    coletaAtual: { data: "2026-10-20", precoMilesimos: 6000 + i * 10, fonte: FONTE },
  }));
}

const contar = (grupos: { itens: unknown[] }[]) => grupos.reduce((soma, g) => soma + g.itens.length, 0);

/** A área tem mais postos do que os que vendem o combustível: nos testes da 001, é indiferente. */
const GASOLINA = { combustivel: "gasolina_comum", totalNaArea: 99 } as const;

describe("useListaPostos: o combustível escolhido (US2)", () => {
  it("o subtítulo diz a área e o combustível", () => {
    const { result } = renderHook(() => useListaPostos(postos(3), HOJE, { combustivel: "etanol", totalNaArea: 3 }));
    expect(result.current.subtitulo).toBe("Área visível do mapa · Etanol");
  });

  it("sem posto nenhum na área, a lista vazia diz isso", () => {
    const { result } = renderHook(() => useListaPostos([], HOJE, { combustivel: "etanol", totalNaArea: 0 }));
    expect(result.current.vazia).toBe(true);
    expect(result.current.textoVazia).toBe("Nenhum posto nesta área");
  });

  it("com postos na área, mas nenhum que venda o combustível, a lista vazia diz qual (R8)", () => {
    const { result } = renderHook(() => useListaPostos([], HOJE, { combustivel: "gnv", totalNaArea: 5 }));
    expect(result.current.vazia).toBe(true);
    expect(result.current.textoVazia).toBe("Nenhum posto desta área vende GNV");
  });

  it("no meio da frase, o nome do combustível vai com a inicial minúscula", () => {
    const { result } = renderHook(() => useListaPostos([], HOJE, { combustivel: "diesel_s10", totalNaArea: 5 }));
    expect(result.current.textoVazia).toBe("Nenhum posto desta área vende diesel S10");
  });

  it("os grupos e a régua continuam como na 001", () => {
    const { result } = renderHook(() => useListaPostos(postos(3), HOJE, { combustivel: "etanol", totalNaArea: 3 }));
    expect(result.current.grupos.map((g) => g.titulo)).toEqual(["Coletas recentes"]);
    expect(result.current.regua?.pontos).toHaveLength(3);
  });
});

describe("useListaPostos: paginação (D2)", () => {
  it("mostra 20 postos por vez, com o título pelo total e o texto do botão pronto", () => {
    const { result } = renderHook(() => useListaPostos(postos(45), HOJE, GASOLINA));
    expect(contar(result.current.grupos)).toBe(20);
    expect(result.current.titulo).toBe("45 postos nesta área");
    expect(result.current.mostrarMais?.texto).toBe("Mostrar mais 20 (faltam 25)");
  });

  it("'Mostrar mais' revela a próxima página, até não faltar nenhum", () => {
    const { result } = renderHook(() => useListaPostos(postos(45), HOJE, GASOLINA));
    act(() => result.current.mostrarMais?.onMostrarMais());
    expect(contar(result.current.grupos)).toBe(40);
    expect(result.current.mostrarMais?.texto).toBe("Mostrar os 5 postos restantes");
    act(() => result.current.mostrarMais?.onMostrarMais());
    expect(contar(result.current.grupos)).toBe(45);
    expect(result.current.mostrarMais).toBeNull();
  });

  it("até 20 postos, não há botão", () => {
    const { result } = renderHook(() => useListaPostos(postos(20), HOJE, GASOLINA));
    expect(contar(result.current.grupos)).toBe(20);
    expect(result.current.mostrarMais).toBeNull();
  });

  it("mudar a área visível volta para a primeira página", () => {
    const { result, rerender } = renderHook(({ lista }) => useListaPostos(lista, HOJE, GASOLINA), { initialProps: { lista: postos(45) } });
    act(() => result.current.mostrarMais?.onMostrarMais());
    expect(contar(result.current.grupos)).toBe(40);
    rerender({ lista: postos(45, "2") });
    expect(contar(result.current.grupos)).toBe(20);
  });

  it("mudar a ordem de preço volta para a primeira página, e o mais barato continua no topo", () => {
    const lista = postos(45);
    const { result } = renderHook(() => useListaPostos(lista, HOJE, GASOLINA));
    act(() => result.current.mostrarMais?.onMostrarMais());
    act(() => result.current.definirSentido("desc"));
    expect(contar(result.current.grupos)).toBe(20);
    act(() => result.current.definirSentido("asc"));
    expect(result.current.grupos[0].itens[0].nome).toBe("POSTO 1-1");
  });

  it("a régua e as contagens (inclusive a curta, da pílula do celular) continuam olhando todos os postos da área", () => {
    const { result } = renderHook(() => useListaPostos(postos(45), HOJE, GASOLINA));
    expect(result.current.regua?.pontos).toHaveLength(45);
    expect(result.current.tituloCurto).toBe("45 postos");
  });
});
