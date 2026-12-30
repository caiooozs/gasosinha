import type { MetadataRoute } from "next";
import { listarCnpjsParaPrerender } from "@/features/postos/viewmodels/detalhe-posto.server";
import { montarSitemap, urlDoSite } from "@/lib/site/site";

/** A lista de postos já fica em cache por algumas horas, então o sitemap é pré-renderizado. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return montarSitemap(urlDoSite(process.env), await listarCnpjsParaPrerender());
}
