export interface ThemePreset {
  id: string;
  label: string;
  swatchLight: string;
  swatchDark: string;
  themeColorLight: string;
  themeColorDark: string;
}

export const DEFAULT_THEME_ID = "slate-indigo";

export const THEMES: readonly ThemePreset[] = [
  {
    id: "slate-indigo",
    label: "Slate Indigo",
    swatchLight: "#4338ca",
    swatchDark: "#818cf8",
    themeColorLight: "#f8fafc",
    themeColorDark: "#0f172a",
  },
] as const;
