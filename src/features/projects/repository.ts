import fs from "node:fs";
import path from "node:path";
import { SELECTED_PROJECTS } from "./projects.config.ts";
import {
  formatRepoDisplayTitle,
  httpsUrlSchema,
  parseGitHubRepoUrl,
  selectedProjectConfigSchema,
  syncedProjectsManifestSchema,
  type SelectedProjectConfig,
  type SyncedProjectEntry,
} from "./schema.ts";

export interface CuratedProject extends SyncedProjectEntry {}

export interface GetCuratedProjectsOptions {
  selected?: readonly SelectedProjectConfig[];
  synced?: readonly SyncedProjectEntry[];
}

/** Loads the gitignored build-time projects manifest from disk (falling back to Vite glob). */
export function loadSyncedProjectsManifest(
  manifestPath = path.resolve(process.cwd(), "src/assets/projects/manifest.json"),
): SyncedProjectEntry[] {
  try {
    if (fs.existsSync(manifestPath)) {
      const raw = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as unknown;
      const parsed = syncedProjectsManifestSchema.safeParse(raw);
      return parsed.success ? parsed.data : [];
    }
  } catch {
    // Fall through to import.meta.glob fallback
  }
  try {
    const modules = import.meta.glob<{ default?: unknown }>("/src/assets/projects/manifest.json", {
      eager: true,
    });
    const mod = modules["/src/assets/projects/manifest.json"];
    const raw = mod?.default ?? mod;
    const parsed = syncedProjectsManifestSchema.safeParse(raw);
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

function resolveSafeLiveUrl(liveUrl: string | null | undefined): string | null {
  if (!liveUrl) return null;
  const parsed = httpsUrlSchema.safeParse(liveUrl);
  return parsed.success ? parsed.data : null;
}

/**
 * Returns curated projects strictly in `SELECTED_PROJECTS` array order (`displayOrder: 0, 1, 2...`).
 * Never sorts by stars, name, or `updatedAt`, and never falls back `liveUrl` to GitHub's `homepage`.
 */
export function getCuratedProjects(options: GetCuratedProjectsOptions = {}): CuratedProject[] {
  const selected = options.selected ?? SELECTED_PROJECTS;
  const syncedList = options.synced ?? loadSyncedProjectsManifest();
  const syncedBySlug = new Map<string, SyncedProjectEntry>();
  for (const item of syncedList) {
    syncedBySlug.set(item.slug, item);
  }

  return selected.map((rawConfig, displayOrder) => {
    const config = selectedProjectConfigSchema.parse(rawConfig);
    const parsedRepo = parseGitHubRepoUrl(config.repoUrl);
    const synced = syncedBySlug.get(parsedRepo.slug);

    return {
      displayOrder,
      owner: parsedRepo.owner,
      repo: parsedRepo.repo,
      slug: parsedRepo.slug,
      repoUrl: parsedRepo.canonicalRepoUrl,
      title: config.title?.trim() || formatRepoDisplayTitle(parsedRepo.repo),
      liveUrl: resolveSafeLiveUrl(config.liveUrl),
      featured: Boolean(config.featured),
      ...(config.seoSummary ? { seoSummary: config.seoSummary } : {}),
      highlights: config.highlights ?? [],
      description: synced?.description ?? "",
      topics: synced?.topics ?? [],
      language: synced?.language ?? null,
      stars: synced?.stars ?? 0,
      forks: synced?.forks ?? 0,
      defaultBranch: synced?.defaultBranch ?? "main",
      updatedAt: synced?.updatedAt,
      readmeMarkdown: synced?.readmeMarkdown ?? "",
      syncStatus: synced?.syncStatus ?? "fallback",
    };
  });
}

export function getCuratedProjectBySlug(
  slug: string,
  options: GetCuratedProjectsOptions = {},
): CuratedProject | undefined {
  return getCuratedProjects(options).find((project) => project.slug === slug);
}

/** Builds a unique SEO meta description prioritizing `seoSummary` over GitHub's description. */
export function buildProjectMetaDescription(
  project: Pick<CuratedProject, "title" | "seoSummary" | "description">,
  fallbackTemplate: string,
): string {
  const raw = project.seoSummary?.trim() || project.description.trim() || fallbackTemplate;
  const normalized = raw.replace(/\s+/g, " ").trim();
  if (normalized.length <= 160) return normalized;
  return `${normalized.slice(0, 157).trimEnd()}...`;
}
