import { SeloIdadeAntiga } from "@/components/lista/Selos";
import { IconeBalanca } from "@/components/marca/Icones";
import type { ComparacaoEtanolVM } from "@/features/postos/domain/detalhe";

/**
 * "Etanol compensa?" (US3, FR-019 a FR-021): o percentual, a conclusão pela regra dos 70% e a data
 * das coletas comparadas, com o aviso de que a regra é uma referência geral. Tudo é texto: a
 * conclusão nunca depende de cor, e o ícone só decora. Com coletas antigas, a idade vem em destaque,
 * com o mesmo selo da tabela. Sem par na mesma data, só a frase que diz isso. Só renderiza: os
 * textos vêm prontos do VM.
 */
export function ComparacaoEtanol({ vm }: { vm: ComparacaoEtanolVM }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="font-serif text-xl font-semibold text-ink md:text-lg">Etanol compensa?</h3>
      {"semPar" in vm ? (
        <p className="text-sm text-ink-2">{vm.semPar}</p>
      ) : (
        <div className="flex items-start gap-2.5">
          <IconeBalanca className="mt-0.5 size-5 shrink-0 text-ink-2" />
          <div className="flex min-w-0 flex-col items-start gap-2">
            <p className="text-base text-ink">{vm.texto}</p>
            {vm.idadeAntiga && <SeloIdadeAntiga idade={vm.idade} />}
            {/* ink-2: sobre o vidro do cartão, ink-3 pode ficar abaixo de 4,5:1. */}
            <p className="text-sm text-ink-2">{vm.aviso}</p>
          </div>
        </div>
      )}
    </div>
  );
}
