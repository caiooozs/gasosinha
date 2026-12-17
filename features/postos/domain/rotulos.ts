import { infoCombustivel } from "@/features/combustiveis/domain/combustiveis";
import { formatarData, formatarIdade, formatarPreco, formatarPrecoAcessivel, type DataISO } from "@/lib/formato";
import { calcularIdade } from "./idade";
import type { PostoNoMapa } from "./tipos";

export const SEM_PRECO = "sem preço";
export const BANDEIRA_NAO_INFORMADA = "bandeira não informada";

/** "ANP – Levantamento de Preços de Combustíveis" → "ANP": a sigla, antes do travessão. */
export function siglaDaFonte(fonte: string): string {
  return fonte.split(" – ")[0].trim() || fonte;
}

/** A bandeira para exibição: nula ou vazia vira "bandeira não informada". */
export function bandeiraParaExibir(bandeira: string | null): string {
  const limpa = bandeira?.trim();
  return limpa ? limpa : BANDEIRA_NAO_INFORMADA;
}

/**
 * As duas partes do rótulo do marcador (FR-007), "R$ 6,59" e "há 7 d", que a identidade visual
 * mostra com pesos diferentes. No GNV, o preço leva a unidade: "R$ 4,89/m³" (R9). Sem coleta,
 * devolve `null`: o marcador mostra "sem preço" (FR-008).
 */
export function partesRotuloMarcador(posto: PostoNoMapa, hoje: DataISO): { preco: string; idade: string } | null {
  const coleta = posto.coletaAtual;
  if (!coleta) return null;
  return {
    preco: formatarPreco(coleta.precoMilesimos, infoCombustivel(posto.combustivel).unidade),
    idade: formatarIdade(calcularIdade(coleta.data, hoje), true),
  };
}

/**
 * Nome lido por leitores de tela, com o combustível e a data completa da coleta (FR-007, FR-018,
 * Princípio I): "NOME, BANDEIRA, etanol R$ 4,59 há 3 d, coletado em 20/10/2026" ou "NOME,
 * BANDEIRA, sem preço". No GNV, o preço é lido "por metro cúbico" (R9). Com a `idadeCurta` do
 * marcador, o nome contém o texto visível dele ("R$ 4,59 há 3 d"), para quem usa comando de voz
 * dizer o que vê (WCAG 2.5.3). O "mais barato da área" também entra no nome, porque no marcador ele
 * é verde e tem uma seta.
 */
export function nomeAcessivelMarcador(posto: PostoNoMapa, opcoes: { maisBarato?: boolean; idadeCurta?: string } = {}): string {
  const inicio = `${posto.nome}, ${bandeiraParaExibir(posto.bandeira)}`;
  const coleta = posto.coletaAtual;
  if (!coleta) return `${inicio}, ${SEM_PRECO}`;
  const { nomeEmFrase, unidade } = infoCombustivel(posto.combustivel);
  const preco = formatarPrecoAcessivel(coleta.precoMilesimos, unidade);
  const rotulo = opcoes.idadeCurta ? `${preco} ${opcoes.idadeCurta}` : preco;
  const nome = `${inicio}, ${nomeEmFrase} ${rotulo}, coletado em ${formatarData(coleta.data)}`;
  return opcoes.maisBarato ? `${nome}, mais barato da área` : nome;
}
