import { describe, expect, it } from "vitest";
import { montarRobots, montarSitemap, urlDoSite } from "./site";

describe("urlDoSite", () => {
  it("usa a NEXT_PUBLIC_SITE_URL, sem a barra do fim", () => {
    expect(urlDoSite({ NEXT_PUBLIC_SITE_URL: "https://exemplo.com/", VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app" })).toBe(
      "https://exemplo.com",
    );
  });

  it("sem ela, ou com ela vazia, usa o domínio de produção da Vercel, que vem sem https://", () => {
    expect(urlDoSite({ VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app" })).toBe("https://x.vercel.app");
    expect(urlDoSite({ NEXT_PUBLIC_SITE_URL: "", VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app" })).toBe("https://x.vercel.app");
  });

  it("sem nenhuma das duas, usa o endereço local", () => {
    expect(urlDoSite({})).toBe("http://localhost:3000");
  });

  it("recusa um endereço inválido", () => {
    expect(() => urlDoSite({ NEXT_PUBLIC_SITE_URL: "exemplo" })).toThrow();
  });
});

describe("montarSitemap", () => {
  it("lista a home e a página de cada posto, com endereço absoluto", () => {
    expect(montarSitemap("https://exemplo.com", ["00191498001350", "08894271000140"])).toEqual([
      { url: "https://exemplo.com/" },
      { url: "https://exemplo.com/postos/00191498001350" },
      { url: "https://exemplo.com/postos/08894271000140" },
    ]);
  });

  it("sem postos, lista só a home", () => {
    expect(montarSitemap("https://exemplo.com", [])).toEqual([{ url: "https://exemplo.com/" }]);
  });
});

describe("montarRobots", () => {
  it("libera o site inteiro e aponta para o sitemap", () => {
    expect(montarRobots("https://exemplo.com")).toEqual({
      rules: { userAgent: "*", allow: "/" },
      sitemap: "https://exemplo.com/sitemap.xml",
    });
  });
});
