import { cn } from "cn";
import { SeloIdadeAntiga, SeloSemPreco } from "@/components/lista/Selos";
import type { Combustivel } from "@/features/combustiveis/domain/combustiveis";
import type { CombustivelDetalheVM } from "@/features/postos/domain/detalhe";

// ink-2, e não ink-3: sobre o vidro do cartão, ink-3 pode ficar abaixo de 4,5:1.
const CABECALHO = "pb-1.5 text-[11px] leading-4 font-medium tracking-wide text-ink-2 uppercase";

/**
 * Os preços do posto por combustível (FR-007 a FR-010 da 002): uma linha por combustível que ele
 * vende, na ordem recebida, com o preço, a fonte, a data e a idade da coleta e a variação, ou "sem
 * preço". A linha do combustível em foco tem uma barra à esquerda e "em foco" para leitores de tela.
 * No GNV, o visível ("R$ 4,99/m³") fica escondido dos leitores de tela, que leem "por metro cúbico"
 * (R9). Só renderiza: todos os textos vêm prontos do VM. Em 320 px, a data, a idade e a variação
 * quebram linha dentro da célula, sem rolagem horizontal.
 */
export function TabelaCombustiveis({ linhas, emFoco }: { linhas: CombustivelDetalheVM[]; emFoco: Combustivel | null }) {
  return (
    <table className="w-full border-collapse text-left">
      <caption className="pb-3 text-left font-serif text-xl font-semibold text-ink md:text-lg">Preços por combustível</caption>
      <thead>
        <tr className="border-b border-line">
          <th scope="col" className={cn(CABECALHO, "pr-1.5 pl-2.5")}>
            Combustível
          </th>
          <th scope="col" className={cn(CABECALHO, "px-1.5 text-right")}>
            Preço
          </th>
          <th scope="col" className={cn(CABECALHO, "px-1.5")}>
            Coleta
          </th>
          <th scope="col" className={cn(CABECALHO, "pl-1.5")}>
            Variação
          </th>
        </tr>
      </thead>
      <tbody>
        {linhas.map((linha) => {
          const foco = linha.combustivel === emFoco;
          return (
            <tr key={linha.combustivel} data-em-foco={foco ? "true" : "false"} className="border-b border-line align-top last:border-b-0">
              <th
                scope="row"
                className={cn(
                  "py-2.5 pr-1.5 pl-2.5 text-sm leading-[18px] font-medium break-words text-ink",
                  // A forma marca o foco, além do texto para leitores de tela (Princípio VII).
                  foco && "font-semibold shadow-[inset_3px_0_0_0_var(--color-ink)]",
                )}
              >
                {linha.nome}
              </th>

              {linha.semPreco ? (
                <td colSpan={3} className="py-2.5 pl-1.5">
                  {foco && <span className="sr-only">em foco. </span>}
                  <SeloSemPreco />
                </td>
              ) : (
                <>
                  <td className="px-1.5 py-2.5 text-right">
                    {foco && <span className="sr-only">em foco. </span>}
                    <span aria-hidden="true" className="block text-[15px] leading-[18px] font-semibold whitespace-nowrap text-ink tabular-nums">
                      {linha.preco}
                    </span>
                    <span className="sr-only">{linha.precoAcessivel}. </span>
                    <span aria-hidden="true" className="block pt-0.5 text-xs text-ink-2">
                      {linha.fonteCurta}
                    </span>
                    <span className="sr-only">Fonte: {linha.fonte}</span>
                  </td>
                  <td className="px-1.5 py-2.5 text-xs leading-4 text-ink-2 tabular-nums">
                    <span className="block text-ink">
                      <span className="sr-only">coletado em </span>
                      {linha.data}
                    </span>
                    {linha.idadeAntiga && linha.idade ? (
                      <span className="block pt-1">
                        <SeloIdadeAntiga idade={linha.idade} />
                      </span>
                    ) : (
                      <span className="block pt-0.5">{linha.idade}</span>
                    )}
                  </td>
                  <td className="py-2.5 pl-1.5 text-xs leading-4 text-ink-2 tabular-nums">
                    {linha.variacao ? (
                      <>
                        <span aria-hidden="true">{linha.variacao.texto}</span>
                        <span className="sr-only">{linha.variacao.acessivel}</span>
                      </>
                    ) : (
                      "sem coleta anterior"
                    )}
                  </td>
                </>
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
