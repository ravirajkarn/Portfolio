import { PARTICLE_DECK_DOMAINS, type ParticleDeckDomain } from "./types.ts";

export const SESSION_HUE_STORAGE_KEY = "portfolio-particle-hue";
export const DOMAIN_SHADE_COUNT = 5;

export interface DomainColorSpec {
  domain: ParticleDeckDomain;
  shadeIndex: number;
}

export type SessionDomainPalette = Record<
  ParticleDeckDomain,
  readonly [string, string, string, string, string]
>;

export const DEFAULT_DOMAIN_WEIGHTS: Record<ParticleDeckDomain, number> = {
  notes: 50,
  projects: 20,
  social: 15,
  pages: 15,
  blog: 0,
};

const LIGHT_STEPS: readonly { l: number; c: number; hueOffset: number }[] = [
  { l: 0.42, c: 0.16, hueOffset: -10 },
  { l: 0.46, c: 0.15, hueOffset: -5 },
  { l: 0.5, c: 0.14, hueOffset: 0 },
  { l: 0.54, c: 0.13, hueOffset: 5 },
  { l: 0.58, c: 0.12, hueOffset: 10 },
];

const DARK_STEPS: readonly { l: number; c: number; hueOffset: number }[] = [
  { l: 0.7, c: 0.15, hueOffset: -10 },
  { l: 0.735, c: 0.14, hueOffset: -5 },
  { l: 0.77, c: 0.13, hueOffset: 0 },
  { l: 0.805, c: 0.12, hueOffset: 5 },
  { l: 0.84, c: 0.11, hueOffset: 10 },
];

let fallbackSessionHue: number | null = null;

function normalizeHue(deg: number): number {
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
}

function linearToSrgbByte(linear: number): number {
  const clamped = Math.min(1, Math.max(0, linear));
  const encoded =
    clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  return Math.min(255, Math.max(0, Math.round(encoded * 255)));
}

function toHexByte(n: number): string {
  return n.toString(16).padStart(2, "0");
}

/** Convert OKLCH (`l` in 0..1, `c` >= 0, `h` in degrees) into clamped `#rrggbb` sRGB hex. */
export function oklchToHex(l: number, c: number, h: number): string {
  const hRad = (normalizeHue(h) * Math.PI) / 180;
  const a = c * Math.cos(hRad);
  const b = c * Math.sin(hRad);

  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.291485548 * b;

  const l3 = l_ * l_ * l_;
  const m3 = m_ * m_ * m_;
  const s3 = s_ * s_ * s_;

  const rLin = +4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
  const gLin = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
  const bLin = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3;

  return `#${toHexByte(linearToSrgbByte(rLin))}${toHexByte(linearToSrgbByte(gLin))}${toHexByte(linearToSrgbByte(bLin))}`;
}

/** Read or initialize the browser-session anchor hue `H0` (`0..360`), safe when storage is blocked. */
export function getSessionAnchorHue(randomFn: () => number = Math.random): number {
  if (typeof window !== "undefined") {
    try {
      const stored = window.sessionStorage?.getItem(SESSION_HUE_STORAGE_KEY);
      if (stored !== null) {
        const parsed = Number(stored);
        if (Number.isFinite(parsed) && parsed >= 0 && parsed < 360) {
          fallbackSessionHue = parsed;
          return parsed;
        }
      }
    } catch {
      // Fall back to in-memory hue when sessionStorage is unavailable
    }
  }

  if (fallbackSessionHue !== null) {
    return fallbackSessionHue;
  }

  const generated = Math.floor(randomFn() * 360);
  fallbackSessionHue = normalizeHue(generated);

  if (typeof window !== "undefined") {
    try {
      window.sessionStorage?.setItem(SESSION_HUE_STORAGE_KEY, String(fallbackSessionHue));
    } catch {
      // Ignore storage quota/security errors
    }
  }

  return fallbackSessionHue;
}

/** Reset in-memory session hue cache (intended for unit tests). */
export function resetSessionAnchorHueCache(): void {
  fallbackSessionHue = null;
}

/** Build evenly spaced, 5-shade contrast-safe hex palettes per domain for Light or Dark mode. */
export function buildSessionDomainPalette(
  anchorHue: number,
  isDark: boolean,
  activeDomains: readonly ParticleDeckDomain[] = PARTICLE_DECK_DOMAINS,
): SessionDomainPalette {
  const ordered = activeDomains.length > 0 ? activeDomains : PARTICLE_DECK_DOMAINS;
  const hueStep = 360 / ordered.length;
  const baseHueMap = new Map<ParticleDeckDomain, number>();

  for (let i = 0; i < ordered.length; i++) {
    baseHueMap.set(ordered[i], normalizeHue(anchorHue + i * hueStep));
  }
  for (let i = 0; i < PARTICLE_DECK_DOMAINS.length; i++) {
    const domain = PARTICLE_DECK_DOMAINS[i];
    if (!baseHueMap.has(domain)) {
      baseHueMap.set(domain, normalizeHue(anchorHue + i * (360 / PARTICLE_DECK_DOMAINS.length)));
    }
  }

  const steps = isDark ? DARK_STEPS : LIGHT_STEPS;
  const palette = {} as Record<ParticleDeckDomain, [string, string, string, string, string]>;

  for (const domain of PARTICLE_DECK_DOMAINS) {
    const baseHue = baseHueMap.get(domain) ?? anchorHue;
    palette[domain] = [
      oklchToHex(steps[0].l, steps[0].c, baseHue + steps[0].hueOffset),
      oklchToHex(steps[1].l, steps[1].c, baseHue + steps[1].hueOffset),
      oklchToHex(steps[2].l, steps[2].c, baseHue + steps[2].hueOffset),
      oklchToHex(steps[3].l, steps[3].c, baseHue + steps[3].hueOffset),
      oklchToHex(steps[4].l, steps[4].c, baseHue + steps[4].hueOffset),
    ];
  }

  return palette as SessionDomainPalette;
}

/**
 * Resolve balanced domain slots so small domains (Projects, Social, Pages) remain visually
 * represented alongside 340–5,000 Notes, with deterministic 5-shade distribution.
 */
export function buildDomainWeightSchedule(
  weights: Partial<Record<ParticleDeckDomain, number>> = DEFAULT_DOMAIN_WEIGHTS,
): ParticleDeckDomain[] {
  const entries = PARTICLE_DECK_DOMAINS.map((domain) => ({
    domain,
    weight: Math.max(0, Math.round(weights[domain] ?? 0)),
  })).filter((entry) => entry.weight > 0);

  if (entries.length === 0) {
    return ["notes"];
  }

  const total = entries.reduce((sum, e) => sum + e.weight, 0);
  const current = new Map<ParticleDeckDomain, number>(entries.map((e) => [e.domain, 0]));
  const schedule: ParticleDeckDomain[] = [];

  // Smooth weighted round-robin (Bresenham-style) so every slice of the particle count stays balanced
  for (let i = 0; i < total; i++) {
    let bestDomain = entries[0].domain;
    let bestScore = -Infinity;
    for (const entry of entries) {
      const next = (current.get(entry.domain) ?? 0) + entry.weight;
      current.set(entry.domain, next);
      if (next > bestScore) {
        bestScore = next;
        bestDomain = entry.domain;
      }
    }
    current.set(bestDomain, (current.get(bestDomain) ?? 0) - total);
    schedule.push(bestDomain);
  }

  return schedule;
}

export function assignDomainColorSpec(
  index: number,
  schedule: readonly ParticleDeckDomain[] = buildDomainWeightSchedule(),
): DomainColorSpec {
  const safeSchedule = schedule.length > 0 ? schedule : ["notes" as const];
  const domain = safeSchedule[index % safeSchedule.length];
  const shadeIndex = index % DOMAIN_SHADE_COUNT;
  return { domain, shadeIndex };
}
