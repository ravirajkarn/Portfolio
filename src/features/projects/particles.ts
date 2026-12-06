import type { Locale } from "../../i18n/locales.ts";
import { useTranslations } from "../../i18n/ui.ts";
import { getLocalizedPath } from "../../i18n/utils.ts";
import type { ParticleContentItem } from "../particles/types.ts";
import type { CuratedProject } from "./repository.ts";

export interface MapProjectsParticleOptions {
  limit?: number;
}

function truncateText(text: string, maxLength: number): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength - 3).trimEnd()}...`;
}

/**
 * Typed mapper feeding curated projects into the `projects` domain payload
 * for `src/features/particles/`, strictly preserving `displayOrder`.
 */
export function mapProjectsToParticleItems(
  projects: readonly CuratedProject[],
  locale: Locale,
  options: MapProjectsParticleOptions = {},
): ParticleContentItem[] {
  const t = useTranslations(locale);
  const limit = options.limit ?? 6;
  const ordered = [...projects].sort((a, b) => a.displayOrder - b.displayOrder);

  return ordered.slice(0, Math.max(0, limit)).map((project) => {
    const rawSummary =
      project.seoSummary?.trim() ||
      project.description.trim() ||
      t.particles.entries.projectSummary;
    const tagList: string[] = [];
    if (project.language) tagList.push(project.language);
    for (const topic of project.topics) {
      if (tagList.length >= 4) break;
      if (!tagList.includes(topic)) tagList.push(topic);
    }

    return {
      id: `projects:${project.slug}`,
      domain: "projects",
      title: project.title,
      summary: truncateText(rawSummary, 160),
      href: getLocalizedPath(locale, `projects/${project.slug}`),
      ctaLabel: t.pages.projects.readCaseStudy,
      badge: project.featured
        ? `${t.particles.domains.projects} · ${t.pages.projects.featuredBadge}`
        : t.particles.domains.projects,
      ...(project.updatedAt ? { date: project.updatedAt } : {}),
      ...(tagList.length > 0 ? { tags: tagList } : {}),
    };
  });
}
