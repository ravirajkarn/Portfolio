import { z } from "astro/zod";

export interface ParsedGitHubRepo {
  owner: string;
  repo: string;
  slug: string;
  canonicalRepoUrl: string;
}

const SAFE_SEGMENT_RE = /^[a-zA-Z0-9._-]+$/;

/** Parses and normalizes a GitHub repository URL (with optional trailing `/` or `.git`). */
export function parseGitHubRepoUrl(rawUrl: string): ParsedGitHubRepo {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error(`Invalid GitHub repository URL: ${rawUrl}`);
  }

  if (parsed.protocol !== "https:") {
    throw new Error(`GitHub repository URL must use https://: ${rawUrl}`);
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== "github.com" && host !== "www.github.com") {
    throw new Error(`Repository host must be github.com: ${rawUrl}`);
  }

  const segments = parsed.pathname.split("/").filter(Boolean);
  if (segments.length < 2) {
    throw new Error(`GitHub repository URL must include owner and repo: ${rawUrl}`);
  }

  const owner = segments[0];
  const repo = segments[1].replace(/\.git$/i, "");

  if (!owner || !repo || owner === "." || owner === ".." || repo === "." || repo === "..") {
    throw new Error(`Invalid owner or repository name in URL: ${rawUrl}`);
  }
  if (!SAFE_SEGMENT_RE.test(owner) || !SAFE_SEGMENT_RE.test(repo)) {
    throw new Error(`Unsafe characters in GitHub repository URL: ${rawUrl}`);
  }

  const slug = repo
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (!slug) {
    throw new Error(`Could not derive valid slug from repository: ${rawUrl}`);
  }

  return {
    owner,
    repo,
    slug,
    canonicalRepoUrl: `https://github.com/${owner}/${repo}`,
  };
}

/** Formats a repository slug/name into a readable fallback title (e.g. `react-glass-greeter` -> `React Glass Greeter`). */
export function formatRepoDisplayTitle(repoName: string): string {
  return repoName
    .split(/[-_]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/** Strict HTTPS-only URL validator. */
export const httpsUrlSchema = z
  .string()
  .trim()
  .url()
  .refine((value) => {
    try {
      return new URL(value).protocol === "https:";
    } catch {
      return false;
    }
  }, "URL must use the https: protocol");

export const githubRepoUrlSchema = httpsUrlSchema.refine((value) => {
  try {
    parseGitHubRepoUrl(value);
    return true;
  } catch {
    return false;
  }
}, "Must be a valid https://github.com/<owner>/<repo> URL");

/** Curated project entry schema for `SELECTED_PROJECTS`. */
export const selectedProjectConfigSchema = z.object({
  repoUrl: githubRepoUrlSchema,
  title: z.string().trim().min(1).optional(),
  liveUrl: httpsUrlSchema.nullable().optional(),
  featured: z.boolean().optional(),
  seoSummary: z.string().trim().min(1).optional(),
  highlights: z.array(z.string().trim().min(1)).optional(),
});

/** Validated GitHub REST `/repos/{owner}/{repo}` API subset. */
export const githubRepoApiSchema = z.object({
  name: z.string().min(1),
  full_name: z.string().min(1),
  html_url: httpsUrlSchema,
  description: z.string().nullable().optional(),
  homepage: z.string().nullable().optional(),
  topics: z.array(z.string()).optional(),
  language: z.string().nullable().optional(),
  stargazers_count: z.number().int().nonnegative().default(0),
  forks_count: z.number().int().nonnegative().default(0),
  default_branch: z.string().min(1).default("main"),
  pushed_at: z.string().nullable().optional(),
  updated_at: z.string().nullable().optional(),
});

/** Build-time synced project entry written to `src/assets/projects/manifest.json`. */
export const syncedProjectEntrySchema = z.object({
  displayOrder: z.number().int().nonnegative(),
  owner: z.string().min(1),
  repo: z.string().min(1),
  slug: z.string().min(1),
  repoUrl: githubRepoUrlSchema,
  title: z.string().min(1),
  liveUrl: httpsUrlSchema.nullable(),
  featured: z.boolean(),
  seoSummary: z.string().optional(),
  highlights: z.array(z.string()).default([]),
  description: z.string().default(""),
  topics: z.array(z.string()).default([]),
  language: z.string().nullable().default(null),
  stars: z.number().int().nonnegative().default(0),
  forks: z.number().int().nonnegative().default(0),
  defaultBranch: z.string().min(1).default("main"),
  updatedAt: z.string().optional(),
  readmeMarkdown: z.string().default(""),
  syncStatus: z.enum(["synced", "fallback"]),
});

export const syncedProjectsManifestSchema = z.array(syncedProjectEntrySchema);

export type SelectedProjectConfig = z.infer<typeof selectedProjectConfigSchema>;
export type GitHubRepoApiResponse = z.infer<typeof githubRepoApiSchema>;
export type SyncedProjectEntry = z.infer<typeof syncedProjectEntrySchema>;
