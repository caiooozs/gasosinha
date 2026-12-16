"use client";

import { useState } from "react";
import type { Combustivel } from "@/features/combustiveis/domain/combustiveis";

export type AbaHistoricoVM = {
  /** O combustível da aba aberta no histórico do detalhe; `null` sem nenhum combustível com coleta. */
  aba: Combustivel | null;
  escolher: (combustivel: Combustivel) => void;
};

/**
 * A aba aberta no histórico do detalhe (contracts/ui.md da 002). Abre no combustível em foco, se
 * ele tem coleta, ou no primeiro das `opcoes` (os combustíveis com coleta, na ordem fixa). Enquanto
 * a pessoa não escolhe, a aba acompanha o foco; outro posto volta à aba inicial, sem esperar um
 * efeito: o ajuste acontece no próprio render, como no `usePaginacao`.
 */
export function useAbaHistorico(cnpj: string, opcoes: readonly Combustivel[], emFoco: Combustivel | null): AbaHistoricoVM {
  const [estado, setEstado] = useState<{ cnpj: string; escolhida: Combustivel | null }>({ cnpj, escolhida: null });
  if (estado.cnpj !== cnpj) setEstado({ cnpj, escolhida: null });

  const escolhida = estado.cnpj === cnpj && estado.escolhida !== null && opcoes.includes(estado.escolhida) ? estado.escolhida : null;
  const inicial = emFoco !== null && opcoes.includes(emFoco) ? emFoco : (opcoes[0] ?? null);
  const escolher = (combustivel: Combustivel) => setEstado({ cnpj, escolhida: combustivel });
  return { aba: escolhida ?? inicial, escolher };
}
