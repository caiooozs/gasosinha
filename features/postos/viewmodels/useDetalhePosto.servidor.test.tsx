// @vitest-environment node
import { dehydrate, HydrationBoundary, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DetalhePostoDados } from "../domain/detalhe";
import { chaves } from "./chaves";
import { useDetalhePosto } from "./useDetalhePosto";

vi.mock("@/lib/supabase/cliente-navegador", () => ({ supabaseNavegador: {} }));

const dados: DetalhePostoDados = {
  cnpj: "01720723000128",
  nome: "POSTO DE TESTE LTDA",
  bandeira: "BRANCA",
  endereco: "RUA DE TESTE, 1",
  bairro: "CENTRO",
  municipio: "RECIFE",
  lat: -8.05,
  lng: -34.9,
  ativo: true,
  combustiveisCadastro: ["diesel_s10"],
  historicos: { diesel_s10: [{ data: "2026-12-09", precoMilesimos: 6190, fonte: "ANP" }] },
};

function Nome() {
  const vm = useDetalhePosto(dados.cnpj, "2026-12-17");
  return <p>{vm?.nome}</p>;
}

describe("useDetalhePosto no servidor", () => {
  afterEach(() => vi.restoreAllMocks());

  it("com o detalhe hidratado, não lê o relógio (o pré-render da página do posto termina no servidor)", () => {
    // Como no lib/hydrate: o instante da hidratação vem pronto, fora do render.
    const origem = new QueryClient();
    origem.setQueryData(chaves.detalhePosto(dados.cnpj), dados, { updatedAt: 1_765_000_000_000 });
    const estado = dehydrate(origem);

    // Com Cache Components, um componente cliente que lê a hora no render interrompe o pré-render:
    // o Next manda o navegador refazer o bloco, e o HTML pronto fica escondido (D12).
    const relogio = vi.spyOn(Date, "now");
    const html = renderToString(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { staleTime: 3_600_000 } } })}>
        <HydrationBoundary state={estado}>
          <Nome />
        </HydrationBoundary>
      </QueryClientProvider>,
    );

    expect(html).toContain("POSTO DE TESTE LTDA");
    expect(relogio).not.toHaveBeenCalled();
  });
});
