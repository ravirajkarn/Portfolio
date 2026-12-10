import { afterEach, describe, expect, it } from "vite-plus/test";
import {
  buildDomainWeightSchedule,
  buildSessionDomainPalette,
  getSessionAnchorHue,
  oklchToHex,
  resetSessionAnchorHueCache,
  SESSION_HUE_STORAGE_KEY,
} from "../../src/features/particles/session-palette.ts";
import { hexToRgb } from "../../src/features/particles/utils.ts";

function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex)!;
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
}

describe("session OKLCH domain color palette", () => {
  const g = globalThis as Record<string, unknown>;
  const savedWindow = g.window;

  afterEach(() => {
    g.window = savedWindow;
    resetSessionAnchorHueCache();
  });

  it("persists session anchor hue in sessionStorage and falls back safely when storage throws", () => {
    const store = new Map<string, string>();
    g.window = {
      sessionStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
      },
    };

    const h1 = getSessionAnchorHue(() => 0.42);
    expect(h1).toBe(151);
    expect(store.get(SESSION_HUE_STORAGE_KEY)).toBe("151");

    // Subsequent calls return the persisted session value regardless of randomFn
    const h2 = getSessionAnchorHue(() => 0.9);
    expect(h2).toBe(151);

    resetSessionAnchorHueCache();
    g.window = {
      sessionStorage: {
        getItem: () => {
          throw new Error("Blocked storage");
        },
        setItem: () => {
          throw new Error("Blocked storage");
        },
      },
    };
    expect(getSessionAnchorHue(() => 0.25)).toBe(90);
    expect(getSessionAnchorHue(() => 0.8)).toBe(90);
  });

  it("generates distinct evenly spaced domain colors and contrast-safe light/dark shade bands", () => {
    const active = ["notes", "projects", "social", "pages"] as const;
    const light = buildSessionDomainPalette(45, false, active);
    const dark = buildSessionDomainPalette(45, true, active);

    // Every domain has 5 distinct valid hex shades
    for (const domain of active) {
      expect(light[domain]).toHaveLength(5);
      expect(dark[domain]).toHaveLength(5);
      expect(new Set(light[domain]).size).toBe(5);
      expect(new Set(dark[domain]).size).toBe(5);

      for (const hex of [...light[domain], ...dark[domain]]) {
        expect(hex).toMatch(/^#[0-9a-f]{6}$/);
      }

      // Dark shades sit cleanly brighter than Light shades for background contrast
      expect(relativeLuminance(dark[domain][2])).toBeGreaterThan(
        relativeLuminance(light[domain][2]) * 2,
      );
    }

    // Center shade of every active domain is distinct across the wheel
    const lightCenters = active.map((d) => light[d][2]);
    expect(new Set(lightCenters).size).toBe(active.length);

    expect(oklchToHex(0.5, 0.14, 0)).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("balances base domain ratios so projects, social, and pages stay visible alongside notes", () => {
    const schedule = buildDomainWeightSchedule({
      notes: 50,
      projects: 20,
      social: 15,
      pages: 15,
      blog: 0,
    });
    expect(schedule).toHaveLength(100);
    expect(schedule.filter((d) => d === "notes")).toHaveLength(50);
    expect(schedule.filter((d) => d === "projects")).toHaveLength(20);
    expect(schedule.filter((d) => d === "social")).toHaveLength(15);
    expect(schedule.filter((d) => d === "pages")).toHaveLength(15);
  });
});
