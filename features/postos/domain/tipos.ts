import type { Combustivel } from "@/features/combustiveis/domain/combustiveis";
import type { DataISO } from "@/lib/formato";

/** Um preço com a data da coleta. O preço circula como inteiro em milésimos (6,59 → 6590). */
export type PrecoDatado = {
  data: DataISO;
  precoMilesimos: number;
};

/** Uma coleta de um combustível, com a fonte (Princípio I). */
export type Coleta = PrecoDatado & {
  fonte: string;
};

/** As duas últimas coletas de um combustível num posto. A anterior só serve para a variação. */
export type ColetasDoCombustivel = {
  atual: Coleta;
  anterior?: PrecoDatado;
};

/**
 * Posto como vem do RPC `postos_com_combustiveis_na_area` (002): todos os postos da área, vendam ou
 * não o combustível escolhido, com a lista do cadastro e as coletas de cada combustível coletado.
 */
export type PostoComCombustiveis = {
  cnpj: string;
  nome: string;
  bandeira: string | null;
  municipio: string;
  lat: number;
  lng: number;
  combustiveisCadastro: Combustivel[];
  coletas: Partial<Record<Combustivel, ColetasDoCombustivel>>;
};

/**
 * Posto no mapa e na lista, na visão de um combustível (`postosDoCombustivel`): as coletas são as
 * daquele combustível, e sem elas o posto é "sem preço". A coleta anterior não traz fonte, porque
 * só serve para a variação.
 */
export type PostoNoMapa = {
  cnpj: string;
  nome: string;
  bandeira: string | null;
  municipio: string;
  lat: number;
  lng: number;
  /** O combustível desta visão: dá o nome e a unidade dos textos (R9). */
  combustivel: Combustivel;
  coletaAtual?: Coleta;
  coletaAnterior?: PrecoDatado;
};

/** [oeste, sul, leste, norte], em graus. */
export type Bbox = readonly [oeste: number, sul: number, leste: number, norte: number];
