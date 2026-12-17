import { describe, expect, it } from "vitest";
import { RMR_LIMITES } from "@/supabase/functions/_shared/regiao-rmr";
import { limitesDePan, unirLimites } from "./limites-pan";

const SEM_MARGENS = { top: 0, bottom: 0, left: 0, right: 0 };

describe("limitesDePan (D11: a região inteira cabe em qualquer tela)", () => {
  it("numa tela larga, abre espaço dos lados para a região enquadrada caber", () => {
    // A região de 2° × 2° enquadrada pela altura numa tela 2:1 ocupa só a metade do meio: a tela
    // mostra 4° de longitude, e o limite tem de comportar isso (com 2% de folga).
    const [oeste, sul, leste, norte] = limitesDePan([-1, -1, 1, 1], 0, { largura: 800, altura: 400 }, SEM_MARGENS);
    expect(oeste).toBeCloseTo(-2.04, 2);
    expect(leste).toBeCloseTo(2.04, 2);
    expect(sul).toBeCloseTo(-1.02, 2);
    expect(norte).toBeCloseTo(1.02, 2);
  });

  it("a lista à esquerda empurra a região para a direita e pede mais espaço a oeste", () => {
    const [oeste, , leste] = limitesDePan(
      [-1, -1, 1, 1],
      0,
      { largura: 800, altura: 400 },
      { top: 0, bottom: 0, left: 400, right: 0 },
    );
    // O mapa livre (400 × 400) fica à direita: o centro da região está a 600 px da borda esquerda.
    expect(oeste).toBeCloseTo(-3.06, 2);
    expect(leste).toBeCloseTo(1.02, 2);
  });

  it("nunca fica menor que a região com a margem", () => {
    // Numa tela em pé, a região enquadrada já cabe na margem de 5°: vale a margem.
    expect(limitesDePan([-1, -1, 1, 1], 5, { largura: 400, altura: 800 }, SEM_MARGENS)).toEqual([-6, -6, 6, 6]);
  });

  it("sem mapa livre (contêiner sem tamanho ou margens maiores que a tela), vale a região com a margem", () => {
    expect(limitesDePan([-1, -1, 1, 1], 0.3, { largura: 0, altura: 0 }, SEM_MARGENS)).toEqual([-1.3, -1.3, 1.3, 1.3]);
    expect(
      limitesDePan([-1, -1, 1, 1], 0.3, { largura: 300, altura: 300 }, { top: 0, bottom: 0, left: 200, right: 200 }),
    ).toEqual([-1.3, -1.3, 1.3, 1.3]);
  });

  it("RMR no computador (1280 × 800, lista aberta): o limite comporta a região inteira, com Goiana", () => {
    const [oeste, sul, leste, norte] = RMR_LIMITES;
    const limites = limitesDePan(RMR_LIMITES, 0.3, { largura: 1280, altura: 800 }, { top: 32, bottom: 96, left: 382, right: 32 });
    // A margem fixa de 0,3° deixava só 1,18° de longitude: a tela de 1,6:1 não cabia e o mapa
    // aproximava, cortando o norte da região.
    expect(limites[0]).toBeLessThan(oeste - 1.2);
    expect(limites[2]).toBeGreaterThan(leste + 0.5);
    expect(limites[1]).toBeLessThanOrEqual(sul - 0.3);
    expect(limites[3]).toBeGreaterThanOrEqual(norte + 0.3);
  });

  it("RMR no celular em pé (360 × 700, barra embaixo): a região inteira cabe acima da barra", () => {
    const [, sul] = RMR_LIMITES;
    const limites = limitesDePan(RMR_LIMITES, 0.3, { largura: 360, altura: 700 }, { top: 24, bottom: 164, left: 16, right: 16 });
    // A barra de baixo empurra a região para cima: o limite sul cresce além da margem de 0,3°.
    expect(limites[1]).toBeLessThan(sul - 0.3);
  });
});

describe("unirLimites", () => {
  it("devolve a caixa que contém as duas", () => {
    expect(unirLimites([-2, -1, 0, 1], [-1, -3, 2, 0])).toEqual([-2, -3, 2, 1]);
  });
});
