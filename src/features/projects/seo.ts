import type { Locale } from "../../i18n/locales.ts";
import { getLocaleConfig } from "../../i18n/locales.ts";
import type { CuratedProject } from "./repository.ts";

export interface BuildProjectJsonLdOptions {
  project: CuratedProject;
  locale: Locale;
  canonicalUrl: string;
  projectsIndexUrl: string;
  projectsLabel: string;
  description: string;
  authorName?: string;
}

/** Builds Schema.org `SoftwareSourceCode` + `BreadcrumbList` JSON-LD for a project detail page. */
export function buildProjectDetailJsonLd(
  options: BuildProjectJsonLdOptions,
): Record<string, unknown> {
  const { bcp47 } = getLocaleConfig(options.locale);
  const { project } = options;
  const authorName = options.authorName ?? "Sumit Kumar";

  const sourceCodeNode: Record<string, unknown> = {
    "@type": "SoftwareSourceCode",
    "@id": `${options.canonicalUrl}#software`,
    name: project.title,
    description: options.description,
    url: options.canonicalUrl,
    codeRepository: project.repoUrl,
    inLanguage: bcp47,
    author: {
      "@type": "Person",
      name: authorName,
    },
    ...(project.language ? { programmingLanguage: project.language } : {}),
    ...(project.topics.length > 0 ? { keywords: project.topics.join(", ") } : {}),
    ...(project.liveUrl ? { mainEntityOfPage: project.liveUrl } : {}),
    ...(project.updatedAt ? { dateModified: project.updatedAt } : {}),
  };

  const breadcrumbNode: Record<string, unknown> = {
    "@type": "BreadcrumbList",
    inLanguage: bcp47,
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: options.projectsLabel,
        item: options.projectsIndexUrl,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: project.title,
        item: options.canonicalUrl,
      },
    ],
  };

  return {
    "@context": "https://schema.org",
    "@graph": [sourceCodeNode, breadcrumbNode],
  };
}
