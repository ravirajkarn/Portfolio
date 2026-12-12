import type { Locale } from "../../i18n/locales.ts";
import { useTranslations } from "../../i18n/ui.ts";
import { getLocalizedPath } from "../../i18n/utils.ts";
import type { ParticleDeckItem } from "./shards.ts";

function clampText(text: string, maxLength = 160): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength - 3).trimEnd()}...`;
}

/** Build localized `pages` deck items for primary portfolio sections and anchored galleries. */
export function buildSitePageDeckItems(locale: Locale): ParticleDeckItem[] {
  const t = useTranslations(locale);
  const aboutHref = getLocalizedPath(locale, "about");

  return [
    {
      id: "pages:home",
      domain: "pages",
      title: t.nav.home,
      summary: clampText(t.pages.home.description),
      href: getLocalizedPath(locale, ""),
      ctaLabel: t.particles.modalOpenLink,
      badge: t.search.badgePage,
      tags: ["Portfolio", "Astro"],
    },
    {
      id: "pages:about",
      domain: "pages",
      title: t.nav.about,
      summary: clampText(t.pages.about.description),
      href: aboutHref,
      ctaLabel: t.nav.about,
      badge: t.search.badgePage,
      tags: [t.particles.domains.identity],
    },
    {
      id: "pages:why-me",
      domain: "pages",
      title: t.nav.whyMe,
      summary: clampText(t.pages.whyMe.description),
      href: getLocalizedPath(locale, "why-me"),
      ctaLabel: t.nav.whyMe,
      badge: t.search.badgePage,
      tags: [t.particles.domains.achievements],
    },
    {
      id: "pages:projects",
      domain: "pages",
      title: t.nav.projects,
      summary: clampText(t.pages.projects.description),
      href: getLocalizedPath(locale, "projects"),
      ctaLabel: t.nav.projects,
      badge: t.search.badgePage,
      tags: [t.particles.domains.projects],
    },
    {
      id: "pages:notes",
      domain: "pages",
      title: t.nav.notes,
      summary: clampText(t.pages.notes.description),
      href: getLocalizedPath(locale, "notes"),
      ctaLabel: t.nav.notes,
      badge: t.search.badgePage,
      tags: [t.particles.domains.notes],
    },
    {
      id: "pages:blog",
      domain: "pages",
      title: t.nav.blog,
      summary: clampText(t.pages.blog.description),
      href: getLocalizedPath(locale, "blog"),
      ctaLabel: t.nav.blog,
      badge: t.search.badgePage,
      tags: [t.particles.domains.blog],
    },
    {
      id: "pages:connect",
      domain: "pages",
      title: t.nav.connect,
      summary: clampText(t.pages.connect.description),
      href: getLocalizedPath(locale, "connect"),
      ctaLabel: t.nav.connect,
      badge: t.search.badgePage,
      tags: [t.particles.domains.identity],
    },
    {
      id: "pages:instagram",
      domain: "pages",
      title: t.instagram.heading,
      summary: clampText(t.instagram.description),
      href: `${aboutHref}#instagram-gallery`,
      ctaLabel: t.particles.modalOpenLink,
      badge: t.search.badgeSection,
      tags: [t.particles.domains.social],
    },
  ];
}
