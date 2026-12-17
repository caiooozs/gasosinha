import type { Combustivel } from "@/features/combustiveis/domain/combustiveis";
import type { PostoComCombustiveis, PostoNoMapa } from "./tipos";

/** O posto vende o combustível se o cadastro diz que sim ou se há coleta dele (R3). */
export function vendeCombustivel(posto: PostoComCombustiveis, combustivel: Combustivel): boolean {
  return posto.combustiveisCadastro.includes(combustivel) || posto.coletas[combustivel] !== undefined;
}

/**
 * Só os postos que vendem o combustível, na ordem de entrada e no formato da 001, com as coletas
 * daquele combustível. Sem coleta dele, o posto fica "sem preço": nenhum valor vem de outro
 * combustível (FR-006).
 */
export function postosDoCombustivel(postos: readonly PostoComCombustiveis[], combustivel: Combustivel): PostoNoMapa[] {
  const visao: PostoNoMapa[] = [];
  for (const posto of postos) {
    if (!vendeCombustivel(posto, combustivel)) continue;
    const { cnpj, nome, bandeira, municipio, lat, lng } = posto;
    const coletas = posto.coletas[combustivel];
    visao.push({
      cnpj,
      nome,
      bandeira,
      municipio,
      lat,
      lng,
      combustivel,
      ...(coletas && { coletaAtual: coletas.atual }),
      ...(coletas?.anterior && { coletaAnterior: coletas.anterior }),
    });
  }
  return visao;
}
