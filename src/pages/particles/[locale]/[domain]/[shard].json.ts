import type { APIRoute } from "astro";
import {
  getLocaleParticleDecks,
  PARTICLE_DECK_DOMAINS,
  type ParticleDeckItem,
} from "../../../../features/particles/shards.ts";
import { LOCALES } from "../../../../i18n/locales.ts";

export const prerender = true;

export async function getStaticPaths() {
  const paths: Array<{
    params: { locale: string; domain: string; shard: string };
    props: { items: ParticleDeckItem[] };
  }> = [];

  for (const { code } of LOCALES) {
    const { shardsByDomain } = await getLocaleParticleDecks(code);
    for (const domain of PARTICLE_DECK_DOMAINS) {
      const shards = shardsByDomain[domain];
      for (let i = 0; i < shards.length; i++) {
        paths.push({
          params: {
            locale: code,
            domain,
            shard: String(i),
          },
          props: {
            items: shards[i],
          },
        });
      }
    }
  }

  return paths;
}

export const GET: APIRoute = ({ props }) => {
  const items = props.items as ParticleDeckItem[];
  return new Response(JSON.stringify(items), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
    },
  });
};
