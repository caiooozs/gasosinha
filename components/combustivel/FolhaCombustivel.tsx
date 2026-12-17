"use client";

import type { ReactNode, RefObject } from "react";
import { Drawer } from "vaul";
import { BOTAO_FECHAR_FOLHA } from "@/components/lista/FolhaLista";

export type FolhaCombustivelProps = {
  aberta: boolean;
  onFechar: () => void;
  /** Recebe o foco quando a folha termina de fechar: o botão da pílula que a abriu. */
  focoAoFechar?: RefObject<HTMLElement | null>;
  children: ReactNode;
};

/**
 * A escolha do combustível no celular: uma folha que sobe de baixo, com o seletor. É modal, com o
 * fundo escurecido; Esc, "Fechar" e tocar fora fecham, e o foco volta ao botão que a abriu. Só
 * renderiza o que recebe.
 */
export function FolhaCombustivel({ aberta, onFechar, focoAoFechar, children }: FolhaCombustivelProps) {
  return (
    <Drawer.Root
      open={aberta}
      onOpenChange={(abrir) => {
        if (!abrir) onFechar();
      }}
    >
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-40 bg-[#1C191766] md:hidden" />
        <Drawer.Content
          aria-describedby={undefined}
          onCloseAutoFocus={(evento) => {
            // Sem Drawer.Trigger, o Radix não sabe quem abriu a folha.
            evento.preventDefault();
            focoAoFechar?.current?.focus();
          }}
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-[24px] bg-bg pb-[max(env(safe-area-inset-bottom),20px)] shadow-[0_-12px_32px_#1C19171A] outline-none md:hidden"
        >
          <div aria-hidden="true" className="mx-auto mt-2.5 h-1.5 w-11 shrink-0 rounded-full bg-line-strong" />
          <div className="flex shrink-0 items-center justify-between gap-3 px-5 pt-3 pb-4">
            <Drawer.Title className="font-serif text-xl font-semibold tracking-[-0.01em] text-ink">Escolher combustível</Drawer.Title>
            <button type="button" onClick={onFechar} className={BOTAO_FECHAR_FOLHA}>
              Fechar
            </button>
          </div>
          <div className="rolagem-fina min-h-0 overflow-y-auto px-5">{children}</div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
