import type { Locale } from "../../i18n/locales.ts";

export type BlogArticleType = "TechArticle" | "BlogPosting";
export type BlogLayoutMode = "framed" | "standalone";

export interface CustomBlogPostMeta {
  kind: "custom";
  slug: string;
  title: string;
  description: string;
  pubDate: Date;
  updatedDate?: Date;
  tags: readonly string[];
  lang: Locale;
  draft: boolean;
  articleType: BlogArticleType;
  layoutMode: BlogLayoutMode;
  coverImage?: string;
  coverAlt?: string;
  canonicalUrl?: string;
  noindex?: boolean;
  estimatedReadMinutes?: number;
}

export interface MarkdownBlogPostInput {
  id: string;
  body?: string;
  data: {
    title?: string;
    description?: string;
    pubDate?: Date | string;
    updatedDate?: Date | string;
    tags?: readonly string[];
    lang?: Locale;
    draft?: boolean;
    slug?: string;
    articleType?: BlogArticleType;
    coverImage?: string;
    coverAlt?: string;
    canonicalUrl?: string;
    noindex?: boolean;
  };
}

export interface UnifiedBlogPost {
  kind: "markdown" | "custom";
  id: string;
  collectionId?: string;
  slug: string;
  title: string;
  description: string;
  pubDate?: Date;
  updatedDate?: Date;
  sortTimestamp: number;
  tags: string[];
  lang: Locale;
  draft: boolean;
  articleType: BlogArticleType;
  layoutMode?: BlogLayoutMode;
  coverImage?: string;
  coverAlt?: string;
  canonicalUrl?: string;
  noindex: boolean;
  readingMinutes: number;
  wordCount: number;
}

export interface BlogTocHeading {
  depth: number;
  slug: string;
  text: string;
}
