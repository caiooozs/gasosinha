import { cn } from "cn";
import type { GraficoHistoricoVM } from "@/features/postos/domain/detalhe";

// Área do desenho (unidades do viewBox): a coluna da esquerda é dos rótulos de preço, e a faixa de
// baixo, das datas das pontas.
const LARGURA = 300;
const ALTURA = 100;
const ESQUERDA_MINIMA = 30;
const DIREITA = 8;
const TOPO = 6;
const PLOTAGEM = 74;
const LINHA_DATAS = 96;
// Largura aproximada de um caractere dos rótulos (10 px, tabular), para a coluna caber o mais longo:
// "6,50" cabe na largura mínima, e "4,90/m³", do GNV, alarga a coluna (R9 da 002).
const LARGURA_CARACTERE = 5.6;
const FOLGA_ROTULO = 7;

const py = (y: number) => TOPO + (1 - y) * PLOTAGEM;

// Animação de entrada (globals.css): a linha leva 0,7 s; cada ponto surge quando ela chega nele.
const DURACAO_LINHA_S = 0.6;
const PONTO = "animate-grafico-ponto origin-center [transform-box:fill-box] motion-reduce:animate-none";
const SURGIR = "animate-grafico-surgir motion-reduce:animate-none";

/**
 * Gráfico em degraus das coletas mais recentes (identidade visual, padrão do seuimposto): grade
 * quase invisível, a coleta anterior tracejada, só as datas das pontas e o ponto atual em
 * amarelo. Degrau, e não linha inclinada: entre duas coletas o preço não é interpolado
 * (Princípio I). Leitores de tela recebem os valores em `descricao`; a lista completa vem abaixo.
 * Com `animar`, a linha se desenha ao montar, ou seja, a cada aba de combustível aberta; sem ele
 * (`prefers-reduced-motion`), o gráfico já aparece pronto.
 */
export function GraficoHistorico({ grafico, animar = false }: { grafico: GraficoHistoricoVM; animar?: boolean }) {
  const maiorRotulo = Math.max(0, ...grafico.rotulosY.map((r) => r.texto.length));
  const esquerda = Math.max(ESQUERDA_MINIMA, Math.ceil(maiorRotulo * LARGURA_CARACTERE) + FOLGA_ROTULO);
  const px = (x: number) => esquerda + x * (LARGURA - esquerda - DIREITA);
  const pontos = grafico.pontos.map((p) => ({ x: px(p.x), y: py(p.y) }));
  const caminho = pontos.map((p, i) => (i === 0 ? `M${p.x} ${p.y}` : `H${p.x}V${p.y}`)).join("");
  const atual = pontos[pontos.length - 1];
  const yReferencia = py(grafico.referenciaY);
  const atraso = (x: number) => (animar ? { animationDelay: `${((x - px(0)) / (px(1) - px(0) || 1)) * DURACAO_LINHA_S}s` } : undefined);

  return (
    <svg viewBox={`0 0 ${LARGURA} ${ALTURA}`} role="img" aria-label={grafico.descricao} className="h-auto w-full">
      {grafico.rotulosY.map((rotulo) => (
        <g key={rotulo.texto} className={cn(animar && SURGIR)}>
          <path d={`M${esquerda} ${py(rotulo.y)}H${LARGURA}`} className="stroke-[var(--chart-grid)]" />
          <text x={0} y={py(rotulo.y) + 3.5} className="fill-[var(--chart-axis)] text-[10px] font-medium tabular-nums">
            {rotulo.texto}
          </text>
        </g>
      ))}
      <path
        d={`M${esquerda} ${yReferencia}H${LARGURA}`}
        className={cn("stroke-[var(--chart-ref)]", animar && SURGIR)}
        strokeDasharray="3 3"
      />
      <path
        data-parte="linha"
        d={caminho}
        fill="none"
        pathLength={1}
        className={cn("stroke-ink", animar && "animate-grafico-linha [stroke-dasharray:1] motion-reduce:animate-none")}
        strokeWidth={1.75}
        strokeLinejoin="round"
      />
      {pontos.slice(0, -1).map((p) => (
        <circle key={p.x} cx={p.x} cy={p.y} r={2.5} className={cn("fill-bg stroke-ink", animar && PONTO)} style={atraso(p.x)} strokeWidth={1.75} />
      ))}
      <circle
        cx={atual.x}
        cy={atual.y}
        r={4.5}
        className={cn("fill-yellow stroke-ink", animar && PONTO)}
        style={atraso(atual.x)}
        strokeWidth={1.75}
      />

      <text x={px(0)} y={LINHA_DATAS} textAnchor="middle" className="fill-[var(--chart-axis)] text-[10px] tabular-nums">
        {grafico.inicio}
      </text>
      <path d={`M${LARGURA / 2 - 44} ${LINHA_DATAS - 3.5}h12`} className="stroke-[var(--chart-ref)]" strokeDasharray="3 3" />
      <text x={LARGURA / 2 - 28} y={LINHA_DATAS} className="fill-[var(--chart-axis)] text-[10px]">
        coleta anterior
      </text>
      <text x={LARGURA} y={LINHA_DATAS} textAnchor="end" className="fill-ink text-[10px] font-semibold tabular-nums">
        {grafico.fim}
      </text>
    </svg>
  );
}
