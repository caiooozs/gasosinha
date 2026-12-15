/**
 * Carga única do histórico de preços: os arquivos semanais do LPC dos últimos 12 meses (T081, R7,
 * FR-017). ÁREA SENSÍVEL (Princípio IX): rodar contra produção só com aprovação humana (T082).
 *
 * Uso (Node 24, na raiz do repositório):
 *   npx tsx --env-file-if-exists=.env.local scripts/backfill-precos.ts --dry-run
 *   npx tsx --env-file-if-exists=.env.local scripts/backfill-precos.ts [--desde=AAAA-MM-DD]
 *   npx tsx --env-file-if-exists=.env.local scripts/backfill-precos.ts --completar --dry-run
 *   npx tsx --env-file-if-exists=.env.local scripts/backfill-precos.ts --completar
 *
 * - `--completar` (feature 002, T025): recarrega as edições já concluídas que não cobrem os seis
 *   combustíveis (as da 001 só têm gasolina comum). Baixa de novo a URL de cada uma, com 1 s de
 *   pausa, e completa pelo mesmo `ingerirArquivoLpc` (desfecho `completar`), sem checar a janela.
 *   As coletas já gravadas contam como `ja_existentes`; nada é apagado nem alterado (FR-004).
 *   Rodar de novo não acha edição incompleta (SC-008). Não aceita `--desde`. Contrato:
 *   specs/002-outros-combustiveis/contracts/edge-functions.md.
 * - Sem `--completar`, a carga segue a da 001 (as semanas sem desfecho na janela), agora com os
 *   seis combustíveis.
 * - Credenciais: SUPABASE_SERVICE_ROLE_KEY (a chave secreta), do .env.local. É segredo de servidor:
 *   nunca use o prefixo NEXT_PUBLIC_ nela (Princípio II). A URL vem de SUPABASE_URL ou, sem ela, de
 *   NEXT_PUBLIC_SUPABASE_URL, que é pública.
 * - Grava pelo mesmo caminho do sync-precos (`ingerirArquivoLpc`): rodar de novo não duplica nada
 *   (SC-006), e uma edição interrompida é retomada (FR-022).
 * - `--dry-run` só lê: baixa e confere cada arquivo e mostra o que seria gravado.
 * - Rode longe das 12:00 UTC (09:00 em Brasília), o horário do sync-precos-diario.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Combustivel } from "../supabase/functions/_shared/combustiveis.ts";
import { dataEmSaoPaulo, inicioDaJanela, type Periodo } from "../supabase/functions/_shared/data-serial.ts";
import { criarBancoSupabase, type BancoGasosinha } from "../supabase/functions/_shared/infra/banco.ts";
import { ingerirArquivoLpc } from "../supabase/functions/_shared/infra/ingestao-precos.ts";
import { userAgent } from "../supabase/functions/_shared/infra/sync-postos.ts";
import { JANELA_MESES, URL_PAGINA_LPC } from "../supabase/functions/_shared/infra/sync-precos.ts";
import { lacunasNaJanela } from "../supabase/functions/_shared/lacunas.ts";
import { classificarLote, decidirEdicao } from "../supabase/functions/_shared/lote-precos.ts";
import {
  extrairLinksLpc,
  parseArquivoLpc,
  selecionarLinksPendentes,
  type ResultadoLpc,
} from "../supabase/functions/_shared/lpc.ts";
import { lerPlanilha } from "../supabase/functions/_shared/xlsx.ts";

const PAUSA_MS = 1000;

/** As linhas válidas de cada combustível no arquivo, em colunas curtas, e o GLP ignorado na RMR. */
type ColunasCombustivel = { gc: number; ga: number; et: number; s10: number; s500: number; gnv: number; glp: number };

type Linha = {
  semana: string;
  situacao: string;
  linhas?: number;
  na_regiao?: number;
  gravadas?: number;
  ja_existentes?: number;
  rejeitadas?: number;
  sem_posto?: number;
  arquivo: string;
} & Partial<ColunasCombustivel>;

const SIGLAS: Record<Combustivel, keyof ColunasCombustivel> = {
  gasolina_comum: "gc",
  gasolina_aditivada: "ga",
  etanol: "et",
  diesel_s10: "s10",
  diesel_s500: "s500",
  gnv: "gnv",
};

function colunasCombustivel(porCombustivel: Record<Combustivel, number>, ignoradasNaRegiao: Record<string, number>): ColunasCombustivel {
  const colunas: ColunasCombustivel = { gc: 0, ga: 0, et: 0, s10: 0, s500: 0, gnv: 0, glp: ignoradasNaRegiao.GLP ?? 0 };
  for (const [combustivel, n] of Object.entries(porCombustivel) as [Combustivel, number][]) colunas[SIGLAS[combustivel]] = n;
  return colunas;
}

function argumentos(argv: readonly string[]): { dryRun: boolean; desde: string | null; completar: boolean } {
  const dryRun = argv.includes("--dry-run");
  const completar = argv.includes("--completar");
  const desde = argv.find((a) => a.startsWith("--desde="))?.slice("--desde=".length) ?? null;
  if (completar && desde !== null) {
    throw new Error("--completar recarrega as edições já concluídas, sem olhar a janela: não use --desde junto");
  }
  if (desde !== null && !/^\d{4}-\d{2}-\d{2}$/.test(desde)) throw new Error(`--desde precisa ser AAAA-MM-DD, recebi "${desde}"`);
  const desconhecidos = argv.filter((a) => a !== "--dry-run" && a !== "--completar" && !a.startsWith("--desde="));
  if (desconhecidos.length > 0) throw new Error(`argumento desconhecido: ${desconhecidos.join(" ")}`);
  return { dryRun, desde, completar };
}

function credenciais(): { url: string; chave: string } {
  // A URL do projeto é pública: sem SUPABASE_URL, vale a mesma do site. A chave, nunca.
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !chave) {
    throw new Error(
      "faltam SUPABASE_SERVICE_ROLE_KEY e/ou a URL do projeto (SUPABASE_URL ou NEXT_PUBLIC_SUPABASE_URL) no .env.local " +
        "(veja o .env.example). A service role é segredo de servidor: nunca use o prefixo NEXT_PUBLIC_ nela.",
    );
  }
  return { url, chave };
}

const nomeDoArquivo = (url: string) => decodeURIComponent(url.split("/").pop() ?? url);
const textoDaSemana = (p: Periodo) => `${p.inicio} a ${p.fim}`;
const esperar = (ms: number) => new Promise((resolver) => setTimeout(resolver, ms));

async function baixar(url: string): Promise<Response> {
  const resposta = await fetch(url, { headers: { "User-Agent": userAgent(process.env.NEXT_PUBLIC_SITE_URL) } });
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status} em ${url}`);
  return resposta;
}

const SITUACAO_SIMULADA = { nova: "gravaria", retomar: "retomaria", completar: "completaria" } as const;

/** O que a ingestão faria com o arquivo já lido, só com leituras (`--dry-run`). */
async function simular(
  banco: BancoGasosinha,
  arquivo: ResultadoLpc,
  url: string,
  janelaDesde: string,
): Promise<{ linha: Linha; periodo: Periodo; cobriria: boolean }> {
  const { periodo } = arquivo;
  const decisao = decidirEdicao({ existente: await banco.buscarEdicao(periodo), periodo, janelaDesde });
  const base = { semana: textoDaSemana(periodo), arquivo: nomeDoArquivo(url), linhas: arquivo.linhas };
  if (decisao === "fora_da_janela" || decisao === "ja_processada") {
    return { linha: { ...base, situacao: decisao }, periodo, cobriria: false };
  }
  const cnpjs = [...new Set(arquivo.validas.map((v) => v.cnpj))];
  const [existentes, cadastrados] = await Promise.all([banco.coletasExistentes(cnpjs, periodo), banco.cnpjsCadastrados(cnpjs)]);
  const lote = classificarLote(arquivo.validas, existentes, cadastrados);
  return {
    linha: {
      ...base,
      situacao: SITUACAO_SIMULADA[decisao],
      na_regiao: arquivo.naRegiao,
      gravadas: lote.novas.length,
      ja_existentes: lote.jaExistentes,
      rejeitadas: arquivo.rejeitadas.length + lote.conflitos.length,
      sem_posto: lote.semPosto,
      ...colunasCombustivel(arquivo.porCombustivel, arquivo.ignoradasNaRegiao),
    },
    periodo,
    cobriria: true,
  };
}

async function edicoesConcluidas(cliente: SupabaseClient): Promise<Periodo[]> {
  const { data, error } = await cliente.from("edicoes_lpc").select("periodo_inicio, periodo_fim").eq("status", "concluida");
  if (error) throw new Error(`banco: ler edicoes_lpc: ${error.message}`);
  return (data as { periodo_inicio: string; periodo_fim: string }[]).map((e) => ({ inicio: e.periodo_inicio, fim: e.periodo_fim }));
}

/** A linha da tabela para o resultado real da ingestão. */
function linhaDoResultado(r: Awaited<ReturnType<typeof ingerirArquivoLpc>>, link: string): Linha {
  const base = { semana: textoDaSemana(r.periodo), situacao: r.situacao, arquivo: nomeDoArquivo(link) };
  if (r.situacao === "concluida") {
    const { linhas: total, na_regiao, gravadas, ja_existentes, rejeitadas, sem_posto } = r.contagens;
    return {
      ...base,
      linhas: total,
      na_regiao,
      gravadas,
      ja_existentes,
      rejeitadas,
      sem_posto,
      ...colunasCombustivel(r.contagens.por_combustivel, r.contagens.ignoradas_na_regiao),
    };
  }
  return { ...base, linhas: r.situacao === "fora_da_janela" ? r.linhas : undefined };
}

function imprimirLegendaETotais(linhas: readonly Linha[]): void {
  console.log("Colunas por combustível (linhas válidas no arquivo): gc = gasolina comum, ga = aditivada, et = etanol,");
  console.log("s10 e s500 = diesel, gnv = GNV; glp = linhas de GLP da RMR ignoradas.");
  const total = (chave: keyof ColunasCombustivel) => linhas.reduce((soma, l) => soma + (l[chave] ?? 0), 0);
  const semanas = linhas.filter((l) => l.gc !== undefined).length;
  if (semanas === 0) return;
  const resumo = (Object.values(SIGLAS) as (keyof ColunasCombustivel)[])
    .map((sigla) => `${sigla} ${total(sigla)} (média ${(total(sigla) / semanas).toFixed(1)}/semana)`)
    .join(" · ");
  console.log(`Total em ${semanas} semana(s): ${resumo} · glp ${total("glp")}`);
}

/**
 * `--completar`: as edições concluídas que não cobrem os seis combustíveis, de novo pelo
 * `ingerirArquivoLpc` (ou só simuladas, com `--dry-run`).
 */
async function completarHistorico(banco: BancoGasosinha, dryRun: boolean, janelaDesde: string): Promise<number> {
  const incompletas = await banco.edicoesIncompletas();
  console.log(`${incompletas.length} edição(ões) concluída(s) sem os seis combustíveis.`);

  const linhas: Linha[] = [];
  const erros: string[] = [];
  for (const [i, edicao] of incompletas.entries()) {
    if (i > 0) await esperar(PAUSA_MS);
    process.stdout.write(`[${i + 1}/${incompletas.length}] ${textoDaSemana(edicao.periodo)} · ${nomeDoArquivo(edicao.url)} … `);
    try {
      const bytes = new Uint8Array(await (await baixar(edicao.url)).arrayBuffer());
      const arquivo = parseArquivoLpc(lerPlanilha(bytes));
      // A URL precisa servir o mesmo período da edição; senão, nada é gravado (Princípio I).
      if (arquivo.periodo.inicio !== edicao.periodo.inicio || arquivo.periodo.fim !== edicao.periodo.fim) {
        throw new Error(`a URL agora traz o período ${textoDaSemana(arquivo.periodo)}, não o da edição`);
      }
      const linha = dryRun
        ? (await simular(banco, arquivo, edicao.url, janelaDesde)).linha
        : linhaDoResultado(await ingerirArquivoLpc(banco, bytes, edicao.url, janelaDesde), edicao.url);
      linhas.push(linha);
      console.log(linha.situacao);
    } catch (erro) {
      // Um arquivo com problema não derruba a carga: a edição continua incompleta e volta depois.
      const mensagem = erro instanceof Error ? erro.message : String(erro);
      erros.push(`${textoDaSemana(edicao.periodo)} · ${nomeDoArquivo(edicao.url)}: ${mensagem}`);
      console.log(`ERRO: ${mensagem}`);
    }
  }

  linhas.sort((a, b) => a.semana.localeCompare(b.semana));
  console.log("\nSemanas completadas" + (dryRun ? " (simulação)" : "") + ":");
  if (linhas.length > 0) console.table(linhas);
  else console.log("(nenhuma edição incompleta)");
  imprimirLegendaETotais(linhas);

  if (erros.length > 0) {
    console.log(`\n${erros.length} edição(ões) com erro, que continuam incompletas (plano B: série semestral, R4):`);
    for (const e of erros) console.log(`  ${e}`);
    return 1;
  }
  return 0;
}

async function principal(): Promise<number> {
  const { dryRun, desde, completar } = argumentos(process.argv.slice(2));
  const { url, chave } = credenciais();
  const hoje = dataEmSaoPaulo(new Date());
  const janelaDesde = desde ?? inicioDaJanela(hoje, JANELA_MESES);

  const horaUtc = new Date().getUTCHours();
  if (horaUtc >= 11 && horaUtc <= 12) {
    console.warn("Aviso: perto das 12:00 UTC roda o sync-precos-diario; os logs dos dois vão se misturar.");
  }
  console.log(
    `${dryRun ? "SIMULAÇÃO (--dry-run, nada é gravado)" : "CARGA"}${completar ? " · --completar" : ""} · janela desde ${janelaDesde} · hoje ${hoje}`,
  );

  const cliente = createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });
  const banco = criarBancoSupabase(cliente);
  if (completar) return completarHistorico(banco, dryRun, janelaDesde);

  const links = extrairLinksLpc(await (await baixar(URL_PAGINA_LPC)).text());
  if (links.length === 0) throw new Error("a página do LPC não tem links de revendas");
  const pendentes = selecionarLinksPendentes(links, await banco.urlsVistas(), Number(janelaDesde.slice(0, 4)), Infinity);
  console.log(`${links.length} links na página; ${pendentes.length} ainda sem desfecho a partir de ${janelaDesde.slice(0, 4)}.`);

  const linhas: Linha[] = [];
  const cobertosNestaExecucao: Periodo[] = [];
  const erros: string[] = [];
  for (const [i, link] of pendentes.entries()) {
    if (i > 0) await esperar(PAUSA_MS);
    process.stdout.write(`[${i + 1}/${pendentes.length}] ${nomeDoArquivo(link)} … `);
    try {
      const bytes = new Uint8Array(await (await baixar(link)).arrayBuffer());
      if (dryRun) {
        const { linha, periodo, cobriria } = await simular(banco, parseArquivoLpc(lerPlanilha(bytes)), link, janelaDesde);
        linhas.push(linha);
        if (cobriria) cobertosNestaExecucao.push(periodo);
        console.log(linha.situacao);
        continue;
      }
      const r = await ingerirArquivoLpc(banco, bytes, link, janelaDesde);
      linhas.push(linhaDoResultado(r, link));
      console.log(r.situacao);
    } catch (erro) {
      // Um arquivo com problema não derruba a carga: fica sem desfecho e volta na próxima execução.
      const mensagem = erro instanceof Error ? erro.message : String(erro);
      erros.push(`${nomeDoArquivo(link)}: ${mensagem}`);
      console.log(`ERRO: ${mensagem}`);
    }
  }

  if (!dryRun) await banco.atualizarUltimaEdicaoFim();

  linhas.sort((a, b) => a.semana.localeCompare(b.semana));
  const dentro = linhas.filter((l) => l.situacao !== "fora_da_janela");
  const fora = linhas.filter((l) => l.situacao === "fora_da_janela");

  console.log("\nSemanas dentro da janela:");
  if (dentro.length > 0) console.table(dentro);
  else console.log("(nenhum arquivo novo)");
  imprimirLegendaETotais(dentro);

  console.log(`\nFora da janela (registradas sem preços, para não serem baixadas de novo): ${fora.length}`);
  for (const l of fora) console.log(`  ${l.semana} · ${l.arquivo}`);

  const cobertos = [...(await edicoesConcluidas(cliente)), ...cobertosNestaExecucao];
  const lacunas = lacunasNaJanela(cobertos, janelaDesde, hoje);
  console.log(`\nSemanas faltando na janela${dryRun ? " (depois desta carga)" : ""}: ${lacunas.length === 0 ? "nenhuma" : ""}`);
  for (const l of lacunas) console.log(`  ${textoDaSemana(l)}`);
  if (lacunas.length > 0) console.log("  (a última pode ser só a semana corrente, ainda não publicada.)");

  if (erros.length > 0) {
    console.log(`\n${erros.length} arquivo(s) com erro, que voltam na próxima execução:`);
    for (const e of erros) console.log(`  ${e}`);
    return 1;
  }
  return 0;
}

// `process.exitCode`, não `process.exit()`: no Windows, sair à força enquanto as conexões do
// cliente HTTP ainda fecham aborta o Node (assert do libuv em async.c) e troca o código por 127.
principal().then(
  (codigo) => {
    process.exitCode = codigo;
  },
  (erro: unknown) => {
    console.error(`\nFalhou: ${erro instanceof Error ? erro.message : String(erro)}`);
    process.exitCode = 1;
  },
);
