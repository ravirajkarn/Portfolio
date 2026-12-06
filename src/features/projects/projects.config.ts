import type { SelectedProjectConfig } from "./schema.ts";

/**
 * Single source of truth for curated GitHub portfolio projects and their exact display order.
 * Render order strictly follows array index (`displayOrder: 0, 1, 2...`).
 */
export const SELECTED_PROJECTS: readonly SelectedProjectConfig[] = [
  {
    repoUrl: "https://github.com/ravirajkarn/react-glass-greeter.git",
    liveUrl: "https://ravirajkarn.github.io/react-glass-greeter/",
    featured: true,
  },
  {
    repoUrl: "https://github.com/ravirajkarn/particles.git",
    liveUrl: null,
  },
  {
    repoUrl: "https://github.com/ravirajkarn/dotfiles.git",
    liveUrl: null,
  },
  {
    repoUrl: "https://github.com/ravirajkarn/Daily-Wallpaper.git",
    liveUrl: null,
  },
  {
    repoUrl: "https://github.com/ravirajkarn/Snake.git",
    liveUrl: null,
  },
  {
    repoUrl: "https://github.com/ravirajkarn/calendar.git",
    liveUrl: null,
  },
  {
    repoUrl: "https://github.com/ravirajkarn/Utility.git",
    liveUrl: null,
  },
  {
    repoUrl: "https://github.com/ravirajkarn/fire-bottle-list.git",
    liveUrl: null,
  },
  {
    repoUrl: "https://github.com/ravirajkarn/CGPA-Calculator.git",
    liveUrl: null,
  },
] as const;
