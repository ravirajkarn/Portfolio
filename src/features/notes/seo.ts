import { DEFAULT_LOCALE, getLocaleConfig, isLocale } from "../../i18n/locales.ts";
import type { NoteDocument } from "./types.ts";

export interface BuildNoteJsonLdOptions {
  note: NoteDocument;
  canonicalUrl: string;
  notesIndexUrl: string;
  notesLabel: string;
  topicUrl: string;
  authorName?: string;
}

/** Builds Schema.org `TechArticle` + `BreadcrumbList` JSON-LD for a Note detail page. */
export function buildNoteDetailJsonLd(options: BuildNoteJsonLdOptions): Record<string, unknown> {
  const { note, canonicalUrl, notesIndexUrl, notesLabel, topicUrl } = options;
  const noteLocale = isLocale(note.lang) ? note.lang : DEFAULT_LOCALE;
  const { bcp47 } = getLocaleConfig(noteLocale);
  const authorName = options.authorName ?? "Sumit Kumar";

  const articleNode: Record<string, unknown> = {
    "@type": "TechArticle",
    "@id": `${canonicalUrl}#article`,
    headline: note.title,
    description: note.description,
    url: canonicalUrl,
    mainEntityOfPage: canonicalUrl,
    inLanguage: bcp47,
    author: {
      "@type": "Person",
      name: authorName,
    },
    ...(note.folderLabel ? { articleSection: note.folderLabel } : {}),
    ...(note.createdAt ? { datePublished: note.createdAt } : {}),
    ...(note.updatedAt ? { dateModified: note.updatedAt } : {}),
    ...(note.tags.length > 0 ? { keywords: note.tags.join(", ") } : {}),
  };

  const breadcrumbNode: Record<string, unknown> = {
    "@type": "BreadcrumbList",
    inLanguage: bcp47,
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: notesLabel,
        item: notesIndexUrl,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: note.folderLabel,
        item: topicUrl,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: note.title,
        item: canonicalUrl,
      },
    ],
  };

  return {
    "@context": "https://schema.org",
    "@graph": [articleNode, breadcrumbNode],
  };
}
