import {
  formatarData,
  formatarDataCurta,
  formatarDiferencaCurta,
  formatarIdade,
  formatarPercentual,
  formatarPercentualSemSinal,
  formatarPreco,
  formatarPrecoAcessivel,
  formatarVariacao,
  separarMoeda,
  type DataISO,
} from "@/lib/formato";
import { MUNICIPIOS_RMR } from "@/features/busca/data/municipios-rmr";
import { COMBUSTIVEIS, infoCombustivel, type Combustivel, type InfoCombustivel } from "@/features/combustiveis/domain/combustiveis";
import { classificarReacao, textoReacao, type Reacao } from "@/features/gasosinha/domain/reacao";
import { compararEtanolGasolina } from "./etanol-gasolina";
import { montarGrafico, variacoesEntreColetas } from "./historico";
import { calcularIdade } from "./idade";
import { bandeiraParaExibir, siglaDaFonte } from "./rotulos";
import type { Coleta } from "./tipos";
import { calcularVariacao, direcaoDaVariacao, type DirecaoVariacao } from "./variacao";

/** O posto como vem do RPC `detalhe_posto`, já validado (specs/002-outros-combustiveis/contracts/supabase-rpc.md). */
export type DetalhePostoDados = {
  cnpj: string;
  nome: string;
  bandeira: string | null;
  endereco: string;
  bairro: string | null;
  /** Nome normalizado ("RECIFE"). */
  municipio: string;
  lat: number | null;
  lng: number | null;
  ativo: boolean;
  /** Os combustíveis que o cadastro diz que o posto vende, na ordem fixa (R2). */
  combustiveisCadastro: Combustivel[];
  /** O histórico de cada combustível com coleta, da coleta mais recente para a mais antiga (R6). */
  historicos: Partial<Record<Combustivel, Coleta[]>>;
};

export type ItemHistoricoVM = { data: string; preco: string };

/** O gráfico em degraus do histórico, com posições de 0 a 1 e os rótulos prontos. */
export type GraficoHistoricoVM = {
  /** Da coleta mais antiga para a mais recente; `y` maior é preço maior. */
  pontos: { x: number; y: number }[];
  /** Marcas do eixo de preço: "6,50". */
  rotulosY: { texto: string; y: number }[];
  /** Altura da coleta anterior, desenhada como linha tracejada. */
  referenciaY: number;
  /** "15/09" e "20/10": as datas das pontas. */
  inicio: string;
  fim: string;
  /** O gráfico em uma frase, para leitores de tela. */
  descricao: string;
};

/** A variação de uma coleta para a anterior: "+0,08" em 22/09. */
export type VariacaoColetaVM = { data: string; texto: string; direcao: DirecaoVariacao };

// Quantas coletas o gráfico mostra e quantas variações a grade mostra (a lista traz todas).
const PONTOS_NO_GRAFICO = 8;
const VARIACOES_NA_GRADE = 5;

/** Uma linha da tabela de combustíveis do detalhe, com os textos prontos e a unidade do GNV (R9). */
export type CombustivelDetalheVM = {
  combustivel: Combustivel;
  /** O nome de exibição (FR-022). */
  nome: string;
  /** O posto vende o combustível, mas ele nunca foi coletado (FR-008). */
  semPreco: boolean;
  /** "R$ 6,59"; no GNV, "R$ 4,99/m³". */
  preco?: string;
  /** Para leitores de tela: no GNV, "R$ 4,99 por metro cúbico"; nos outros, igual a `preco`. */
  precoAcessivel?: string;
  /** "20/10/2026". */
  data?: string;
  /** "há 7 dias". */
  idade?: string;
  idadeAntiga: boolean;
  fonte?: string;
  /** "ANP". */
  fonteCurta?: string;
  /** "+R$ 0,10 (+2,2%) desde 13/10/2026", calculada só com as coletas deste combustível. */
  variacao: { texto: string; acessivel: string } | null;
};

/** O histórico de um combustível com coleta, na forma do histórico da 001. */
export type HistoricoCombustivelVM = {
  combustivel: Combustivel;
  nome: string;
  historico: ItemHistoricoVM[];
  /** Com duas coletas ou mais. */
  grafico: GraficoHistoricoVM | null;
  variacoesColetas: VariacaoColetaVM[];
};

/**
 * A comparação etanol × gasolina comum (US3, FR-019 a FR-021), com os textos prontos. `semPar`
 * quando o posto vende os dois, mas não há coleta dos dois na mesma data.
 */
export type ComparacaoEtanolVM =
  | {
      /** "O etanol custa 68,1% do preço da gasolina comum. Pela regra dos 70%, o etanol compensa. Coletas de 20/10/2026." */
      texto: string;
      /** A regra é uma referência geral. */
      aviso: string;
      /** "há 5 semanas": a idade das coletas comparadas, mostrada em destaque quando antiga. */
      idade: string;
      idadeAntiga: boolean;
    }
  | { semPar: string };

/**
 * O detalhe com os textos prontos para a view (FR-013 a FR-017 da 001; FR-007 a FR-012 da 002).
 * Os campos do destaque, da variação e do Gasosinha se referem ao combustível em foco.
 */
export type DetalheVM = {
  cnpj: string;
  nome: string;
  bandeira: string;
  /** "AVENIDA ..., 1142 · PRADO · Recife". */
  endereco: string;
  avisoInativo: string | null;
  /** O combustível do destaque (FR-012, R6); `null` quando o posto não vende nenhum dos seis. */
  emFoco: { combustivel: Combustivel; nome: string } | null;
  /** A tabela: uma linha por combustível que o posto vende, na ordem fixa (FR-007 a FR-009). */
  combustiveis: CombustivelDetalheVM[];
  /** Um histórico por combustível com coleta, na ordem fixa (FR-011). */
  historicos: HistoricoCombustivelVM[];
  /** Etanol × gasolina comum; `null` quando o posto não vende os dois (FR-020). */
  comparacaoEtanol: ComparacaoEtanolVM | null;
  /** O texto do caso de borda do posto que não vende nenhum dos seis. */
  semCombustivel: string | null;
  semPreco: boolean;
  /** "A ANP ainda não coletou o preço de etanol neste posto.", quando o foco não tem coleta. */
  textoSemPreco: string | null;
  precoAtual: string | null;
  /** O preço do destaque para leitores de tela ("por metro cúbico" no GNV, R9). */
  precoAtualAcessivel: string | null;
  dataAtual: string | null;
  /** "coletado há 5 semanas". */
  idadeTexto: string | null;
  idadeAntiga: boolean;
  fonte: string | null;
  /** "+1,5%": o percentual em destaque ao lado do preço (o texto completo fica em `textoReacao`). */
  variacaoPercentual: string | null;
  direcaoVariacao: DirecaoVariacao | null;
  /** A reação do Gasosinha (FR-018). */
  reacao: Reacao;
  /**
   * O que o Gasosinha diz (FR-019): a variação em R$ e em % com a data da coleta anterior, que
   * começa pelo nome do combustível em foco, "Ainda não há coleta anterior para comparar" com uma
   * coleta só ou "Sem preço coletado".
   */
  textoReacao: string;
};

const AVISO_INATIVO = "Este posto não consta mais como autorizado pela ANP.";
const SEM_COMBUSTIVEL = "O cadastro da ANP não lista nenhum dos seis combustíveis para este posto.";
const NOMES_MUNICIPIOS = new Map(MUNICIPIOS_RMR.map((m) => [m.nomeNormalizado, m.nome]));

function enderecoCompleto(dados: DetalhePostoDados): string {
  const municipio = NOMES_MUNICIPIOS.get(dados.municipio) ?? dados.municipio;
  return [dados.endereco, dados.bairro?.trim() || null, municipio].filter(Boolean).join(" · ");
}

const coletasDe = (dados: DetalhePostoDados, combustivel: Combustivel): Coleta[] => dados.historicos[combustivel] ?? [];

/** O posto vende o combustível se o cadastro o lista ou se há coleta dele (R3). */
function vendeNoDetalhe(dados: DetalhePostoDados, combustivel: Combustivel): boolean {
  return dados.combustiveisCadastro.includes(combustivel) || coletasDe(dados, combustivel).length > 0;
}

function montarGraficoVM(coletas: Coleta[], info: InfoCombustivel): GraficoHistoricoVM | null {
  const grafico = montarGrafico(coletas, PONTOS_NO_GRAFICO);
  if (!grafico) return null;
  const { pontos } = grafico;
  const valores = pontos.map((p) => `${formatarDataCurta(p.data)}, ${formatarPrecoAcessivel(p.precoMilesimos, info.unidade)}`).join("; ");
  return {
    pontos: pontos.map(({ x, y }) => ({ x, y })),
    rotulosY: grafico.marcas.map((m) => ({ texto: separarMoeda(formatarPreco(m.precoMilesimos, info.unidade)).valor, y: m.y })),
    referenciaY: grafico.referencia.y,
    inicio: formatarDataCurta(pontos[0].data),
    fim: formatarDataCurta(pontos[pontos.length - 1].data),
    descricao: `${info.nome}, preço por coleta: ${valores}. A linha tracejada marca a coleta anterior.`,
  };
}

function montarVariacoesColetas(coletas: Coleta[]): VariacaoColetaVM[] {
  return variacoesEntreColetas(coletas, VARIACOES_NA_GRADE).map((v) => ({
    data: formatarDataCurta(v.data),
    texto: formatarDiferencaCurta(v.diferencaMilesimos),
    direcao: v.diferencaMilesimos > 0 ? "subiu" : v.diferencaMilesimos < 0 ? "caiu" : "igual",
  }));
}

/** Uma linha da tabela. Só lê as coletas do próprio combustível (FR-006). */
function montarLinha(info: InfoCombustivel, coletas: Coleta[], hoje: DataISO): CombustivelDetalheVM {
  const [atual, anterior] = coletas;
  if (!atual) return { combustivel: info.id, nome: info.nome, semPreco: true, idadeAntiga: false, variacao: null };
  const idade = calcularIdade(atual.data, hoje);
  const variacao = calcularVariacao(atual, anterior);
  return {
    combustivel: info.id,
    nome: info.nome,
    semPreco: false,
    preco: formatarPreco(atual.precoMilesimos, info.unidade),
    precoAcessivel: formatarPrecoAcessivel(atual.precoMilesimos, info.unidade),
    data: formatarData(atual.data),
    idade: formatarIdade(idade, false),
    idadeAntiga: idade.antiga,
    fonte: atual.fonte,
    fonteCurta: siglaDaFonte(atual.fonte),
    variacao: variacao
      ? {
          texto: formatarVariacao(variacao, { unidade: info.unidade }),
          acessivel: formatarVariacao(variacao, { unidade: info.unidade, acessivel: true }),
        }
      : null,
  };
}

function montarHistorico(info: InfoCombustivel, coletas: Coleta[]): HistoricoCombustivelVM {
  return {
    combustivel: info.id,
    nome: info.nome,
    historico: coletas.map((c) => ({ data: formatarData(c.data), preco: formatarPreco(c.precoMilesimos, info.unidade) })),
    grafico: montarGraficoVM(coletas, info),
    variacoesColetas: montarVariacoesColetas(coletas),
  };
}

const AVISO_REGRA_70 = "A regra dos 70% é uma referência geral: o rendimento varia com o carro.";
const SEM_PAR_ETANOL = "Não há coleta de etanol e de gasolina comum na mesma data para comparar.";

/**
 * A comparação etanol × gasolina comum (US3): só com coletas dos dois na mesma data (R10). Não
 * depende do combustível em foco. Se o posto não vende os dois, nada aparece.
 */
function montarComparacaoEtanol(dados: DetalhePostoDados, hoje: DataISO): ComparacaoEtanolVM | null {
  if (!vendeNoDetalhe(dados, "etanol") || !vendeNoDetalhe(dados, "gasolina_comum")) return null;
  const comparacao = compararEtanolGasolina(coletasDe(dados, "etanol"), coletasDe(dados, "gasolina_comum"));
  if (!comparacao) return { semPar: SEM_PAR_ETANOL };
  const conclusao = comparacao.compensa === "etanol" ? "o etanol compensa" : "a gasolina compensa";
  const idade = calcularIdade(comparacao.data, hoje);
  return {
    texto: `O etanol custa ${formatarPercentualSemSinal(comparacao.percentual)} do preço da gasolina comum. Pela regra dos 70%, ${conclusao}. Coletas de ${formatarData(comparacao.data)}.`,
    aviso: AVISO_REGRA_70,
    idade: formatarIdade(idade, false),
    idadeAntiga: idade.antiga,
  };
}

/** Os campos do destaque e do Gasosinha, para o combustível em foco (ou nenhum). */
function montarDestaque(
  info: InfoCombustivel | null,
  coletas: Coleta[],
  hoje: DataISO,
): Pick<
  DetalheVM,
  | "semPreco"
  | "textoSemPreco"
  | "precoAtual"
  | "precoAtualAcessivel"
  | "dataAtual"
  | "idadeTexto"
  | "idadeAntiga"
  | "fonte"
  | "variacaoPercentual"
  | "direcaoVariacao"
  | "reacao"
  | "textoReacao"
> {
  const [atual, anterior] = coletas;
  const reacao = classificarReacao(atual, anterior);

  if (!info || !atual) {
    return {
      semPreco: true,
      textoSemPreco: info ? `A ANP ainda não coletou o preço de ${info.nomeEmFrase} neste posto.` : null,
      precoAtual: null,
      precoAtualAcessivel: null,
      dataAtual: null,
      idadeTexto: null,
      idadeAntiga: false,
      fonte: null,
      variacaoPercentual: null,
      direcaoVariacao: null,
      reacao,
      textoReacao: info ? textoReacao(reacao, null, false, info) : "Sem preço coletado",
    };
  }

  const idade = calcularIdade(atual.data, hoje);
  const variacao = calcularVariacao(atual, anterior);
  return {
    semPreco: false,
    textoSemPreco: null,
    precoAtual: formatarPreco(atual.precoMilesimos, info.unidade),
    precoAtualAcessivel: formatarPrecoAcessivel(atual.precoMilesimos, info.unidade),
    dataAtual: formatarData(atual.data),
    idadeTexto: `coletado ${formatarIdade(idade, false)}`,
    idadeAntiga: idade.antiga,
    fonte: atual.fonte,
    variacaoPercentual: variacao ? formatarPercentual(variacao.percentual) : null,
    direcaoVariacao: variacao ? direcaoDaVariacao(variacao) : null,
    reacao,
    textoReacao: textoReacao(reacao, variacao, true, info),
  };
}

/**
 * Monta o detalhe do posto. O "hoje" (fuso de São Paulo) é parâmetro, e `escolhido` é o combustível
 * escolhido no mapa. Se o posto não o vende, o foco vai para o primeiro que ele vende, na ordem fixa
 * (R6). Nenhum preço é copiado de outro combustível (FR-006).
 */
export function montarDetalheVM(dados: DetalhePostoDados, hoje: DataISO, escolhido: Combustivel): DetalheVM {
  const vendidos = COMBUSTIVEIS.filter((c) => vendeNoDetalhe(dados, c.id));
  const foco = vendeNoDetalhe(dados, escolhido) ? infoCombustivel(escolhido) : (vendidos[0] ?? null);

  return {
    cnpj: dados.cnpj,
    nome: dados.nome,
    bandeira: bandeiraParaExibir(dados.bandeira),
    endereco: enderecoCompleto(dados),
    avisoInativo: dados.ativo ? null : AVISO_INATIVO,
    emFoco: foco ? { combustivel: foco.id, nome: foco.nome } : null,
    combustiveis: vendidos.map((c) => montarLinha(c, coletasDe(dados, c.id), hoje)),
    historicos: vendidos.filter((c) => coletasDe(dados, c.id).length > 0).map((c) => montarHistorico(c, coletasDe(dados, c.id))),
    comparacaoEtanol: montarComparacaoEtanol(dados, hoje),
    semCombustivel: vendidos.length === 0 ? SEM_COMBUSTIVEL : null,
    ...montarDestaque(foco, foco ? coletasDe(dados, foco.id) : [], hoje),
  };
}

/**
 * Título e descrição da página do posto para os buscadores (R6): cada combustível com coleta, com
 * preço e data, e a fonte no fim (Princípio I). "Gasolina comum R$ 6,59 (20/10/2026) · Etanol R$
 * 4,59 (20/10/2026) · ANP"; sem nenhuma coleta, "Sem preço coletado".
 */
export function montarMetadadosPosto(dados: DetalhePostoDados): { titulo: string; descricao: string } {
  const titulo = `${dados.nome} — Gasosinha`;
  const comColeta = COMBUSTIVEIS.flatMap((info) => {
    const atual = coletasDe(dados, info.id)[0];
    return atual ? [{ info, atual }] : [];
  });
  if (comColeta.length === 0) return { titulo, descricao: "Sem preço coletado" };
  const precos = comColeta.map(({ info, atual }) => `${info.nome} ${formatarPreco(atual.precoMilesimos, info.unidade)} (${formatarData(atual.data)})`);
  const fontes = [...new Set(comColeta.map(({ atual }) => siglaDaFonte(atual.fonte)))];
  return { titulo, descricao: [...precos, fontes.join(", ")].join(" · ") };
}
