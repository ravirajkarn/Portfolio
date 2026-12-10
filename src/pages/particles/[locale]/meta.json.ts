import type { APIRoute } from "astro";
import {
  getLocaleParticleDecks,
  type ParticleDeckMeta,
} from "../../../features/particles/shards.ts";
import { LOCALES } from "../../../i18n/locales.ts";

export const prerender = true;

export async function getStaticPaths() {
  return Promise.all(
    LOCALES.map(async ({ code }) => {
      const { meta } = await getLocaleParticleDecks(code);
      return {
        params: { locale: code },
        props: { meta },
      };
    }),
  );
}

export const GET: APIRoute = ({ props }) => {
  const meta = props.meta as ParticleDeckMeta;
  return new Response(JSON.stringify(meta), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
    },
  });
};
