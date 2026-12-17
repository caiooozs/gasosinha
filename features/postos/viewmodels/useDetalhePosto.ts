"use client";

import { isServer, useSuspenseQuery } from "@tanstack/react-query";
import { useCombustivel } from "@/features/combustiveis/viewmodels/useCombustivel";
import type { DataISO } from "@/lib/formato";
import { montarDetalheVM, type DetalheVM } from "../domain/detalhe";
import { buscarDetalhePosto } from "../services/postos.service";
import { chaves } from "./chaves";
import { useHoje } from "./useHoje";

const UMA_HORA_MS = 3_600_000;

/**
 * Detalhe do posto (contracts/ui.md). Usa `useSuspenseQuery` com a mesma chave da hidratação feita
 * no servidor, então a página e o modal já chegam com os dados. `null` quando o posto não existe.
 * O combustível em foco é o escolhido no aparelho (FR-012); no servidor e na hidratação, a gasolina
 * comum (R7). Trocar de combustível não refaz a consulta.
 *
 * No servidor o dado hidratado vale como sempre novo (`"static"`): com outro `staleTime`, o TanStack
 * lê o relógio para saber se ele envelheceu, e com Cache Components isso interrompe o pré-render da
 * página do posto, que ia ao navegador incompleta e com uma cópia escondida da tela (D12). No
 * navegador, o dado envelhece em uma hora, como antes.
 */
export function useDetalhePosto(cnpj: string, hoje: DataISO): DetalheVM | null {
  const hojeAtual = useHoje(hoje);
  const { combustivel } = useCombustivel();
  const { data } = useSuspenseQuery({
    queryKey: chaves.detalhePosto(cnpj),
    queryFn: () => buscarDetalhePosto(cnpj),
    staleTime: isServer ? "static" : UMA_HORA_MS,
  });
  return data ? montarDetalheVM(data, hojeAtual, combustivel) : null;
}
