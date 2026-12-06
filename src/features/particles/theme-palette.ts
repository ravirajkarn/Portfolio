import { DEFAULT_THEME_ID, THEMES } from "../../config/themes.ts";

export interface ParticleThemePalette {
  particleColors: string[];
  lineColor: string;
  particleOpacity: number;
  lineOpacity: number;
  grabOpacity: number;
}

/** Resolve theme-matched hex colors and opacities for the active preset and color mode. */
export function getParticleThemePalette(
  themeId: string | undefined,
  isDark: boolean,
): ParticleThemePalette {
  const preset =
    THEMES.find((theme) => theme.id === themeId) ??
    THEMES.find((theme) => theme.id === DEFAULT_THEME_ID) ??
    THEMES[0];

  if (isDark) {
    const accent = preset.swatchDark;
    return {
      particleColors: [accent, "#38bdf8", "#94a3b8"],
      lineColor: accent,
      particleOpacity: 0.6,
      lineOpacity: 0.25,
      grabOpacity: 0.45,
    };
  }

  const accent = preset.swatchLight;
  return {
    particleColors: [accent, "#6366f1", "#64748b"],
    lineColor: accent,
    particleOpacity: 0.45,
    lineOpacity: 0.18,
    grabOpacity: 0.35,
  };
}
