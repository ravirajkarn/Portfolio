import { type Locale } from "../../i18n/locales.ts";
import { useTranslations } from "../../i18n/ui.ts";
import { getLocalizedPath } from "../../i18n/utils.ts";
import type { ParticleContentItem } from "./types.ts";

export interface RawNoteEntry {
  slug: string;
  title?: string;
  description?: string;
  body?: string;
  lang?: string;
  published?: boolean;
  updated?: string;
  tags?: string[];
}

export interface RawProjectOrBlogEntry {
  slug: string;
  locale?: string;
  title?: string;
  summary?: string;
  description?: string;
  stack?: string[];
  tags?: string[];
  date?: string;
  draft?: boolean;
}

export interface RawInstagramEntry {
  id: string;
  caption?: string;
  imageSrc?: string;
  imageAlt?: string;
  timestamp?: string;
  permalink?: string;
}

function extractHeadingFallback(body: string | undefined, slug: string): string {
  if (body) {
    const match = /^\s*#\s+(.+)$/m.exec(body);
    if (match?.[1]) {
      return match[1].trim();
    }
  }
  const tail = slug.split("/").pop() ?? slug;
  return tail
    .replace(/\.md$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

/** Filter GitHub Notes strictly to `published: true` and normalize metadata for particle payloads. */
export function normalizeNotesItems(
  entries: readonly RawNoteEntry[],
  locale: Locale,
): ParticleContentItem[] {
  const t = useTranslations(locale);
  const items: ParticleContentItem[] = [];
  for (const entry of entries) {
    if (entry.published !== true) continue;
    const title = entry.title?.trim() || extractHeadingFallback(entry.body, entry.slug);
    const summary =
      entry.description?.trim() ||
      entry.body?.replace(/^#.*$/gm, "").trim().slice(0, 140) ||
      t.particles.entries.noteSummary;
    items.push({
      id: `note:${entry.slug}`,
      domain: "notes",
      title,
      summary,
      href: getLocalizedPath(locale, "notes"),
      ctaLabel: t.particles.modalOpenLink,
      badge: `${t.particles.domains.notes} · ${(entry.lang ?? "en").toUpperCase()}`,
      date: entry.updated,
      tags: entry.tags?.slice(0, 4),
    });
  }
  return items;
}

/** Normalize build-time synced Instagram JSON entries, falling back cleanly when absent. */
export function normalizeInstagramItems(
  entries: readonly RawInstagramEntry[],
  locale: Locale,
  fallbackImageSrc?: string,
): ParticleContentItem[] {
  const t = useTranslations(locale);
  const valid: ParticleContentItem[] = [];
  for (const entry of entries) {
    if (!entry?.id || !entry.imageSrc) continue;
    valid.push({
      id: `social:${entry.id}`,
      domain: "social",
      title: entry.caption?.trim() || t.particles.entries.socialTitle,
      summary: entry.caption?.trim() || t.particles.entries.socialSummary,
      href: getLocalizedPath(locale, "about"),
      ctaLabel: t.particles.modalOpenLink,
      badge: t.particles.domains.social,
      date: entry.timestamp,
      imageSrc: entry.imageSrc,
      imageAlt: entry.imageAlt?.trim() || t.particles.entries.socialTitle,
    });
  }

  if (valid.length > 0) {
    return valid;
  }

  return [
    {
      id: "social:fallback-1",
      domain: "social",
      title: t.particles.entries.socialTitle,
      summary: t.particles.entries.socialSummary,
      href: getLocalizedPath(locale, "about"),
      ctaLabel: t.particles.modalOpenLink,
      badge: t.particles.domains.social,
      imageSrc: fallbackImageSrc,
      imageAlt: t.particles.portraitAlt,
    },
  ];
}

function stripQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function parseFrontmatterScalar(raw: string): unknown {
  const trimmed = raw.trim();
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    const inner = trimmed.slice(1, -1).trim();
    if (!inner) return [];
    return inner.split(",").map(stripQuotes).filter(Boolean);
  }
  return stripQuotes(trimmed);
}

/** Parse YAML-style frontmatter and markdown body from raw note text without compiling assets. */
function parseRawMarkdownNote(raw: string): { frontmatter: Record<string, unknown>; body: string } {
  const normalized = raw.replace(/^\uFEFF/, "");
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(normalized);
  if (!match) {
    return { frontmatter: {}, body: normalized };
  }

  const frontmatter: Record<string, unknown> = {};
  const lines = match[1].split(/\r?\n/);
  let currentListKey: string | null = null;

  for (const line of lines) {
    const listItem = /^\s*-\s+(.+)$/.exec(line);
    if (listItem && currentListKey) {
      const existing = frontmatter[currentListKey];
      const list = Array.isArray(existing) ? existing : [];
      list.push(stripQuotes(listItem[1]));
      frontmatter[currentListKey] = list;
      continue;
    }

    const kv = /^([A-Za-z0-9_-]+)\s*:\s*(.*)$/.exec(line);
    if (!kv) {
      currentListKey = null;
      continue;
    }

    const [, key, rest] = kv;
    if (!rest.trim()) {
      frontmatter[key] = [];
      currentListKey = key;
    } else {
      frontmatter[key] = parseFrontmatterScalar(rest);
      currentListKey = null;
    }
  }

  return {
    frontmatter,
    body: normalized.slice(match[0].length),
  };
}

function loadGlobbedNotes(): RawNoteEntry[] {
  if (typeof import.meta.glob !== "function") return [];
  const modules = import.meta.glob<string>("/src/content/notes/**/*.md", {
    eager: true,
    query: "?raw",
    import: "default",
  });
  const list: RawNoteEntry[] = [];
  for (const [path, raw] of Object.entries(modules)) {
    if (/(?:^|\/)README\.md$/i.test(path) || path.includes("/_drafts/")) continue;
    if (typeof raw !== "string") continue;
    const { frontmatter: fm, body } = parseRawMarkdownNote(raw);
    const slug = path.replace(/^\/src\/content\/notes\//, "").replace(/\.md$/i, "");
    list.push({
      slug,
      title: typeof fm.title === "string" ? fm.title : undefined,
      description: typeof fm.description === "string" ? fm.description : undefined,
      body,
      lang: typeof fm.lang === "string" ? fm.lang : "en",
      published: fm.published === true,
      updated: typeof fm.updated === "string" ? fm.updated : undefined,
      tags: Array.isArray(fm.tags) ? fm.tags.filter((v): v is string => typeof v === "string") : [],
    });
  }
  return list;
}

function loadGlobbedInstagram(): RawInstagramEntry[] {
  if (typeof import.meta.glob !== "function") return [];
  const modules = import.meta.glob<{ default?: unknown }>("/src/content/social/instagram.json", {
    eager: true,
  });
  const mod = modules["/src/content/social/instagram.json"];
  const raw = mod?.default ?? mod;
  if (!Array.isArray(raw)) return [];
  return raw as RawInstagramEntry[];
}

export interface BuildManifestOptions {
  portraitSrc?: string;
  notes?: readonly RawNoteEntry[];
  instagram?: readonly RawInstagramEntry[];
}

/** Build the localized multi-domain manifest attached to global and landing interactive particles. */
export function buildParticleContentManifest(
  locale: Locale,
  options: BuildManifestOptions = {},
): ParticleContentItem[] {
  const t = useTranslations(locale);

  const identityItem: ParticleContentItem = {
    id: "identity:sumit",
    domain: "identity",
    title: t.particles.entries.identityTitle,
    summary: t.particles.entries.identitySummary,
    href: getLocalizedPath(locale, "about"),
    ctaLabel: t.nav.about,
    badge: t.particles.domains.identity,
    imageSrc: options.portraitSrc,
    imageAlt: t.particles.portraitAlt,
  };

  const projectItem: ParticleContentItem = {
    id: "projects:wasm-particles",
    domain: "projects",
    title: t.particles.entries.projectTitle,
    summary: t.particles.entries.projectSummary,
    href: getLocalizedPath(locale, "projects"),
    ctaLabel: t.nav.projects,
    badge: t.particles.domains.projects,
    tags: ["C++20", "WebAssembly", "Canvas 2D"],
  };

  const blogItem: ParticleContentItem = {
    id: "blog:zero-fouc-ssg",
    domain: "blog",
    title: t.particles.entries.blogTitle,
    summary: t.particles.entries.blogSummary,
    href: getLocalizedPath(locale, "blog"),
    ctaLabel: t.nav.blog,
    badge: t.particles.domains.blog,
    tags: ["Astro", "OKLCH", "Core Web Vitals"],
  };

  const achievementItem: ParticleContentItem = {
    id: "achievements:perf-architecture",
    domain: "achievements",
    title: t.particles.entries.achievementTitle,
    summary: t.particles.entries.achievementSummary,
    href: getLocalizedPath(locale, "why-me"),
    ctaLabel: t.nav.whyMe,
    badge: t.particles.domains.achievements,
  };

  const rawNotes = options.notes ?? loadGlobbedNotes();
  const noteItems = normalizeNotesItems(rawNotes, locale);
  const resolvedNotes: ParticleContentItem[] =
    noteItems.length > 0
      ? noteItems.slice(0, 3)
      : [
          {
            id: "notes:architecture-memos",
            domain: "notes",
            title: t.particles.entries.noteTitle,
            summary: t.particles.entries.noteSummary,
            href: getLocalizedPath(locale, "notes"),
            ctaLabel: t.nav.notes,
            badge: t.particles.domains.notes,
          },
        ];

  const rawInstagram = options.instagram ?? loadGlobbedInstagram();
  const socialItems = normalizeInstagramItems(rawInstagram, locale, options.portraitSrc).slice(
    0,
    2,
  );

  return [identityItem, projectItem, blogItem, ...resolvedNotes, achievementItem, ...socialItems];
}
