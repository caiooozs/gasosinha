"use client";

import { useRef, type ReactNode, type RefObject } from "react";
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
 * Com menos movimento, a folha e o fundo aparecem e somem na hora (Princípio VII). A vaul anima os
 * dois sem olhar o `prefers-reduced-motion`, com seletores mais específicos que uma classe, por isso
 * o `!` (T074).
 */
const SEM_MOVIMENTO = "motion-reduce:animate-none! motion-reduce:transition-none!";

const TABULAVEL = 'button:not([disabled]):not([tabindex="-1"]), [href], input, [tabindex]:not([tabindex="-1"])';

/**
 * A escolha do combustível no celular: uma folha que sobe de baixo, com o seletor. É modal, com o
 * fundo escurecido; Esc, "Fechar" e tocar fora fecham, e o foco volta ao botão que a abriu. Ao abrir,
 * o foco vai para o primeiro elemento tabulável do conteúdo: num grupo de rádios, o escolhido. Só
 * renderiza o que recebe.
 */
export function FolhaCombustivel({ aberta, onFechar, focoAoFechar, children }: FolhaCombustivelProps) {
  const conteudoRef = useRef<HTMLDivElement>(null);
  return (
    <Drawer.Root
      open={aberta}
      onOpenChange={(abrir) => {
        if (!abrir) onFechar();
      }}
    >
      <Drawer.Portal>
        <Drawer.Overlay className={`fixed inset-0 z-40 bg-[#1C191766] md:hidden ${SEM_MOVIMENTO}`} />
        <Drawer.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(evento) => {
            // A vaul desliga o foco automático do Radix (autoFocus); sem isto, o foco ficava na pílula,
            // atrás da folha, e o leitor de tela não sabia que ela abriu (T077).
            evento.preventDefault();
            conteudoRef.current?.querySelector<HTMLElement>(TABULAVEL)?.focus();
          }}
          onCloseAutoFocus={(evento) => {
            // Sem Drawer.Trigger, o Radix não sabe quem abriu a folha.
            evento.preventDefault();
            focoAoFechar?.current?.focus();
          }}
          className={`fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-[24px] bg-bg pb-[max(env(safe-area-inset-bottom),20px)] shadow-[0_-12px_32px_#1C19171A] outline-none md:hidden ${SEM_MOVIMENTO}`}
        >
          <div aria-hidden="true" className="mx-auto mt-2.5 h-1.5 w-11 shrink-0 rounded-full bg-line-strong" />
          <div className="flex shrink-0 items-center justify-between gap-3 px-5 pt-3 pb-4">
            <Drawer.Title className="font-serif text-xl font-semibold tracking-[-0.01em] text-ink">Escolher combustível</Drawer.Title>
            <button type="button" onClick={onFechar} className={BOTAO_FECHAR_FOLHA}>
              Fechar
            </button>
          </div>
          <div ref={conteudoRef} className="rolagem-fina min-h-0 overflow-y-auto px-5">
            {children}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
