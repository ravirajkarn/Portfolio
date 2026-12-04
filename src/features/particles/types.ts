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
