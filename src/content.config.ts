import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const blog = defineCollection({
  loader: glob({
    base: "./src/content/blog",
    pattern: ["**/*.{md,mdx}", "!README.md", "!**/_drafts/**"],
  }),
  schema: z.object({
    title: z.string().trim().min(1).optional(),
    description: z.string().trim().min(1).optional(),
    pubDate: z.coerce.date().optional(),
    updatedDate: z.coerce.date().optional(),
    tags: z.array(z.string().trim().min(1)).default([]),
    lang: z.enum(["en", "hi"]).default("en"),
    draft: z.boolean().default(false),
    slug: z.string().trim().min(1).optional(),
    articleType: z.enum(["TechArticle", "BlogPosting"]).default("TechArticle"),
    coverImage: z.string().trim().min(1).optional(),
    coverAlt: z.string().trim().min(1).optional(),
    canonicalUrl: z.string().trim().url().optional(),
    noindex: z.boolean().default(false),
  }),
});

export const collections = { blog };
