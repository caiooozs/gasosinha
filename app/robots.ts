import type { MetadataRoute } from "next";
import { montarRobots, urlDoSite } from "@/lib/site/site";

export default function robots(): MetadataRoute.Robots {
  return montarRobots(urlDoSite(process.env));
}
