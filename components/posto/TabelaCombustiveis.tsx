import { cn } from "cn";
import { SeloIdadeAntiga, SeloSemPreco } from "@/components/lista/Selos";
import type { Combustivel } from "@/features/combustiveis/domain/combustiveis";
import type { CombustivelDetalheVM } from "@/features/postos/domain/detalhe";

/**
 * Os preços do posto por combustível (FR-007 a FR-010 da 002): uma linha por combustível que ele
 * vende, na ordem recebida, com o preço, a fonte, a data e a idade da coleta e a variação, ou "sem
 * preço". A linha do combustível em foco tem uma barra à esquerda e "em foco" para leitores de tela.
 * No GNV, o visível ("R$ 4,99/m³") fica escondido dos leitores de tela, que leem "por metro cúbico"
 * (R9). Só renderiza: todos os textos vêm prontos do VM.
 *
 * Mobile first: quatro colunas não cabem nos 280 px úteis de um celular de 320 px, nem no cartão
 * de 336 px do computador. Cada linha vira um bloco de duas colunas (nome e preço em cima; coleta e
 * variação embaixo), e os cabeçalhos ficam só para leitores de tela. Como o CSS troca o `display`
 * da tabela, os papéis ARIA ficam explícitos para a semântica de tabela não se perder.
 */
export function TabelaCombustiveis({ linhas, emFoco }: { linhas: CombustivelDetalheVM[]; emFoco: Combustivel | null }) {
  return (
    <table role="table" className="block w-full text-left">
      <caption className="block pb-2 text-left font-serif text-xl font-semibold text-ink md:text-lg">Preços por combustível</caption>
      <thead role="rowgroup" className="sr-only">
        <tr role="row">
          <th role="columnheader" scope="col">
            Combustível
          </th>
          <th role="columnheader" scope="col">
            Preço
          </th>
          <th role="columnheader" scope="col">
            Coleta
          </th>
          <th role="columnheader" scope="col">
            Variação
          </th>
        </tr>
      </thead>
      <tbody role="rowgroup" className="block">
        {linhas.map((linha) => {
          const foco = linha.combustivel === emFoco;
          return (
            <tr
              key={linha.combustivel}
              role="row"
              data-em-foco={foco ? "true" : "false"}
              className={cn(
                "grid grid-cols-2 items-start gap-x-3 gap-y-1 border-b border-line py-3 pl-2.5 last:border-b-0",
                // A forma marca o foco, além do texto para leitores de tela (Princípio VII).
                foco && "shadow-[inset_3px_0_0_0_var(--color-ink)]",
              )}
            >
              <th
                role="rowheader"
                scope="row"
                className={cn("text-sm leading-5 font-medium break-words text-ink", foco && "font-semibold")}
              >
                {linha.nome}
              </th>

              {linha.semPreco ? (
                <td role="cell" colSpan={3} className="justify-self-end">
                  {foco && <span className="sr-only">em foco. </span>}
                  <SeloSemPreco />
                </td>
              ) : (
                <>
                  <td role="cell" className="text-right">
                    {foco && <span className="sr-only">em foco. </span>}
                    <span aria-hidden="true" className="text-base leading-5 font-semibold whitespace-nowrap text-ink tabular-nums">
                      {linha.preco}
                    </span>
                    <span className="sr-only">{linha.precoAcessivel}. </span>
                    <span className="sr-only">Fonte: {linha.fonte}</span>
                  </td>
                  <td role="cell" className="text-xs leading-4 text-ink-2 tabular-nums">
                    <span className="block">
                      <span className="sr-only">coletado em </span>
                      <span className="text-ink">{linha.data}</span>
                      {/* A sigla da fonte: o nome completo já foi lido na célula do preço. */}
                      <span aria-hidden="true">
                        {" · "}
                        <span>{linha.fonteCurta}</span>
                      </span>
                    </span>
                    {linha.idadeAntiga && linha.idade ? (
                      <span className="block pt-1">
                        <SeloIdadeAntiga idade={linha.idade} />
                      </span>
                    ) : (
                      <span className="block pt-0.5">{linha.idade}</span>
                    )}
                  </td>
                  <td role="cell" className="text-right text-xs leading-4 text-ink-2 tabular-nums">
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
