import type { CustomBlogPostMeta } from "./types.ts";

/**
 * Registry for bespoke interactive web pages dropped at `src/pages/blog/<slug>.astro`.
 * Astro's static-over-dynamic route priority ensures matching files own `/Portfolio/blog/<slug>`.
 */
export const CUSTOM_BLOG_POSTS: readonly CustomBlogPostMeta[] = [];
