import type { Limites } from "@/supabase/functions/_shared/regiao-rmr";

/** O tamanho do mapa na tela, em px. */
export type TelaMapa = { largura: number; altura: number };

/** O que fica coberto por painéis em cada borda do mapa, em px (o `padding` do MapLibre). */
export type MargensMapa = { top: number; bottom: number; left: number; right: number };

// Folga sobre a conta do enquadramento, para um arredondamento do MapLibre não esbarrar no limite.
const FOLGA = 1.02;

// Web Mercator normalizado: o mundo vai de 0 a 1 nos dois eixos, com y crescendo para o sul.
const xDe = (lng: number) => (lng + 180) / 360;
const yDe = (lat: number) => (1 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / Math.PI) / 2;
const lngDe = (x: number) => x * 360 - 180;
const latDe = (y: number) => (360 / Math.PI) * Math.atan(Math.exp(Math.PI * (1 - 2 * y))) - 90;

/** A menor caixa que contém as duas. */
export function unirLimites(a: Limites, b: Limites): Limites {
  return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
}

/**
 * Limites de movimento do mapa (`maxBounds`, D11): a região com a margem e, além disso, a tela
 * inteira quando a região está enquadrada com estas margens. O MapLibre não deixa a tela passar do
 * `maxBounds` e aproxima o zoom até caber: com uma margem fixa, numa tela larga, "Ver a região
 * inteira" cortava o norte da região (Goiana). A conta é a do `fitBounds` do MapLibre: o zoom em
 * que a região cabe no mapa livre, com o centro dela no centro do mapa livre.
 */
export function limitesDePan(regiao: Limites, margem: number, tela: TelaMapa, margens: MargensMapa): Limites {
  const [oeste, sul, leste, norte] = regiao;
  const base: Limites = [oeste - margem, sul - margem, leste + margem, norte + margem];
  const livreX = tela.largura - margens.left - margens.right;
  const livreY = tela.altura - margens.top - margens.bottom;
  const x0 = xDe(oeste);
  const x1 = xDe(leste);
  const y0 = yDe(norte);
  const y1 = yDe(sul);
  if (livreX <= 0 || livreY <= 0 || x1 <= x0 || y1 <= y0) return base;

  // Pixels por unidade do mundo no zoom em que a região cabe no mapa livre.
  const escala = Math.min(livreX / (x1 - x0), livreY / (y1 - y0));
  const xCentro = (x0 + x1) / 2;
  const yCentro = (y0 + y1) / 2;
  // Onde o centro da região fica na tela: no meio do mapa livre.
  const cx = margens.left + livreX / 2;
  const cy = margens.top + livreY / 2;
  const vista: Limites = [
    lngDe(xCentro - (cx / escala) * FOLGA),
    latDe(yCentro + ((tela.altura - cy) / escala) * FOLGA),
    lngDe(xCentro + ((tela.largura - cx) / escala) * FOLGA),
    latDe(yCentro - (cy / escala) * FOLGA),
  ];
  return unirLimites(base, vista);
}
