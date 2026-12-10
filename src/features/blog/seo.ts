import { getLocaleConfig, type Locale } from "../../i18n/locales.ts";
import type { UnifiedBlogPost } from "./types.ts";

const DEFAULT_SAME_AS = [
  "https://github.com/ravirajkarn",
  "https://www.linkedin.com/in/ravirajkarn",
] as const;

export interface BuildBlogDetailJsonLdOptions {
  post: UnifiedBlogPost;
  canonicalUrl: string;
  homeUrl: string;
  homeLabel: string;
  blogIndexUrl: string;
  blogLabel: string;
  imageUrl?: string;
  authorName?: string;
  sameAs?: readonly string[];
}

export interface BuildBlogIndexJsonLdOptions {
  locale: Locale;
  canonicalUrl: string;
  title: string;
  description: string;
  homeUrl: string;
  homeLabel: string;
  blogLabel: string;
  posts: readonly { title: string; url: string; pubDate?: Date }[];
}

/** Build Schema.org `TechArticle` / `BlogPosting` + `BreadcrumbList` JSON-LD for a blog post. */
export function buildBlogDetailJsonLd(
  options: BuildBlogDetailJsonLdOptions,
): Record<string, unknown> {
  const { post, canonicalUrl, homeUrl, homeLabel, blogIndexUrl, blogLabel, imageUrl } = options;
  const { bcp47 } = getLocaleConfig(post.lang);
  const authorName = options.authorName ?? "Sumit Kumar";
  const sameAs = options.sameAs ?? DEFAULT_SAME_AS;

  const articleNode: Record<string, unknown> = {
    "@type": post.articleType,
    "@id": `${canonicalUrl}#article`,
    headline: post.title,
    description: post.description,
    url: canonicalUrl,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": canonicalUrl,
    },
    inLanguage: bcp47,
    author: {
      "@type": "Person",
      name: authorName,
      url: homeUrl,
      sameAs: [...sameAs],
    },
    timeRequired: `PT${Math.max(1, Math.round(post.readingMinutes))}M`,
    ...(post.wordCount > 0 ? { wordCount: post.wordCount } : {}),
    ...(post.pubDate ? { datePublished: post.pubDate.toISOString() } : {}),
    ...(post.updatedDate
      ? { dateModified: post.updatedDate.toISOString() }
      : post.pubDate
        ? { dateModified: post.pubDate.toISOString() }
        : {}),
    ...(post.tags.length > 0 ? { keywords: post.tags.join(", ") } : {}),
    ...(imageUrl ? { image: [imageUrl] } : {}),
  };

  const breadcrumbNode: Record<string, unknown> = {
    "@type": "BreadcrumbList",
    inLanguage: bcp47,
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: homeLabel,
        item: homeUrl,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: blogLabel,
        item: blogIndexUrl,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: post.title,
        item: canonicalUrl,
      },
    ],
  };

  return {
    "@context": "https://schema.org",
    "@graph": [articleNode, breadcrumbNode],
  };
}

/** Build Schema.org `Blog` / `CollectionPage` + `BreadcrumbList` JSON-LD for the blog index. */
export function buildBlogIndexJsonLd(
  options: BuildBlogIndexJsonLdOptions,
): Record<string, unknown> {
  const { bcp47 } = getLocaleConfig(options.locale);

  const blogNode: Record<string, unknown> = {
    "@type": ["Blog", "CollectionPage"],
    "@id": `${options.canonicalUrl}#blog`,
    name: options.title,
    description: options.description,
    url: options.canonicalUrl,
    inLanguage: bcp47,
    blogPost: options.posts.map((post) => ({
      "@type": "BlogPosting",
      headline: post.title,
      url: post.url,
      ...(post.pubDate ? { datePublished: post.pubDate.toISOString() } : {}),
    })),
  };

  const breadcrumbNode: Record<string, unknown> = {
    "@type": "BreadcrumbList",
    inLanguage: bcp47,
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: options.homeLabel,
        item: options.homeUrl,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: options.blogLabel,
        item: options.canonicalUrl,
      },
    ],
  };

  return {
    "@context": "https://schema.org",
    "@graph": [blogNode, breadcrumbNode],
  };
}
