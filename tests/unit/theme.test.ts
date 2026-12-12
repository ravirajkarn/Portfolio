import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vite-plus/test";
import {
  DEFAULT_THEME_ID,
  resolveThemeId,
  THEME_IDS,
  THEMES,
} from "../../src/features/theme/themes.ts";

const SRC_ROOT = path.resolve(import.meta.dirname, "../../src");

const EXCLUDED_HYGIENE_PATHS = [
  "styles/colors.css",
  "styles/fonts.css",
  "features/theme/themes.ts",
  "features/notes/excalidraw.ts",
];

const EXCLUDED_HYGIENE_PREFIXES = ["features/particles/"];

function collectSourceFiles(dir: string, baseDir = dir): string[] {
  const entries = readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectSourceFiles(fullPath, baseDir));
      continue;
    }
    if (!/\.(astro|css|ts)$/.test(entry.name)) continue;
    const relPath = path.relative(baseDir, fullPath).split(path.sep).join("/");
    if (
      EXCLUDED_HYGIENE_PATHS.includes(relPath) ||
      EXCLUDED_HYGIENE_PREFIXES.some((prefix) => relPath.startsWith(prefix))
    ) {
      continue;
    }
    files.push(relPath);
  }
  return files;
}

describe("theme registry & resolveThemeId", () => {
  it("defines DEFAULT_THEME_ID as a registered theme with valid swatches and meta theme colors", () => {
    expect(DEFAULT_THEME_ID).toBe("catppuccin-frappe");
    expect(THEME_IDS).toContain(DEFAULT_THEME_ID);
    expect(THEMES.length).toBe(7);

    expect(THEMES.map((theme) => theme.id)).toEqual([
      "frosted",
      "glacier",
      "catppuccin-mocha",
      "catppuccin-macchiato",
      "catppuccin-frappe",
      "tokyo-night",
      "tokyo-night-storm",
    ]);

    for (const id of THEME_IDS) {
      const theme = THEMES.find((entry) => entry.id === id);
      expect(theme).toBeDefined();
      expect(theme?.labelKey).toBe(id);
      expect(theme?.swatches.light).toHaveLength(3);
      expect(theme?.swatches.dark).toHaveLength(3);
      expect(theme?.swatches.light[1]).toBe(theme?.swatchLight);
      expect(theme?.swatches.dark[1]).toBe(theme?.swatchDark);
    }

    for (const theme of THEMES) {
      for (const hex of [
        ...theme.swatches.light,
        ...theme.swatches.dark,
        theme.swatchLight,
        theme.swatchDark,
        theme.themeColorLight,
        theme.themeColorDark,
      ]) {
        expect(hex).toMatch(/^#[0-9a-f]{6}$/i);
      }
    }
  });

  it("resolves known theme IDs and falls back cleanly for legacy or unknown values", () => {
    for (const id of THEME_IDS) {
      expect(resolveThemeId(id)).toBe(id);
    }
    expect(resolveThemeId(null)).toBe(DEFAULT_THEME_ID);
    expect(resolveThemeId(undefined)).toBe(DEFAULT_THEME_ID);
    expect(resolveThemeId("")).toBe(DEFAULT_THEME_ID);
    // Backward compatibility with legacy default preset stored in localStorage
    expect(resolveThemeId("slate-indigo")).toBe(DEFAULT_THEME_ID);
    expect(resolveThemeId("non-existent-theme")).toBe(DEFAULT_THEME_ID);
  });

  it("defines the exact same CSS variable contract and :root fallback for every registered theme", () => {
    const colorsCss = readFileSync(path.join(SRC_ROOT, "styles/colors.css"), "utf8");
    expect(colorsCss).toMatch(
      new RegExp(`:root,\\s*:root\\[data-theme="${DEFAULT_THEME_ID}"\\]\\s*\\{`),
    );
    expect(colorsCss).toMatch(
      new RegExp(`:root\\.dark,\\s*:root\\.dark\\[data-theme="${DEFAULT_THEME_ID}"\\]\\s*\\{`),
    );

    const extractBlockVars = (selectorPattern: RegExp) => {
      const match = colorsCss.match(selectorPattern);
      expect(match, `Missing CSS block for ${selectorPattern}`).toBeTruthy();
      return [...match![1].matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]).sort();
    };

    const referenceLight = extractBlockVars(
      new RegExp(`:root\\[data-theme="${DEFAULT_THEME_ID}"\\]\\s*\\{([^}]*)\\}`),
    );
    const referenceDark = extractBlockVars(
      new RegExp(`:root\\.dark\\[data-theme="${DEFAULT_THEME_ID}"\\]\\s*\\{([^}]*)\\}`),
    );

    expect(referenceLight.length).toBeGreaterThanOrEqual(40);
    expect(referenceDark).toEqual(referenceLight);

    for (const id of THEME_IDS) {
      const lightVars = extractBlockVars(
        new RegExp(`:root\\[data-theme="${id}"\\]\\s*\\{([^}]*)\\}`),
      );
      const darkVars = extractBlockVars(
        new RegExp(`:root\\.dark\\[data-theme="${id}"\\]\\s*\\{([^}]*)\\}`),
      );
      expect(lightVars, `${id} light CSS token mismatch`).toEqual(referenceLight);
      expect(darkVars, `${id} dark CSS token mismatch`).toEqual(referenceDark);
    }
  });
});

describe("theme token architecture hygiene", () => {
  it("keeps colors.css free of font rules and fonts.css free of color rules", () => {
    const colorsCss = readFileSync(path.join(SRC_ROOT, "styles/colors.css"), "utf8");
    const fontsCss = readFileSync(path.join(SRC_ROOT, "styles/fonts.css"), "utf8");

    expect(colorsCss).not.toMatch(/font-family\s*:|@font-face\b/i);
    expect(fontsCss).not.toMatch(/\b(?:oklch|rgb|rgba|hsl|hsla)\s*\(|#[0-9a-fA-F]{3,8}\b/i);
  });

  it("forbids hardcoded colors, palette utilities, and font overrides outside token files", () => {
    const files = collectSourceFiles(SRC_ROOT);
    expect(files.length).toBeGreaterThan(0);

    const violations: string[] = [];
    const paletteClassRe =
      /\b(?:bg|text|border|ring|outline|fill|stroke|from|via|to|decoration|accent|caret|divide|placeholder|shadow)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)(?:-\d{2,3})?(?:\/[\w.[\]%]+)?\b/g;
    const colorFnRe = /\b(?:oklch|rgb|rgba|hsl|hsla)\s*\(/g;
    const hexRe =
      /(?:^|[\s:,(/"'=])(#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8}))(?![0-9a-fA-F_-])/g;
    const fontBracketRe = /\bfont-\[[^\]]+\]/g;
    const fontFamilyRe = /font-family\s*:\s*([^;}\n]+)/gi;

    for (const relPath of files) {
      const content = readFileSync(path.join(SRC_ROOT, relPath), "utf8");
      const isStyleOrTemplate = relPath.endsWith(".astro") || relPath.endsWith(".css");

      for (const match of content.matchAll(paletteClassRe)) {
        violations.push(`${relPath}: palette class "${match[0]}"`);
      }
      if (isStyleOrTemplate) {
        for (const match of content.matchAll(colorFnRe)) {
          violations.push(`${relPath}: raw color function "${match[0]}"`);
        }
        for (const match of content.matchAll(hexRe)) {
          violations.push(`${relPath}: raw hex color "${match[1]}"`);
        }
      }
      for (const match of content.matchAll(fontBracketRe)) {
        violations.push(`${relPath}: arbitrary font utility "${match[0]}"`);
      }
      if (/@font-face\b/i.test(content)) {
        violations.push(`${relPath}: @font-face outside fonts.css`);
      }
      for (const match of content.matchAll(fontFamilyRe)) {
        const value = match[1].trim();
        if (!/^var\(--font-family-[^)]+\)$/.test(value) && value !== "inherit") {
          violations.push(`${relPath}: raw font-family "${value}"`);
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
