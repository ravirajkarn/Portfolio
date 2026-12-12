import { resolveThemeId, THEMES, type ThemeId } from "../theme/themes.ts";

export interface ParticleThemePalette {
  particleColors: string[];
  lineColor: string;
  particleOpacity: number;
  lineOpacity: number;
  grabOpacity: number;
}

const THEME_PARTICLE_COLORS: Record<
  ThemeId,
  {
    light: readonly [string, string, string];
    dark: readonly [string, string, string];
  }
> = {
  frosted: {
    light: ["#4338ca", "#6366f1", "#64748b"],
    dark: ["#818cf8", "#38bdf8", "#94a3b8"],
  },
  glacier: {
    light: ["#2b6780", "#447f98", "#5b7c8d"],
    dark: ["#72b7d4", "#b9d8e1", "#8fb3c4"],
  },
  "catppuccin-mocha": {
    light: ["#7c2ae8", "#1657e0", "#5c5f77"],
    dark: ["#cba6f7", "#89b4fa", "#9399b2"],
  },
  "catppuccin-macchiato": {
    light: ["#1657e0", "#7c2ae8", "#5c5f77"],
    dark: ["#8aadf4", "#c6a0f6", "#939ab7"],
  },
  "catppuccin-frappe": {
    light: ["#0f767c", "#1657e0", "#5c5f77"],
    dark: ["#81c8be", "#8caaee", "#949cbb"],
  },
  "tokyo-night": {
    light: ["#2959aa", "#0f4b6e", "#343b58"],
    dark: ["#7aa2f7", "#7dcfff", "#73daca"],
  },
  "tokyo-night-storm": {
    light: ["#5a3e8e", "#33635c", "#343b58"],
    dark: ["#bb9af7", "#73daca", "#7aa2f7"],
  },
};

/** Resolve theme-matched hex colors and opacities for the active preset and color mode. */
export function getParticleThemePalette(
  themeId: string | undefined,
  isDark: boolean,
): ParticleThemePalette {
  const resolvedId = resolveThemeId(themeId);
  const preset = THEMES.find((theme) => theme.id === resolvedId) ?? THEMES[0];
  const paletteColors = THEME_PARTICLE_COLORS[resolvedId];

  if (isDark) {
    const accent = preset.swatchDark;
    return {
      particleColors: [...paletteColors.dark],
      lineColor: accent,
      particleOpacity: 0.6,
      lineOpacity: 0.25,
      grabOpacity: 0.45,
    };
  }

  const accent = preset.swatchLight;
  return {
    particleColors: [...paletteColors.light],
    lineColor: accent,
    particleOpacity: 0.45,
    lineOpacity: 0.18,
    grabOpacity: 0.35,
  };
}
