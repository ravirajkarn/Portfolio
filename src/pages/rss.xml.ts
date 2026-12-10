import rss from "@astrojs/rss";
import type { APIContext } from "astro";
import { getPublishedBlogPosts } from "../features/blog/collection.ts";
import { resolveBlogCanonicalPath } from "../features/blog/repository.ts";
import { DEFAULT_LOCALE } from "../i18n/locales.ts";
import { useTranslations } from "../i18n/ui.ts";
import { withBase } from "../i18n/base.ts";

export const prerender = true;

export async function GET(context: APIContext) {
  const posts = await getPublishedBlogPosts(false);
  const t = useTranslations(DEFAULT_LOCALE);
  const origin = context.site ?? new URL("https://ravirajkarn.github.io");
  const channelSite = new URL(withBase("/"), origin);

  return rss({
    title: `${t.pages.blog.heading} — ${t.siteTitle}`,
    description: t.pages.blog.description,
    site: channelSite,
    items: posts
      .filter((post) => !post.noindex)
      .map((post) => ({
        title: post.title,
        description: post.description,
        ...(post.pubDate ? { pubDate: post.pubDate } : {}),
        link: new URL(resolveBlogCanonicalPath(post), origin).toString(),
        categories: post.tags,
      })),
    customData: `<language>en-us</language>`,
  });
}
