import { getCollection, type CollectionEntry } from "astro:content";
import type { RawBlogDeckPost } from "../particles/shards.ts";
import { CUSTOM_BLOG_POSTS } from "./custom-posts.ts";
import { mergeAndSortBlogPosts } from "./repository.ts";
import type { MarkdownBlogPostInput, UnifiedBlogPost } from "./types.ts";

let collectionPromise: Promise<CollectionEntry<"blog">[]> | null = null;

/** Cached per-build loader for `.md` / `.mdx` entries in `src/content/blog/` (live in dev). */
export function getCachedBlogCollection(): Promise<CollectionEntry<"blog">[]> {
  if (import.meta.env?.DEV) {
    return getCollection("blog");
  }
  if (collectionPromise) return collectionPromise;
  collectionPromise = getCollection("blog").catch((err) => {
    collectionPromise = null;
    throw err;
  });
  return collectionPromise;
}

/** Return unified, published (or all) `.md`, `.mdx`, and bespoke `.astro` blog posts. */
export async function getPublishedBlogPosts(includeDrafts = false): Promise<UnifiedBlogPost[]> {
  const entries = await getCachedBlogCollection();
  const markdownInputs: MarkdownBlogPostInput[] = entries.map((entry) => ({
    id: entry.id,
    body: entry.body,
    data: entry.data,
  }));
  return mergeAndSortBlogPosts(markdownInputs, CUSTOM_BLOG_POSTS, includeDrafts);
}

/** Look up the raw Astro Content Collection entry by its `collectionId` for `render(entry)`. */
export async function getBlogCollectionEntry(
  collectionId: string,
): Promise<CollectionEntry<"blog"> | undefined> {
  const entries = await getCachedBlogCollection();
  return entries.find((entry) => entry.id === collectionId);
}

/** Adapter feeding all published blog posts cleanly into Sharded Lazy Decks (`shards.ts`). */
export async function getPublishedBlogDeckInputs(): Promise<RawBlogDeckPost[]> {
  const posts = await getPublishedBlogPosts(false);
  return posts.map((post) => ({
    slug: post.slug,
    title: post.title,
    summary: post.description,
    lang: post.lang,
    date: post.pubDate?.toISOString().slice(0, 10),
    tags: post.tags,
    draft: post.draft,
  }));
}
