"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import {
  COMBUSTIVEIS,
  COMBUSTIVEL_PADRAO,
  infoCombustivel,
  resolverCombustivel,
  type Combustivel,
} from "../domain/combustiveis";

/** A chave da escolha no aparelho (R7). A escolha não vai para a URL nem para nenhuma requisição. */
export const CHAVE_COMBUSTIVEL = "gasosinha-combustivel";
const MARCA_TROCA = "gasosinha:combustivel-trocado";

// Quando o armazenamento está bloqueado, a escolha vale só na memória desta página.
let escolhaEmMemoria: Combustivel | null = null;
const ouvintes = new Set<() => void>();

function avisar() {
  for (const ouvinte of ouvintes) ouvinte();
}

function lerEscolha(): Combustivel {
  try {
    return resolverCombustivel(localStorage.getItem(CHAVE_COMBUSTIVEL));
  } catch {
    return escolhaEmMemoria ?? COMBUSTIVEL_PADRAO;
  }
}

/** Os outros hooks da página (ouvinte em memória) e as outras abas (evento `storage`). */
function assinar(ouvinte: () => void) {
  ouvintes.add(ouvinte);
  const aoMudarEmOutraAba = (evento: StorageEvent) => {
    if (evento.key === null || evento.key === CHAVE_COMBUSTIVEL) ouvinte();
  };
  window.addEventListener("storage", aoMudarEmOutraAba);
  return () => {
    ouvintes.delete(ouvinte);
    window.removeEventListener("storage", aoMudarEmOutraAba);
  };
}

// No servidor e na hidratação vale gasolina comum; o navegador corrige depois (R7).
const noServidor = (): Combustivel => COMBUSTIVEL_PADRAO;

const OPCOES = COMBUSTIVEIS.map(({ id, nome }) => ({ id, nome }));

export type CombustivelVM = {
  combustivel: Combustivel;
  /** O nome de exibição (FR-022). */
  nome: string;
  /** Os seis, na ordem fixa, para o seletor. */
  opcoes: readonly { id: Combustivel; nome: string }[];
  escolher: (combustivel: Combustivel) => void;
  /** "Mostrando os preços de etanol" depois de uma troca, para a região aria-live (FR-018). */
  anuncio: string | null;
};

/** O combustível escolhido, guardado no aparelho e igual em todos os hooks da página (FR-016). */
export function useCombustivel(): CombustivelVM {
  const combustivel = useSyncExternalStore(assinar, lerEscolha, noServidor);
  const [anuncio, definirAnuncio] = useState<string | null>(null);

  const escolher = useCallback((proximo: Combustivel) => {
    try {
      localStorage.setItem(CHAVE_COMBUSTIVEL, proximo);
    } catch {
      // armazenamento bloqueado: a escolha vale só nesta visita
      escolhaEmMemoria = proximo;
    }
    performance.mark(MARCA_TROCA);
    definirAnuncio(`Mostrando os preços de ${infoCombustivel(proximo).nomeEmFrase}`);
    avisar();
  }, []);

  return { combustivel, nome: infoCombustivel(combustivel).nome, opcoes: OPCOES, escolher, anuncio };
}
