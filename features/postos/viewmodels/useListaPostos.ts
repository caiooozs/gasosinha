"use client";

import { useMemo, useState } from "react";
import { infoCombustivel, type Combustivel } from "@/features/combustiveis/domain/combustiveis";
import type { DataISO } from "@/lib/formato";
import type { SentidoPreco } from "../domain/ordenar-lista";
import { paginarGrupos, textoMostrarMais } from "../domain/paginar";
import type { PostoNoMapa } from "../domain/tipos";
import { montarGruposLista, montarRegua, tituloContagem, tituloContagemCurto } from "./montar-vm";
import type { GrupoListaVM, MostrarMaisVM, ReguaVM } from "./tipos";
import { useHoje } from "./useHoje";
import { usePaginacao } from "./usePaginacao";

/** Quantos postos a lista mostra de cada vez (D2). */
const POSTOS_POR_PAGINA = 20;
const NOME_POSTOS = { singular: "posto", plural: "postos", feminino: false };

export type ListaPostosVM = {
  /** Os grupos da página visível: os primeiros postos, na ordem escolhida (D2). */
  grupos: GrupoListaVM[];
  vazia: boolean;
  /** "8 postos nesta área": sempre o total da área, não só a página visível. */
  titulo: string;
  /** "8 postos": o mesmo total, curto, para a pílula do celular (D9). */
  tituloCurto: string;
  /** "Área visível do mapa · Etanol": de onde vêm os postos e de qual combustível são os preços. */
  subtitulo: string;
  /**
   * O título da lista vazia: "Nenhum posto nesta área" quando a área não tem posto nenhum, ou
   * "Nenhum posto desta área vende GNV" quando tem, mas nenhum vende o combustível (R8).
   */
  textoVazia: string;
  /** A régua de preços da área, ou `null` sem duas coletas recentes com preços diferentes. */
  regua: ReguaVM | null;
  sentido: SentidoPreco;
  definirSentido: (sentido: SentidoPreco) => void;
  /** `null` quando todos os postos da área já estão à vista. */
  mostrarMais: MostrarMaisVM | null;
};

export type EntradaCombustivelLista = {
  combustivel: Combustivel;
  /** Os postos da área visível antes do filtro por combustível (`usePostosNaArea`). */
  totalNaArea: number;
};

/**
 * Lista da área visível (FR-010 a FR-012): recebe os `postosVisiveis` de `usePostosNaArea`, já só
 * os do combustível escolhido, e o "hoje" do servidor. O sentido da ordem de preço e a página ficam
 * em estado local. A página volta para o começo quando a área (o conjunto de postos), a ordem ou o
 * combustível mudam, e o mais barato continua no topo (SC-004).
 */
export function useListaPostos(
  postos: readonly PostoNoMapa[],
  hoje: DataISO,
  { combustivel, totalNaArea }: EntradaCombustivelLista,
): ListaPostosVM {
  const hojeAtual = useHoje(hoje);
  const [sentido, definirSentido] = useState<SentidoPreco>("asc");
  const todos = useMemo(() => montarGruposLista(postos, hojeAtual, sentido), [postos, hojeAtual, sentido]);
  const regua = useMemo(() => montarRegua(postos, hojeAtual), [postos, hojeAtual]);

  const chave = useMemo(() => `${combustivel}|${sentido}|${postos.map((p) => p.cnpj).join(",")}`, [postos, sentido, combustivel]);
  const { quantidade, mostrarMais } = usePaginacao(chave, POSTOS_POR_PAGINA, POSTOS_POR_PAGINA);
  const pagina = useMemo(() => paginarGrupos(todos, quantidade), [todos, quantidade]);
  const { nome, nomeEmFrase } = infoCombustivel(combustivel);

  return {
    grupos: pagina.grupos,
    vazia: postos.length === 0,
    titulo: tituloContagem(postos.length),
    tituloCurto: tituloContagemCurto(postos.length),
    subtitulo: `Área visível do mapa · ${nome}`,
    textoVazia: totalNaArea > 0 ? `Nenhum posto desta área vende ${nomeEmFrase}` : "Nenhum posto nesta área",
    regua,
    sentido,
    definirSentido,
    mostrarMais:
      pagina.restantes > 0
        ? { texto: textoMostrarMais(pagina.restantes, POSTOS_POR_PAGINA, NOME_POSTOS), onMostrarMais: mostrarMais }
        : null,
  };
}
