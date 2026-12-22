import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import type { Combustivel } from "@/features/combustiveis/domain/combustiveis";
import type { DetalhePostoDados, DetalheVM, HistoricoCombustivelVM } from "@/features/postos/domain/detalhe";
import { DetalhePosto } from "./DetalhePosto";
import { PainelDetalhe } from "./PainelDetalhe";

const voltar = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ back: voltar, push: vi.fn() }) }));
// O painel busca pelo cliente do navegador; nos testes os dados já estão no cache.
vi.mock("@/lib/supabase/cliente-navegador", () => ({ supabaseNavegador: {} }));

const NBSP = " ";
const FONTE = "ANP – Levantamento de Preços de Combustíveis";

const historicoGasolina: HistoricoCombustivelVM = {
  combustivel: "gasolina_comum",
  nome: "Gasolina comum",
  historico: [
    { data: "20/10/2026", preco: `R$${NBSP}6,59` },
    { data: "13/10/2026", preco: `R$${NBSP}6,49` },
  ],
  grafico: {
    pontos: [
      { x: 0, y: 0.3 },
      { x: 1, y: 0.7 },
    ],
    rotulosY: [
      { texto: "6,50", y: 0.4 },
      { texto: "6,60", y: 0.8 },
    ],
    referenciaY: 0.3,
    inicio: "13/10",
    fim: "20/10",
    descricao: `Gasolina comum, preço por coleta: 13/10, R$${NBSP}6,49; 20/10, R$${NBSP}6,59. A linha tracejada marca a coleta anterior.`,
  },
  variacoesColetas: [{ data: "20/10", texto: "+0,10", direcao: "subiu" }],
};

const historicoEtanol: HistoricoCombustivelVM = {
  combustivel: "etanol",
  nome: "Etanol",
  historico: [{ data: "20/10/2026", preco: `R$${NBSP}4,59` }],
  grafico: null,
  variacoesColetas: [],
};

const comHistorico: DetalheVM = {
  cnpj: "11694577000167",
  nome: "IGUEP INCORPORADORA GUEDES PEREIRA LTDA",
  bandeira: "VIBRA",
  endereco: "AVENIDA ENG ABDIAS DE CARVALHO, 1142 · PRADO · Recife",
  avisoInativo: null,
  emFoco: { combustivel: "gasolina_comum", nome: "Gasolina comum" },
  semCombustivel: null,
  combustiveis: [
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
      data: "20/10/2026",
      idade: "há 7 dias",
      idadeAntiga: false,
      fonte: FONTE,
      fonteCurta: "ANP",
      variacao: null,
    },
    { combustivel: "diesel_s10", nome: "Diesel S10", semPreco: true, idadeAntiga: false, variacao: null },
  ],
  historicos: [historicoGasolina, historicoEtanol],
  comparacaoEtanol: {
    texto: "O etanol custa 69,7% do preço da gasolina comum. Pela regra dos 70%, o etanol compensa. Coletas de 20/10/2026.",
    aviso: "A regra dos 70% é uma referência geral: o rendimento varia com o carro.",
    idade: "há 7 dias",
    idadeAntiga: false,
  },
  semPreco: false,
  textoSemPreco: null,
  precoAtual: `R$${NBSP}6,59`,
  precoAtualAcessivel: `R$${NBSP}6,59`,
  dataAtual: "20/10/2026",
  idadeTexto: "coletado há 7 dias",
  idadeAntiga: false,
  fonte: FONTE,
  variacaoPercentual: "+1,5%",
  direcaoVariacao: "subiu",
  reacao: "subiu",
  textoReacao: `Gasolina comum subiu R$${NBSP}0,10 (+1,5%) desde 13/10/2026`,
};

const semPrecoNoFoco: DetalheVM = {
  ...comHistorico,
  emFoco: { combustivel: "diesel_s10", nome: "Diesel S10" },
  semPreco: true,
  textoSemPreco: "A ANP ainda não coletou o preço de diesel S10 neste posto.",
  precoAtual: null,
  precoAtualAcessivel: null,
  dataAtual: null,
  idadeTexto: null,
  fonte: null,
  variacaoPercentual: null,
  direcaoVariacao: null,
  reacao: "neutro",
  textoReacao: "Sem preço coletado",
};

/** O `PainelDetalhe` controla a aba; aqui, um estado local faz esse papel. */
function ComAbas({ vm, inicial = "gasolina_comum" }: { vm: DetalheVM; inicial?: Combustivel }) {
  const [aba, escolher] = useState<Combustivel | null>(inicial);
  return <DetalhePosto vm={vm} parado={false} abaHistorico={{ aba, escolher }} />;
}

const itensDoHistorico = () => within(screen.getByRole("list", { name: "Todas as coletas" })).getAllByRole("listitem").map((li) => li.textContent);

describe("DetalhePosto", () => {
  it("o título é o nome do posto e mostra preço, data, fonte, endereço e a variação (FR-013, FR-015)", () => {
    render(<ComAbas vm={comHistorico} />);
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("IGUEP INCORPORADORA GUEDES PEREIRA LTDA");
    const texto = document.body.textContent ?? "";
    expect(texto).toContain(`R$${NBSP}6,59`);
    expect(texto).toContain("Coletado em 20/10/2026");
    expect(texto).toContain(FONTE);
    expect(texto).toContain("AVENIDA ENG ABDIAS DE CARVALHO, 1142 · PRADO · Recife");
    expect(texto).toContain(`Gasolina comum subiu R$${NBSP}0,10 (+1,5%) desde 13/10/2026`);
  });

  it("o destaque diz qual é o combustível em foco (FR-012)", () => {
    render(<ComAbas vm={{ ...comHistorico, emFoco: { combustivel: "etanol", nome: "Etanol" } }} />);
    expect(screen.getByText(/Preço mais recente/).textContent).toContain("Etanol");
  });

  it("o preço do destaque, no GNV, é lido com 'por metro cúbico' (R9)", () => {
    const { container } = render(
      <ComAbas
        vm={{
          ...comHistorico,
          emFoco: { combustivel: "gnv", nome: "GNV" },
          precoAtual: `R$${NBSP}4,99/m³`,
          precoAtualAcessivel: `R$${NBSP}4,99 por metro cúbico`,
        }}
      />,
    );
    const visivel = [...container.querySelectorAll("[aria-hidden='true']")].find((e) => e.textContent === `R$${NBSP}4,99/m³`);
    expect(visivel).toBeTruthy();
    expect([...container.querySelectorAll(".sr-only")].some((e) => e.textContent === `R$${NBSP}4,99 por metro cúbico`)).toBe(true);
  });

  it("mostra a tabela de combustíveis", () => {
    render(<ComAbas vm={comHistorico} />);
    const tabela = screen.getByRole("table", { name: "Preços por combustível" });
    expect(within(tabela).getAllByRole("rowheader").map((c) => c.textContent)).toEqual(["Gasolina comum", "Etanol", "Diesel S10"]);
    expect(within(tabela).getByRole("row", { name: /Gasolina comum/ }).getAttribute("data-em-foco")).toBe("true");
  });

  it("a comparação etanol × gasolina vem logo depois da tabela e antes do histórico (US3)", () => {
    render(<ComAbas vm={comHistorico} />);
    const tabela = screen.getByRole("table", { name: "Preços por combustível" });
    const titulo = screen.getByRole("heading", { name: "Etanol compensa?" });
    const historico = screen.getByRole("heading", { name: "Histórico" });
    expect(tabela.compareDocumentPosition(titulo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(titulo.compareDocumentPosition(historico) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(document.body.textContent).toContain("Pela regra dos 70%, o etanol compensa. Coletas de 20/10/2026.");
  });

  it("sem par na mesma data, só a frase; sem comparação no VM, nada aparece (FR-020)", () => {
    const frase = "Não há coleta de etanol e de gasolina comum na mesma data para comparar.";
    const { unmount } = render(<ComAbas vm={{ ...comHistorico, comparacaoEtanol: { semPar: frase } }} />);
    expect(screen.getByText(frase)).toBeTruthy();
    expect(document.body.textContent).not.toContain("Pela regra dos 70%");
    unmount();

    render(<ComAbas vm={{ ...comHistorico, comparacaoEtanol: null }} />);
    expect(screen.queryByRole("heading", { name: "Etanol compensa?" })).toBeNull();
    expect(document.body.textContent).not.toContain("regra dos 70%");
  });

  it("o Gasosinha apresenta a variação: pose da reação e o texto anunciado (FR-018, FR-019)", () => {
    const { container } = render(<ComAbas vm={comHistorico} />);
    // Lido direto do elemento anunciado: o getByText troca o espaço inseparável do "R$" por um comum.
    expect(container.querySelector("[aria-live='polite']")?.textContent).toBe(`Gasolina comum subiu R$${NBSP}0,10 (+1,5%) desde 13/10/2026`);
    const poses = [...container.querySelectorAll("img")].map((img) => decodeURIComponent(img.getAttribute("src") ?? ""));
    expect(poses.some((src) => src.includes("/gasosinha/gasosinha-surpreso.png"))).toBe(true);
    expect(container.querySelector("[data-parado]")?.getAttribute("data-parado")).toBe("false");
  });

  it("com menos movimento, o Gasosinha fica parado e diz o mesmo (FR-020)", () => {
    const { container } = render(<DetalhePosto vm={comHistorico} parado />);
    expect(container.querySelector("[data-parado]")?.getAttribute("data-parado")).toBe("true");
    expect(container.querySelector("[aria-live='polite']")?.textContent).toBe(`Gasolina comum subiu R$${NBSP}0,10 (+1,5%) desde 13/10/2026`);
  });

  it("idade antiga tem destaque com ícone e texto (FR-029)", () => {
    render(<ComAbas vm={{ ...comHistorico, idadeTexto: "coletado há 5 semanas", idadeAntiga: true }} />);
    const destaque = screen.getByText(/coletado há 5 semanas/);
    expect(destaque.closest("[data-antiga='true']")).not.toBeNull();
    expect(document.querySelector('[data-icone="relogio"]')).not.toBeNull();
    expect(document.body.textContent).toContain("coleta antiga");
  });

  it("sem coleta anterior, o Gasosinha neutro diz que não há comparação, sem variação (FR-016)", () => {
    const { container } = render(
      <ComAbas
        vm={{
          ...comHistorico,
          variacaoPercentual: null,
          direcaoVariacao: null,
          reacao: "neutro",
          textoReacao: "Ainda não há coleta anterior para comparar",
        }}
      />,
    );
    expect(container.querySelector("[aria-live='polite']")?.textContent).toBe("Ainda não há coleta anterior para comparar");
    expect(screen.queryByText("desde a coleta anterior")).toBeNull();
  });

  it("o foco sem preço: sem valor em destaque, e o texto cita o combustível em foco", () => {
    const { container } = render(<ComAbas vm={semPrecoNoFoco} />);
    expect(screen.getByText("A ANP ainda não coletou o preço de diesel S10 neste posto.")).toBeTruthy();
    expect(container.querySelector("[aria-live='polite']")?.textContent).toBe("Sem preço coletado");
    expect(screen.queryByText(/Coletado em/)).toBeNull();
    expect(document.body.textContent).not.toContain("gasolina comum neste posto");
  });

  it("posto sem nenhum dos seis: o texto do caso de borda, sem preço em destaque, sem tabela e sem histórico", () => {
    render(
      <DetalhePosto
        vm={{
          ...semPrecoNoFoco,
          emFoco: null,
          textoSemPreco: null,
          combustiveis: [],
          historicos: [],
          comparacaoEtanol: null,
          semCombustivel: "O cadastro da ANP não lista nenhum dos seis combustíveis para este posto.",
        }}
        parado={false}
      />,
    );
    expect(screen.getByText("O cadastro da ANP não lista nenhum dos seis combustíveis para este posto.")).toBeTruthy();
    expect(document.body.textContent).not.toContain("R$");
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByRole("tablist")).toBeNull();
  });

  it("o aviso de inativo aparece", () => {
    render(<ComAbas vm={{ ...comHistorico, avisoInativo: "Este posto não consta mais como autorizado pela ANP." }} />);
    expect(screen.getByText("Este posto não consta mais como autorizado pela ANP.")).toBeTruthy();
  });

  it("o histórico tem uma aba por combustível com coleta, na ordem do VM (FR-011)", () => {
    render(<ComAbas vm={comHistorico} />);
    const abas = within(screen.getByRole("tablist", { name: "Combustível do histórico" })).getAllByRole("tab");
    expect(abas.map((a) => a.textContent)).toEqual(["Gasolina comum", "Etanol"]);
    expect(abas[0].getAttribute("aria-selected")).toBe("true");
  });

  it("a aba aberta mostra a lista daquele combustível, da mais recente para a mais antiga (FR-014)", () => {
    render(<ComAbas vm={comHistorico} />);
    expect(itensDoHistorico()).toEqual([`20/10/2026R$${NBSP}6,59`, `13/10/2026R$${NBSP}6,49`]);
    expect(screen.getByText("2 coletas")).toBeTruthy();
  });

  it("trocar de aba troca a lista (cenário 5)", async () => {
    render(<ComAbas vm={comHistorico} />);
    await userEvent.click(screen.getByRole("tab", { name: "Etanol" }));
    expect(screen.getByRole("tab", { name: "Etanol" }).getAttribute("aria-selected")).toBe("true");
    expect(itensDoHistorico()).toEqual([`20/10/2026R$${NBSP}4,59`]);
    expect(screen.getByText("1 coleta")).toBeTruthy();
  });

  describe("a escolha do combustível no histórico, no celular", () => {
    const comGraficoEtanol: DetalheVM = {
      ...comHistorico,
      historicos: [
        historicoGasolina,
        {
          ...historicoEtanol,
          historico: [
            { data: "20/10/2026", preco: `R$${NBSP}4,59` },
            { data: "13/10/2026", preco: `R$${NBSP}4,49` },
          ],
          grafico: {
            ...historicoGasolina.grafico!,
            descricao: `Etanol, preço por coleta: 13/10, R$${NBSP}4,49; 20/10, R$${NBSP}4,59. A linha tracejada marca a coleta anterior.`,
          },
        },
      ],
    };
    const grafico = () => screen.getByRole("img", { name: /preço por coleta/ });

    it("as abas ficam numa faixa que rola sozinha no celular e quebram linha no computador, sem altura fixa", () => {
      render(<ComAbas vm={comHistorico} />);
      const faixa = screen.getByRole("tablist", { name: "Combustível do histórico" });
      expect(faixa.className).toContain("overflow-x-auto");
      expect(faixa.className).toContain("flex-nowrap");
      expect(faixa.className).toContain("md:flex-wrap");
      // A altura fixa do shadcn (h-8) fazia a segunda linha de abas cobrir a contagem e o gráfico.
      expect(faixa.className).not.toMatch(/(^|\s)(group-data-horizontal\/tabs:)?h-8(\s|$)/);
    });

    it("trocar de aba troca o gráfico pelo do combustível escolhido", async () => {
      render(<ComAbas vm={comGraficoEtanol} />);
      expect(grafico().getAttribute("aria-label")).toMatch(/^Gasolina comum/);
      await userEvent.click(screen.getByRole("tab", { name: "Etanol" }));
      expect(grafico().getAttribute("aria-label")).toMatch(/^Etanol/);
    });

    it("com movimento, a linha do gráfico se desenha ao abrir cada aba e o conteúdo entra suave", async () => {
      render(<ComAbas vm={comGraficoEtanol} />);
      await userEvent.click(screen.getByRole("tab", { name: "Etanol" }));
      expect(grafico().querySelector('[data-parte="linha"]')?.getAttribute("class")).toContain("animate-grafico-linha");
      expect(screen.getByRole("tabpanel").className).toContain("animate-in");
    });

    it("parado (prefers-reduced-motion), nada anima (Princípio VII)", () => {
      render(<DetalhePosto vm={comGraficoEtanol} parado abaHistorico={{ aba: "etanol", escolher: () => {} }} />);
      expect(grafico().innerHTML).not.toContain("animate-");
      expect(screen.getByRole("tabpanel").className).not.toContain("animate-in");
    });
  });

  it("o gráfico das coletas recentes tem os valores para leitores de tela, e a grade mostra a variação com sinal", () => {
    render(<ComAbas vm={comHistorico} />);
    expect(screen.getByRole("img", { name: /Gasolina comum, preço por coleta: 13\/10/ })).toBeTruthy();
    expect(screen.getByText("Variação a cada coleta, em R$")).toBeTruthy();
    expect(screen.getByText("+0,10")).toBeTruthy();
  });

  it("uma coleta só: sem gráfico e sem grade", () => {
    render(<ComAbas vm={comHistorico} inicial="etanol" />);
    expect(screen.queryByRole("img", { name: /preço por coleta/ })).toBeNull();
    expect(screen.queryByText("Variação a cada coleta, em R$")).toBeNull();
  });
});

describe("PainelDetalhe", () => {
  const dados: DetalhePostoDados = {
    cnpj: "11694577000167",
    nome: "IGUEP INCORPORADORA GUEDES PEREIRA LTDA",
    bandeira: "VIBRA",
    endereco: "AVENIDA ENG ABDIAS DE CARVALHO, 1142",
    bairro: "PRADO",
    municipio: "RECIFE",
    lat: -8.06246,
    lng: -34.91138,
    ativo: true,
    combustiveisCadastro: ["gasolina_comum", "etanol"],
    historicos: {
      gasolina_comum: [
        { data: "2026-10-20", precoMilesimos: 6590, fonte: FONTE },
        { data: "2026-10-13", precoMilesimos: 6490, fonte: FONTE },
      ],
      etanol: [
        { data: "2026-10-20", precoMilesimos: 4590, fonte: FONTE },
        { data: "2026-10-13", precoMilesimos: 4490, fonte: FONTE },
      ],
    },
  };

  function clienteComDados() {
    const cliente = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
    cliente.setQueryData(["detalhe-posto", dados.cnpj], dados);
    return cliente;
  }

  beforeEach(() => voltar.mockReset());

  it('modo="modal": fechar volta no histórico', async () => {
    render(
      <QueryClientProvider client={clienteComDados()}>
        <PainelDetalhe modo="modal" cnpj={dados.cnpj} hoje="2026-10-27" />
      </QueryClientProvider>,
    );
    const dialogo = await screen.findByRole("dialog");
    expect(dialogo.textContent).toContain("IGUEP INCORPORADORA GUEDES PEREIRA LTDA");
    // O painel lê a preferência por menos movimento e a repassa ao Gasosinha.
    expect(dialogo.textContent).toContain(`Gasolina comum subiu R$${NBSP}0,10 (+1,5%) desde 13/10/2026`);
    expect(dialogo.querySelector("[data-parado]")?.getAttribute("data-parado")).toBe("false");
    await userEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(voltar).toHaveBeenCalledTimes(1);
  });

  describe("o combustível escolhido no aparelho fica em foco (FR-012)", () => {
    afterEach(() => localStorage.clear());

    it("com etanol escolhido, o destaque, o Gasosinha e a aba aberta são do etanol", async () => {
      localStorage.setItem("gasosinha-combustivel", "etanol");
      render(
        <QueryClientProvider client={clienteComDados()}>
          <PainelDetalhe modo="modal" cnpj={dados.cnpj} hoje="2026-10-27" />
        </QueryClientProvider>,
      );
      const dialogo = await screen.findByRole("dialog");
      expect(within(dialogo).getByText(/Preço mais recente/).textContent).toContain("Etanol");
      expect(dialogo.querySelector("[aria-live='polite']")?.textContent).toBe(`Etanol subiu R$${NBSP}0,10 (+2,2%) desde 13/10/2026`);
      expect(within(dialogo).getByRole("tab", { name: "Etanol" }).getAttribute("aria-selected")).toBe("true");
    });

    it("no servidor, o foco é a gasolina comum, qualquer que seja a escolha guardada (R7)", () => {
      localStorage.setItem("gasosinha-combustivel", "etanol");
      const html = renderToString(
        <QueryClientProvider client={clienteComDados()}>
          <PainelDetalhe modo="pagina" cnpj={dados.cnpj} hoje="2026-10-27" />
        </QueryClientProvider>,
      );
      expect(html).toContain("Gasolina comum subiu");
    });
  });

  it('modo="pagina": o HTML do servidor já tem o nome e o preço, sem portal, e "Fechar" leva a / (D4)', () => {
    const html = renderToString(
      <QueryClientProvider client={clienteComDados()}>
        <PainelDetalhe modo="pagina" cnpj={dados.cnpj} hoje="2026-10-27" />
      </QueryClientProvider>,
    );
    expect(html).toContain("IGUEP INCORPORADORA GUEDES PEREIRA LTDA");
    expect(html).toContain("6,59");
    const documento = new DOMParser().parseFromString(html, "text/html");
    // No servidor a preferência por menos movimento é desconhecida: o Gasosinha começa parado.
    expect(documento.querySelector("[data-parado]")?.getAttribute("data-parado")).toBe("true");
    // "Fechar" é um link para o mapa do site, nunca um "voltar" que poderia sair dele.
    const fechar = [...documento.querySelectorAll("a")].find((a) => a.textContent?.trim() === "Fechar");
    expect(fechar?.getAttribute("href")).toBe("/");
    expect(html).not.toContain("Voltar ao mapa");
  });

  it('modo="pagina": é um cartão nomeado pelo posto, não um diálogo, e "Fechar" não volta no histórico (D4)', async () => {
    render(
      <QueryClientProvider client={clienteComDados()}>
        <PainelDetalhe modo="pagina" cnpj={dados.cnpj} hoje="2026-10-27" />
      </QueryClientProvider>,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    const cartao = screen.getByRole("region", { name: "IGUEP INCORPORADORA GUEDES PEREIRA LTDA" });
    expect(within(cartao).getByRole("link", { name: "Fechar" }).getAttribute("href")).toBe("/");
    expect(voltar).not.toHaveBeenCalled();
  });

  describe("histórico longo: as 6 coletas mais recentes e o resto sob demanda (D2)", () => {
    // 15 coletas semanais, da mais recente (20/10) para a mais antiga.
    const semanas = (n: number, inicial: number) =>
      Array.from({ length: n }, (_, i) => {
        const data = new Date(Date.UTC(2026, 9, 20 - 7 * i)).toISOString().slice(0, 10);
        return { data, precoMilesimos: inicial - i * 10, fonte: FONTE };
      });
    const longo: DetalhePostoDados = {
      ...dados,
      historicos: { gasolina_comum: semanas(15, 6590), etanol: semanas(9, 4590) },
    };
    const clienteLongo = () => {
      const cliente = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
      cliente.setQueryData(["detalhe-posto", longo.cnpj], longo);
      return cliente;
    };
    const coletasNaLista = () => within(screen.getByRole("list", { name: "Todas as coletas" })).getAllByRole("listitem");

    it("mostra as 6 mais recentes e o botão; cada clique traz mais, com o foco na primeira nova, até acabar", async () => {
      render(
        <QueryClientProvider client={clienteLongo()}>
          <PainelDetalhe modo="modal" cnpj={longo.cnpj} hoje="2026-10-27" />
        </QueryClientProvider>,
      );
      await screen.findByRole("dialog");
      expect(coletasNaLista()).toHaveLength(6);
      expect(screen.getByText("15 coletas")).toBeTruthy();
      await userEvent.click(screen.getByRole("button", { name: "Mostrar as 9 coletas restantes" }));
      expect(coletasNaLista()).toHaveLength(15);
      await waitFor(() => expect(document.activeElement).toBe(coletasNaLista()[6]));
      expect(screen.queryByRole("button", { name: /Mostrar/ })).toBeNull();
    });

    it("trocar de aba mostra o histórico daquele combustível, e a paginação recomeça pelas 6 primeiras", async () => {
      render(
        <QueryClientProvider client={clienteLongo()}>
          <PainelDetalhe modo="modal" cnpj={longo.cnpj} hoje="2026-10-27" />
        </QueryClientProvider>,
      );
      await screen.findByRole("dialog");
      await userEvent.click(screen.getByRole("button", { name: "Mostrar as 9 coletas restantes" }));
      expect(coletasNaLista()).toHaveLength(15);
      await userEvent.click(screen.getByRole("tab", { name: "Etanol" }));
      expect(coletasNaLista()).toHaveLength(6);
      expect(coletasNaLista()[0].textContent).toBe(`20/10/2026R$${NBSP}4,59`);
      expect(screen.getByText("9 coletas")).toBeTruthy();
      await userEvent.click(screen.getByRole("tab", { name: "Gasolina comum" }));
      expect(coletasNaLista()).toHaveLength(6);
    });

    it("na página do posto, o HTML do servidor já traz as 6 primeiras", () => {
      const html = renderToString(
        <QueryClientProvider client={clienteLongo()}>
          <PainelDetalhe modo="pagina" cnpj={longo.cnpj} hoje="2026-10-27" />
        </QueryClientProvider>,
      );
      const documento = new DOMParser().parseFromString(html, "text/html");
      expect(documento.querySelectorAll("ol[aria-label='Todas as coletas'] li")).toHaveLength(6);
    });
  });

  it("no celular, o detalhe abre como folha na metade da tela, sem escurecer nem travar o toque no mapa (D9)", async () => {
    render(
      <QueryClientProvider client={clienteComDados()}>
        <PainelDetalhe modo="modal" cnpj={dados.cnpj} hoje="2026-10-27" />
      </QueryClientProvider>,
    );
    const folha = await screen.findByRole("dialog", { name: "IGUEP INCORPORADORA GUEDES PEREIRA LTDA" });
    expect(folha.getAttribute("data-vaul-drawer-direction")).toBe("bottom");
    // Com menos movimento, a folha não anima (Princípio VII, D13).
    expect(folha.className).toContain("motion-reduce:animate-none!");
    expect(folha.className).toContain("motion-reduce:transition-none!");
    expect(document.querySelector("[data-vaul-overlay]")).toBeNull();
    // O mapa acima da folha continua respondendo ao toque: a página não fica com os toques travados.
    await waitFor(() => expect(document.body.style.pointerEvents).not.toBe("none"));
  });

  describe("no computador, o detalhe não trava o mapa nem a lista (D1)", () => {
    const original = window.matchMedia;
    beforeEach(() => {
      window.matchMedia = (consulta: string) => ({ ...original(consulta), matches: consulta === "(min-width: 768px)" });
    });
    afterEach(() => {
      window.matchMedia = original;
    });

    function renderizarComOResto(aoClicarFora: () => void) {
      render(
        <QueryClientProvider client={clienteComDados()}>
          {/* Faz o papel do mapa e da lista, que ficam fora do painel. */}
          <button type="button" onClick={aoClicarFora}>
            Fora do painel
          </button>
          <PainelDetalhe modo="modal" cnpj={dados.cnpj} hoje="2026-10-27" />
        </QueryClientProvider>,
      );
    }

    it("não há sobreposição, o resto da tela continua clicável e clicar fora não fecha o detalhe", async () => {
      const aoClicarFora = vi.fn();
      renderizarComOResto(aoClicarFora);
      const dialogo = await screen.findByRole("dialog");
      expect(document.querySelector("[data-slot='sheet-overlay']")).toBeNull();
      await userEvent.click(screen.getByRole("button", { name: "Fora do painel" }));
      expect(aoClicarFora).toHaveBeenCalledTimes(1);
      expect(voltar).not.toHaveBeenCalled();
      expect(dialogo.isConnected).toBe(true);
    });

    it("ao abrir, o foco vai para o painel", async () => {
      renderizarComOResto(vi.fn());
      const dialogo = await screen.findByRole("dialog");
      expect(dialogo.contains(document.activeElement)).toBe(true);
    });

    it("Esc e \"Fechar\" continuam fechando, cada um com um router.back()", async () => {
      renderizarComOResto(vi.fn());
      await screen.findByRole("dialog");
      await userEvent.keyboard("{Escape}");
      expect(voltar).toHaveBeenCalledTimes(1);
      await userEvent.click(screen.getByRole("button", { name: "Fechar" }));
      expect(voltar).toHaveBeenCalledTimes(2);
    });
  });
});
