"use client";

import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { IconeMarcado } from "@/components/marca/Icones";
import { RadioGroup } from "@/components/ui/radio-group";
import type { Combustivel } from "@/features/combustiveis/domain/combustiveis";

// Alvos de 44 px no celular, menores no computador (FR-022). O nome nunca é cortado: o chip cresce,
// e o grupo quebra linha.
const CHIP =
  "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-line-strong bg-transparent px-3.5 text-sm font-semibold text-ink-2 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink md:min-h-8 md:px-3 data-[state=checked]:border-ink data-[state=checked]:bg-ink data-[state=checked]:text-bg motion-reduce:transition-none";

export type SeletorCombustivelProps = {
  valor: Combustivel;
  /** Os seis, na ordem fixa, com os nomes do FR-022. */
  opcoes: readonly { id: Combustivel; nome: string }[];
  onEscolher: (combustivel: Combustivel) => void;
  /** O nome do grupo para leitores de tela. */
  rotulo?: string;
};

/**
 * A escolha do combustível (R8): um grupo de rádios em forma de chips. As setas movem e escolhem, e
 * o escolhido tem a cor invertida e a marca (Princípio VII). Só renderiza.
 */
export function SeletorCombustivel({ valor, opcoes, onEscolher, rotulo = "Combustível" }: SeletorCombustivelProps) {
  return (
    <RadioGroup
      aria-label={rotulo}
      value={valor}
      onValueChange={(escolhido) => onEscolher(escolhido as Combustivel)}
      className="flex flex-wrap gap-2"
    >
      {opcoes.map(({ id, nome }) => (
        <RadioGroupPrimitive.Item key={id} value={id} className={CHIP}>
          {id === valor && <IconeMarcado className="-ml-0.5 size-3.5 shrink-0" />}
          {nome}
        </RadioGroupPrimitive.Item>
      ))}
    </RadioGroup>
  );
}
