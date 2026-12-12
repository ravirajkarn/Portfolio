export const DEFAULT_THEME_ID = "catppuccin-frappe" as const;

export const THEME_IDS = [
  "catppuccin-mocha",
  "catppuccin-macchiato",
  "catppuccin-frappe",
  "frosted",
  "glacier",
  "tokyo-night",
  "tokyo-night-storm",
] as const;

export type ThemeId = (typeof THEME_IDS)[number];

export interface ThemeDefinition {
  id: ThemeId;
  labelKey: ThemeId;
  label: string;
  swatches: {
    light: readonly [string, string, string];
    dark: readonly [string, string, string];
  };
  swatchLight: string;
  swatchDark: string;
  themeColorLight: string;
  themeColorDark: string;
}

export const THEMES: readonly ThemeDefinition[] = [
  {
    id: "frosted",
    labelKey: "frosted",
    label: "Frosted",
    swatches: {
      light: ["#f8fafc", "#4338ca", "#0f172a"],
      dark: ["#0f172a", "#818cf8", "#e2e8f0"],
    },
    swatchLight: "#4338ca",
    swatchDark: "#818cf8",
    themeColorLight: "#f8fafc",
    themeColorDark: "#0f172a",
  },
  {
    id: "glacier",
    labelKey: "glacier",
    label: "Glacier",
    swatches: {
      light: ["#d6ebf3", "#2b6780", "#132934"],
      dark: ["#0d1c24", "#72b7d4", "#d6ebf3"],
    },
    swatchLight: "#2b6780",
    swatchDark: "#72b7d4",
    themeColorLight: "#e8f3f7",
    themeColorDark: "#0d1c24",
  },
  {
    id: "catppuccin-mocha",
    labelKey: "catppuccin-mocha",
    label: "Catppuccin Mocha",
    swatches: {
      light: ["#eff1f5", "#7c2ae8", "#4c4f69"],
      dark: ["#1e1e2e", "#cba6f7", "#cdd6f4"],
    },
    swatchLight: "#7c2ae8",
    swatchDark: "#cba6f7",
    themeColorLight: "#eff1f5",
    themeColorDark: "#1e1e2e",
  },
  {
    id: "catppuccin-macchiato",
    labelKey: "catppuccin-macchiato",
    label: "Catppuccin Macchiato",
    swatches: {
      light: ["#eff1f5", "#1657e0", "#4c4f69"],
      dark: ["#24273a", "#8aadf4", "#cad3f5"],
    },
    swatchLight: "#1657e0",
    swatchDark: "#8aadf4",
    themeColorLight: "#eff1f5",
    themeColorDark: "#24273a",
  },
  {
    id: "catppuccin-frappe",
    labelKey: "catppuccin-frappe",
    label: "Catppuccin Frappé",
    swatches: {
      light: ["#eff1f5", "#0f767c", "#4c4f69"],
      dark: ["#303446", "#81c8be", "#c6d0f5"],
    },
    swatchLight: "#0f767c",
    swatchDark: "#81c8be",
    themeColorLight: "#eff1f5",
    themeColorDark: "#303446",
  },
  {
    id: "tokyo-night",
    labelKey: "tokyo-night",
    label: "Tokyo Night",
    swatches: {
      light: ["#e6e7ed", "#2959aa", "#343b58"],
      dark: ["#1a1b26", "#7aa2f7", "#c0caf5"],
    },
    swatchLight: "#2959aa",
    swatchDark: "#7aa2f7",
    themeColorLight: "#e6e7ed",
    themeColorDark: "#1a1b26",
  },
  {
    id: "tokyo-night-storm",
    labelKey: "tokyo-night-storm",
    label: "Tokyo Night Storm",
    swatches: {
      light: ["#e6e7ed", "#5a3e8e", "#343b58"],
      dark: ["#24283b", "#bb9af7", "#c0caf5"],
    },
    swatchLight: "#5a3e8e",
    swatchDark: "#bb9af7",
    themeColorLight: "#e6e7ed",
    themeColorDark: "#24283b",
  },
] as const;

/** Normalize stored theme preset IDs to a registered theme, falling back to DEFAULT_THEME_ID. */
export function resolveThemeId(value: string | null | undefined): ThemeId {
  if (typeof value === "string") {
    const match = THEMES.find((theme) => theme.id === value);
    if (match) return match.id;
  }
  return DEFAULT_THEME_ID;
}
