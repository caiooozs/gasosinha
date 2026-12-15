/**
 * O único módulo de formatação do projeto (Princípio VIII): moeda, data, idade, percentual e
 * variação, em português do Brasil. Nenhum outro arquivo formata esses valores.
 *
 * Datas chegam como texto AAAA-MM-DD e nunca passam por `new Date('AAAA-MM-DD')`, que as leria em
 * UTC e poderia mostrar o dia anterior.
 */

/** Data no formato AAAA-MM-DD. */
export type DataISO = string;
export type UnidadeIdade = "dias" | "semanas" | "meses";

const MENOS = "−";
const DIA_MS = 86_400_000;

const moedaDuasCasas = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const moedaTresCasas = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
});
const umaCasa = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const numeroDuasCasas = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numeroTresCasas = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const dataSaoPaulo = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function partes(data: DataISO): [number, number, number] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data);
  if (!m) throw new RangeError(`data fora do formato AAAA-MM-DD: ${data}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** A unidade do preço: o litro (sem sufixo, como na 001) ou o m³ do GNV (R9 da 002). */
export type UnidadePreco = "litro" | "m3";

const SUFIXO_M3 = "/m³";
const POR_METRO_CUBICO = " por metro cúbico";

function moeda(milesimos: number): string {
  const formato = milesimos % 10 === 0 ? moedaDuasCasas : moedaTresCasas;
  return formato.format(milesimos / 1000);
}

/**
 * Preço em milésimos de real: 6590 → "R$ 6,59"; 6599 → "R$ 6,599" (3 casas só quando a fonte
 * trouxe 3). Por m³: 4890 → "R$ 4,89/m³".
 */
export function formatarPreco(milesimos: number, unidade: UnidadePreco = "litro"): string {
  return unidade === "m3" ? `${moeda(milesimos)}${SUFIXO_M3}` : moeda(milesimos);
}

/** O preço para leitores de tela: por m³, "R$ 4,89 por metro cúbico"; por litro, igual ao visível. */
export function formatarPrecoAcessivel(milesimos: number, unidade: UnidadePreco): string {
  return unidade === "m3" ? `${moeda(milesimos)}${POR_METRO_CUBICO}` : moeda(milesimos);
}

/**
 * "R$ 6,59" → `{ simbolo: "R$", valor: "6,59" }`, para o valor aparecer maior que o símbolo
 * (identidade visual: número grande, unidade pequena). Texto sem o símbolo volta inteiro no valor.
 */
export function separarMoeda(texto: string): { simbolo: string | null; valor: string } {
  const m = /^(R\$)[\s ]*(.+)$/.exec(texto);
  return m ? { simbolo: m[1], valor: m[2] } : { simbolo: null, valor: texto };
}

/** "2026-10-20" → "20/10/2026". */
export function formatarData(data: DataISO): string {
  const [ano, mes, dia] = partes(data);
  return `${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}/${ano}`;
}

/** "2026-10-20" → "20/10", para os eixos e a grade de variações. */
export function formatarDataCurta(data: DataISO): string {
  const [, mes, dia] = partes(data);
  return `${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}`;
}

/** A data de hoje (AAAA-MM-DD) no fuso America/Sao_Paulo. */
export function hojeEmSaoPaulo(agora: Date): DataISO {
  return dataSaoPaulo.format(agora);
}

/** Dias entre duas datas AAAA-MM-DD, contados em UTC. */
export function diasEntre(inicio: DataISO, fim: DataISO): number {
  const [a1, m1, d1] = partes(inicio);
  const [a2, m2, d2] = partes(fim);
  return Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / DIA_MS);
}

/** "há 7 dias" / "há 7 d", "há 5 semanas" / "há 5 sem", "há 4 meses", ou "hoje". */
export function formatarIdade(idade: { unidade: UnidadeIdade; valor: number }, curta: boolean): string {
  const { unidade, valor } = idade;
  if (unidade === "dias") {
    if (valor === 0) return "hoje";
    if (curta) return `há ${valor} d`;
    return valor === 1 ? "há 1 dia" : `há ${valor} dias`;
  }
  if (unidade === "semanas") {
    if (curta) return `há ${valor} sem`;
    return valor === 1 ? "há 1 semana" : `há ${valor} semanas`;
  }
  return valor === 1 ? "há 1 mês" : `há ${valor} meses`;
}

/** 1.5 → "+1,5%"; -3 → "−3,0%" (sinal de menos U+2212); 0 → "0,0%". */
export function formatarPercentual(percentual: number): string {
  const texto = umaCasa.format(Math.abs(percentual));
  if (texto === "0,0") return "0,0%";
  return `${percentual > 0 ? "+" : MENOS}${texto}%`;
}

/** 6.5 → "6,5%": distância sem direção (a régua de preços da área). */
export function formatarPercentualSemSinal(percentual: number): string {
  return `${umaCasa.format(Math.abs(percentual))}%`;
}

/**
 * Diferença de preço em milésimos, com sinal e sem o "R$", para espaços curtos: 200 → "+0,20";
 * -60 → "−0,06"; 0 → "0,00"; 15 → "+0,015" (3 casas só quando o valor tem 3, como no preço).
 */
export function formatarDiferencaCurta(milesimos: number): string {
  const formato = milesimos % 10 === 0 ? numeroDuasCasas : numeroTresCasas;
  const texto = formato.format(Math.abs(milesimos) / 1000);
  if (milesimos === 0) return texto;
  return `${milesimos > 0 ? "+" : MENOS}${texto}`;
}

/**
 * "+R$ 0,10 (+1,5%) desde 13/10/2026"; "−R$ 0,20 (−3,0%) desde …"; "R$ 0,00 (0,0%) desde …".
 * Por m³, a diferença com "R$" leva o sufixo ("+R$ 0,10/m³ (+2,1%) desde …"), e a versão
 * acessível diz "por metro cúbico" (R9 da 002).
 */
export function formatarVariacao(
  variacao: { diferencaMilesimos: number; percentual: number; desde: DataISO },
  { unidade = "litro", acessivel = false }: { unidade?: UnidadePreco; acessivel?: boolean } = {},
): string {
  const { diferencaMilesimos, percentual, desde } = variacao;
  const sinal = diferencaMilesimos > 0 ? "+" : diferencaMilesimos < 0 ? MENOS : "";
  const diferenca = Math.abs(diferencaMilesimos);
  const valor = acessivel ? formatarPrecoAcessivel(diferenca, unidade) : formatarPreco(diferenca, unidade);
  return `${sinal}${valor} (${formatarPercentual(percentual)}) desde ${formatarData(desde)}`;
}

/**
 * A variação no selo compacto da lista (D3), para caber numa linha: valor "−0,10 (−1,5%)" e data
 * "22/10", que o selo junta como "−0,10 (−1,5%) desde 22/10". Vêm separados porque, em telas muito
 * estreitas, o selo esconde o "desde". Sem "R$", que já está no preço da linha. A data da coleta
 * anterior leva o ano ("22/12/25") só quando ele é diferente do ano da coleta mais recente
 * (`dataAtual`). O texto completo, com a data inteira, continua em `formatarVariacao`, para
 * leitores de tela.
 */
export function formatarVariacaoCurta(
  variacao: { diferencaMilesimos: number; percentual: number; desde: DataISO },
  dataAtual: DataISO,
): { valor: string; data: string } {
  const { diferencaMilesimos, percentual, desde } = variacao;
  const [anoDesde] = partes(desde);
  const [anoAtual] = partes(dataAtual);
  const data = anoDesde === anoAtual ? formatarDataCurta(desde) : `${formatarDataCurta(desde)}/${String(anoDesde % 100).padStart(2, "0")}`;
  return { valor: `${formatarDiferencaCurta(diferencaMilesimos)} (${formatarPercentual(percentual)})`, data };
}
