export { mapProjectsToParticleItems, type MapProjectsParticleOptions } from "./particles.ts";
export { SELECTED_PROJECTS } from "./projects.config.ts";
export {
  renderProjectReadme,
  resolveReadmeImageUrl,
  resolveReadmeLinkUrl,
  sanitizeReadmeHtmlBlock,
  type ProjectTocItem,
  type RenderedProjectReadme,
  type RenderReadmeOptions,
} from "./render.ts";
export {
  buildProjectMetaDescription,
  getCuratedProjectBySlug,
  getCuratedProjects,
  loadSyncedProjectsManifest,
  type CuratedProject,
  type GetCuratedProjectsOptions,
} from "./repository.ts";
export {
  formatRepoDisplayTitle,
  githubRepoApiSchema,
  githubRepoUrlSchema,
  httpsUrlSchema,
  parseGitHubRepoUrl,
  selectedProjectConfigSchema,
  syncedProjectEntrySchema,
  syncedProjectsManifestSchema,
  type GitHubRepoApiResponse,
  type SelectedProjectConfig,
  type SyncedProjectEntry,
} from "./schema.ts";
export { buildProjectDetailJsonLd, type BuildProjectJsonLdOptions } from "./seo.ts";
