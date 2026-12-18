import { cn } from "cn";
import { Gasosinha } from "@/components/gasosinha/Gasosinha";
import { IconeRelogio } from "@/components/marca/Icones";
import { Moeda } from "@/components/numeros/Moeda";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { DetalheVM } from "@/features/postos/domain/detalhe";
import type { DirecaoVariacao } from "@/features/postos/domain/variacao";
import type { AbaHistoricoVM } from "@/features/postos/viewmodels/useAbaHistorico";
import type { HistoricoPaginadoVM } from "@/features/postos/viewmodels/useHistoricoPaginado";
import { ComparacaoEtanol } from "./ComparacaoEtanol";
import { GradeVariacoes } from "./GradeVariacoes";
import { GraficoHistorico } from "./GraficoHistorico";
import { HistoricoPrecos } from "./HistoricoPrecos";
import { TabelaCombustiveis } from "./TabelaCombustiveis";

const ROTULO = "text-xs leading-4 font-medium tracking-wide text-ink-3 uppercase";

/*
 * A faixa das abas do histórico, mobile first: no celular, uma linha só, que rola dentro dela (de
 * borda a borda do cartão, com as pontas esmaecidas e sem barra), para o gráfico ficar logo abaixo
 * da escolha; o cartão nunca rola para o lado. No computador, os chips quebram linha. `h-auto` no
 * mesmo seletor do shadcn (`group-data-horizontal/tabs:h-8`): sem isso, a segunda linha de chips
 * cobria a contagem e o gráfico. O `py-1` deixa o contorno de foco caber dentro da rolagem.
 */
const FAIXA_ABAS =
  "flex h-auto w-auto -mx-5 min-w-0 flex-nowrap justify-start gap-1.5 overflow-x-auto overscroll-x-contain rounded-none bg-transparent px-5 py-1 group-data-horizontal/tabs:h-auto snap-x snap-proximity scroll-px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [mask-image:linear-gradient(to_right,transparent,black_20px,black_calc(100%-20px),transparent)] md:mx-0 md:flex-wrap md:overflow-visible md:px-0 md:[mask-image:none]";

// As abas do histórico como chips: a aberta é preenchida, e as outras só têm contorno (Princípio VII).
const ABA =
  "h-10 flex-none snap-start cursor-pointer rounded-full border border-line-strong bg-transparent px-3.5 text-sm font-semibold text-ink-2 shadow-none after:hidden hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink md:h-8 md:px-3 data-active:border-ink data-active:bg-ink data-active:text-bg data-active:shadow-none dark:data-active:border-ink dark:data-active:bg-ink dark:data-active:text-bg";

const COR_VARIACAO: Record<DirecaoVariacao, string> = {
  subiu: "text-yellow-ink",
  caiu: "text-green-ink",
  igual: "text-ink-2",
};

/**
 * Mantém o chip da aba aberta à vista na faixa que rola no celular (por exemplo, quando o histórico
 * abre no GNV, o último). Mexe só na rolagem horizontal da faixa, nunca na do cartão. É chamada a
 * cada render, pelo `ref` em arrow; quando o chip já está à vista, não faz nada.
 */
function manterAbaAtivaVisivel(faixa: HTMLDivElement | null, parado: boolean) {
  const ativa = faixa?.querySelector<HTMLElement>('[role="tab"][data-state="active"]');
  if (!faixa || !ativa || faixa.scrollWidth <= faixa.clientWidth) return;
  const folga = 20;
  const caixa = faixa.getBoundingClientRect();
  const chip = ativa.getBoundingClientRect();
  const desvio = chip.left < caixa.left + folga ? chip.left - caixa.left - folga : Math.max(0, chip.right - caixa.right + folga);
  if (desvio !== 0) faixa.scrollBy({ left: desvio, behavior: parado ? "auto" : "smooth" });
}

/**
 * Detalhe do posto (FR-013 a FR-020 da 001; FR-007 a FR-012 da 002): nome, bandeira, endereço, o
 * preço mais recente do combustível em foco com data, idade e fonte, o Gasosinha apresentando a
 * variação desde a coleta anterior, a tabela com todos os combustíveis, a comparação etanol ×
 * gasolina comum (US3) e o histórico, com uma aba por combustível com coleta. Só renderiza o que
 * recebe: o `vm`, o `parado`, a aba e a página do histórico vêm do `PainelDetalhe` (Princípio IV).
 * Sem `historico`, a lista mostra todas as coletas; sem `abaHistorico`, o histórico abre no primeiro
 * combustível e as abas trocam sozinhas.
 */
export function DetalhePosto({
  vm,
  parado,
  idTitulo,
  historico,
  abaHistorico,
}: {
  vm: DetalheVM;
  parado: boolean;
  idTitulo?: string;
  historico?: HistoricoPaginadoVM;
  abaHistorico?: AbaHistoricoVM;
}) {
  const gasosinha = <Gasosinha reacao={vm.reacao} texto={vm.textoReacao} parado={parado} />;
  const abaControlada = abaHistorico ? { value: abaHistorico.aba ?? undefined } : { defaultValue: vm.historicos[0]?.combustivel };
  const aoTrocarAba = (valor: string) => {
    const escolhido = vm.historicos.find((h) => h.combustivel === valor);
    if (escolhido) abaHistorico?.escolher(escolhido.combustivel);
  };
  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-1.5 px-5 pt-5 pb-5 md:gap-1 md:px-4 md:pt-2 md:pb-4">
        <p className={ROTULO}>{vm.bandeira}</p>
        <h2 id={idTitulo} className="font-serif text-2xl font-semibold tracking-[-0.01em] text-ink md:text-[22px] md:leading-7">
          {vm.nome}
        </h2>
        <p className="text-sm text-ink-2">{vm.endereco}</p>
        {vm.avisoInativo && (
          <p className="mt-2 rounded-[10px] border border-yellow-line bg-yellow-soft px-3 py-2 text-sm font-medium text-yellow-ink">
            {vm.avisoInativo}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2 border-t border-line px-5 pt-5 pb-5 md:px-4 md:pt-4 md:pb-4">
        {vm.semCombustivel ? (
          <p className="text-sm text-ink-2">{vm.semCombustivel}</p>
        ) : (
          <>
            <p className={ROTULO}>
              Preço mais recente{vm.emFoco && <span className="text-ink"> · {vm.emFoco.nome}</span>}
            </p>
            {vm.semPreco ? (
              <div className="flex flex-col items-start gap-3">
                {gasosinha}
                {vm.textoSemPreco && <p className="text-sm text-ink-2">{vm.textoSemPreco}</p>}
              </div>
            ) : (
              <>
                <div className="flex items-end justify-between gap-3">
                  <p className="text-[56px] leading-[56px] font-semibold tracking-tighter text-ink md:text-[44px] md:leading-[46px]">
                    {/* No GNV, o visível traz "/m³" e o leitor de tela ouve "por metro cúbico" (R9). */}
                    {vm.precoAtual && (
                      <span aria-hidden="true">
                        <Moeda texto={vm.precoAtual} classeSimbolo="text-[0.45em]" />
                      </span>
                    )}
                    {vm.precoAtualAcessivel && <span className="sr-only">{vm.precoAtualAcessivel}</span>}
                  </p>
                  {vm.variacaoPercentual && vm.direcaoVariacao && (
                    // Destaque visual do percentual; o texto completo da variação vem logo abaixo, na fala do Gasosinha.
                    <p aria-hidden="true" className="flex flex-col items-end gap-1 pb-1">
                      <span
                        className={cn(
                          "font-serif text-[32px] leading-none font-light tracking-[-0.04em] tabular-nums md:text-[28px]",
                          COR_VARIACAO[vm.direcaoVariacao],
                        )}
                      >
                        {vm.variacaoPercentual}
                      </span>
                      <span className="text-[11px] leading-3 text-ink-2">desde a coleta anterior</span>
                    </p>
                  )}
                </div>
                <p className="text-base text-ink">Coletado em {vm.dataAtual}</p>
                <p
                  data-antiga={vm.idadeAntiga ? "true" : "false"}
                  className={cn(
                    "inline-flex w-max items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-semibold",
                    vm.idadeAntiga ? "border border-yellow-line bg-yellow-soft text-yellow-ink" : "bg-surface text-ink-2",
                  )}
                >
                  {vm.idadeAntiga && <IconeRelogio className="size-3.5" />}
                  {vm.idadeTexto}
                  {vm.idadeAntiga && <span> · coleta antiga</span>}
                </p>
                <p className="text-sm text-ink-2">Fonte: {vm.fonte}</p>
                {/* A variação em R$ e em %, com a data da coleta anterior, ou a falta dela (FR-015, FR-016). */}
                <div className="pt-2">{gasosinha}</div>
              </>
            )}
          </>
        )}
      </div>

      {vm.combustiveis.length > 0 && (
        <div className="border-t border-line px-5 pt-5 pb-5 md:px-4 md:pt-4 md:pb-4">
          <TabelaCombustiveis linhas={vm.combustiveis} emFoco={vm.emFoco?.combustivel ?? null} />
        </div>
      )}

      {vm.comparacaoEtanol && (
        <div className="border-t border-line px-5 pt-5 pb-5 md:px-4 md:pt-4 md:pb-4">
          <ComparacaoEtanol vm={vm.comparacaoEtanol} />
        </div>
      )}

      {vm.historicos.length > 0 && (
        <section aria-label="Histórico de preços" className="flex flex-col gap-3 border-t border-line px-5 pt-5 pb-6 md:px-4 md:pt-4 md:pb-5">
          <h3 className="font-serif text-xl font-semibold text-ink md:text-lg">Histórico</h3>
          <Tabs {...abaControlada} onValueChange={aoTrocarAba} className="gap-3">
            <TabsList ref={(faixa) => manterAbaAtivaVisivel(faixa, parado)} aria-label="Combustível do histórico" className={FAIXA_ABAS}>
              {vm.historicos.map((h) => (
                <TabsTrigger key={h.combustivel} value={h.combustivel} className={ABA}>
                  {h.nome}
                </TabsTrigger>
              ))}
            </TabsList>
            {vm.historicos.map((h) => {
              const coletasVisiveis = historico ? h.historico.slice(0, historico.visiveis) : h.historico;
              return (
                <TabsContent
                  key={h.combustivel}
                  value={h.combustivel}
                  className={cn(
                    "flex flex-col gap-3 text-base",
                    // A troca de combustível entra suave; o gráfico se desenha de novo (FR-011).
                    !parado && "animate-in duration-200 fade-in-0 slide-in-from-bottom-1 motion-reduce:animate-none",
                  )}
                >
                  {/* ink-2: sobre o vidro, ink-3 pode ficar abaixo de 4,5:1. */}
                  <p className="text-sm text-ink-2">
                    {h.historico.length} {h.historico.length === 1 ? "coleta" : "coletas"}
                  </p>
                  {h.grafico && <GraficoHistorico grafico={h.grafico} animar={!parado} />}
                  {h.variacoesColetas.length > 0 && <GradeVariacoes itens={h.variacoesColetas} />}
                  {/* A lista traz todas as coletas (FR-014); o gráfico e a grade, só as mais recentes. */}
                  {h.grafico && <p className={cn(ROTULO, "pt-1")}>Todas as coletas</p>}
                  <HistoricoPrecos itens={coletasVisiveis} mostrarMais={historico?.mostrarMais} />
                </TabsContent>
              );
            })}
          </Tabs>
        </section>
      )}
    </div>
  );
}
