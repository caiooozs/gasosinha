import type { MetadataRoute } from "next";

/**
 * O endereço público do site, sem barra no fim. Sem a `NEXT_PUBLIC_SITE_URL`, vale o domínio de
 * produção que a Vercel informa (sem `https://`), para o sitemap publicado nunca apontar para o
 * localhost.
 */
export function urlDoSite(ambiente: Readonly<Record<string, string | undefined>>): string {
  const daVercel = ambiente.VERCEL_PROJECT_PRODUCTION_URL && `https://${ambiente.VERCEL_PROJECT_PRODUCTION_URL}`;
  return new URL(ambiente.NEXT_PUBLIC_SITE_URL || daVercel || "http://localhost:3000").origin;
}

/** A home e a página de cada posto ativo. */
export function montarSitemap(base: string, cnpjs: readonly string[]): MetadataRoute.Sitemap {
  return [{ url: `${base}/` }, ...cnpjs.map((cnpj) => ({ url: `${base}/postos/${cnpj}` }))];
}

export function montarRobots(base: string): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${base}/sitemap.xml` };
}
