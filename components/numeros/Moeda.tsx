import { cn } from "cn";
import { separarMoeda } from "@/lib/formato";

const NBSP = "\u00A0";
const SUFIXO_M3 = "/m³";

/**
 * Valor em reais com o "R$" menor que o número (identidade visual, padrão do seuimposto: número
 * grande, unidade pequena). O espaço não separável fica junto do símbolo, então o texto continua
 * sendo lido como "R$ 6,59". No GNV, o "/m³" também fica pequeno e colado no número, sem quebrar a
 * linha (R9). Só muda o tamanho: o texto vem pronto do viewmodel.
 */
export function Moeda({ texto, className, classeSimbolo }: { texto: string; className?: string; classeSimbolo?: string }) {
  const { simbolo, valor } = separarMoeda(texto);
  const porM3 = valor.endsWith(SUFIXO_M3);
  const numero = porM3 ? valor.slice(0, -SUFIXO_M3.length) : valor;
  const unidade = cn("text-[0.6em] tracking-normal", classeSimbolo);
  return (
    <span className={cn("whitespace-nowrap tabular-nums", className)}>
      {simbolo && <span className={unidade}>{`${simbolo}${NBSP}`}</span>}
      {numero}
      {porM3 && <span className={unidade}>{SUFIXO_M3}</span>}
    </span>
  );
}
