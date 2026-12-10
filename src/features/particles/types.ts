import type { Locale } from "../../i18n/locales.ts";

export const PARTICLE_SHARD_SIZE = 100;
export const PARTICLE_DECK_DOMAINS = ["notes", "projects", "social", "blog", "pages"] as const;

export type ParticleDeckDomain = (typeof PARTICLE_DECK_DOMAINS)[number];

export interface ParticleDeckItem {
  id: string;
  domain: ParticleDeckDomain;
  title: string;
  summary: string;
  href: string;
  ctaLabel?: string;
  badge?: string;
  date?: string;
  tags?: string[];
  imageSrc?: string;
  imageAlt?: string;
}

export interface ParticleDomainShardInfo {
  count: number;
  shards: number;
  fallbackHref: string;
}

export interface ParticleDeckMeta {
  locale: Locale;
  shardSize: number;
  domains: Record<ParticleDeckDomain, ParticleDomainShardInfo>;
}

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface HslColor {
  h: number;
  s: number;
  l: number;
}

export type ParticleColorValue = string | string[] | RgbColor | HslColor;

export type ShapeType = "circle" | "edge" | "triangle" | "polygon" | "star" | "image";

export type MoveDirection =
  | "none"
  | "top"
  | "top-right"
  | "right"
  | "bottom-right"
  | "bottom"
  | "bottom-left"
  | "left"
  | "top-left";

export type OutMode = "out" | "bounce";

export type HoverMode = "grab" | "bubble" | "repulse";

export type ClickMode = "push" | "remove" | "bubble" | "repulse";

export type DetectOn = "canvas" | "window";

export interface ParticlesConfig {
  particles: {
    number: {
      value: number;
      density: {
        enable: boolean;
        value_area: number;
      };
    };
    color: {
      value: ParticleColorValue;
    };
    shape: {
      type: ShapeType | ShapeType[];
      stroke: {
        width: number;
        color: string;
      };
      polygon: {
        nb_sides: number;
      };
      image: {
        src: string;
        width: number;
        height: number;
      };
    };
    opacity: {
      value: number;
      random: boolean;
      anim: {
        enable: boolean;
        speed: number;
        opacity_min: number;
        sync: boolean;
      };
    };
    size: {
      value: number;
      random: boolean;
      anim: {
        enable: boolean;
        speed: number;
        size_min: number;
        sync: boolean;
      };
    };
    line_linked: {
      enable: boolean;
      distance: number;
      color: string;
      opacity: number;
      width: number;
    };
    move: {
      enable: boolean;
      speed: number;
      direction: MoveDirection;
      random: boolean;
      straight: boolean;
      out_mode: OutMode;
      bounce: boolean;
      attract: {
        enable: boolean;
        rotateX: number;
        rotateY: number;
      };
    };
  };
  interactivity: {
    detect_on: DetectOn;
    events: {
      onhover: {
        enable: boolean;
        mode: HoverMode | HoverMode[];
      };
      onclick: {
        enable: boolean;
        mode: ClickMode | ClickMode[];
      };
      resize: boolean;
    };
    modes: {
      grab: {
        distance: number;
        line_linked: {
          opacity: number;
        };
      };
      bubble: {
        distance: number;
        size: number;
        duration: number;
        opacity: number;
        speed: number;
      };
      repulse: {
        distance: number;
        duration: number;
      };
      push: {
        particles_nb: number;
      };
      remove: {
        particles_nb: number;
      };
    };
  };
  retina_detect: boolean;
  /** Optional cap on devicePixelRatio (default: 2) to preserve mobile GPU battery & frame rate. */
  max_dpr?: number;
  /** Optional hard cap on total active particles (ambient + emitted). */
  max_total_particles?: number;
}

export type ParticleDomain =
  | "notes"
  | "social"
  | "projects"
  | "blog"
  | "pages"
  | "achievements"
  | "identity";

export type ParticleInteractionMode = "full" | "ambient-only";

export interface ParticleContentItem {
  id: string;
  domain: ParticleDomain;
  title: string;
  summary: string;
  href?: string;
  ctaLabel?: string;
  badge?: string;
  date?: string;
  tags?: string[];
  imageSrc?: string;
  imageAlt?: string;
}

export interface EmittedParticlePoint {
  /** Canvas backing-store X coordinate (`0..canvasW`). */
  x: number;
  /** Canvas backing-store Y coordinate (`0..canvasH`). */
  y: number;
  vx?: number;
  vy?: number;
  /** Target drift velocity `(baseVx, baseVy)` to relax toward after burst reveal. */
  targetVx?: number;
  targetVy?: number;
  /** Duration in milliseconds for burst velocity to settle into `(targetVx, targetVy)`. */
  settleDurationMs?: number;
  /** Particle radius in CSS pixels (scaled by engine `pxRatio` inside `emitParticles`). */
  radius?: number;
  opacity?: number;
  color?: ParticleColorValue;
  /** Preserve custom sampled color when site theme/dark mode switches. */
  preserveColor?: boolean;
  /** Smoothly morph from sampled RGB color into assigned `(domain, shadeIndex)` session color. */
  morphToDomainColor?: boolean;
  morphDelayMs?: number;
  morphDurationMs?: number;
  groupId?: string;
  domain?: ParticleDeckDomain;
  shadeIndex?: number;
  interactive?: boolean;
  /** Optional wave reveal delay in milliseconds from emit time. */
  delayMs?: number;
  payload?: ParticleContentItem;
}

export interface EmitParticlesOptions {
  maxTotalParticles?: number;
  groupId?: string;
}

export interface EmittedParticleHandle {
  groupId: string;
  count: number;
  remove: () => void;
}

export interface ParticleHitEvent {
  index: number;
  domain?: ParticleDeckDomain;
  payload?: ParticleContentItem;
  clientX: number;
  clientY: number;
  radiusCss: number;
  color: string;
}

export interface ParticleInteractionHooks {
  onHover?: (hit: ParticleHitEvent | null) => void;
  onSelect?: (hit: ParticleHitEvent) => void;
}

export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends Array<infer U>
    ? Array<U>
    : T[K] extends object
      ? DeepPartial<T[K]>
      : T[K];
};

export type ParticlesParams = DeepPartial<ParticlesConfig>;

export interface Position {
  x: number;
  y: number;
}

export interface ParticleColorState {
  rgb?: RgbColor | null;
  hsl?: HslColor | null;
}

export interface ParticleImageState {
  ratio: number;
  obj?: HTMLImageElement;
}
