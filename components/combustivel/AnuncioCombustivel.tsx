/**
 * O aviso da troca de combustível para leitores de tela ("Mostrando os preços de etanol", FR-018).
 * A região fica sempre no documento, vazia até a primeira troca, para o anúncio ser lido.
 */
export function AnuncioCombustivel({ texto }: { texto: string | null }) {
  return (
    <p className="sr-only" aria-live="polite">
      {texto ?? ""}
    </p>
  );
}
