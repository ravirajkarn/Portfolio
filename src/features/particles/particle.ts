import type {
  ParticleColorState,
  ParticleColorValue,
  ParticleImageState,
  ParticlesConfig,
  Position,
  ShapeType,
} from "./types.ts";
import { hexToRgb } from "./utils.ts";
import type { WasmKernel } from "./wasm-bridge.ts";

export interface ParticleRecord {
  index: number;
  shape: ShapeType;
  color: ParticleColorState;
  fillStyleStr: string;
  img?: ParticleImageState;
}

export interface SpawnTemplate {
  fixedColor: { color: ParticleColorState; fillStyleStr: string } | null;
  velBaseX: number;
  velBaseY: number;
  shapeList: ShapeType[] | null;
  fixedShape: ShapeType;
  imgRatio: number;
}

export function resolveColorState(colorValue: ParticleColorValue): {
  color: ParticleColorState;
  fillStyleStr: string;
} {
  if (Array.isArray(colorValue)) {
    const selected = colorValue[Math.floor(Math.random() * colorValue.length)] ?? "#ffffff";
    const rgb = hexToRgb(selected) ?? { r: 255, g: 255, b: 255 };
    return {
      color: { rgb },
      fillStyleStr: `rgb(${rgb.r},${rgb.g},${rgb.b})`,
    };
  }

  if (typeof colorValue === "object" && colorValue !== null) {
    if ("r" in colorValue && "g" in colorValue && "b" in colorValue) {
      const rgb = { r: colorValue.r, g: colorValue.g, b: colorValue.b };
      return {
        color: { rgb },
        fillStyleStr: `rgb(${rgb.r},${rgb.g},${rgb.b})`,
      };
    }
    if ("h" in colorValue && "s" in colorValue && "l" in colorValue) {
      const hsl = { h: colorValue.h, s: colorValue.s, l: colorValue.l };
      return {
        color: { hsl },
        fillStyleStr: `hsl(${hsl.h},${hsl.s}%,${hsl.l}%)`,
      };
    }
  }

  if (colorValue === "random") {
    const rgb = {
      r: Math.floor(Math.random() * 256),
      g: Math.floor(Math.random() * 256),
      b: Math.floor(Math.random() * 256),
    };
    return {
      color: { rgb },
      fillStyleStr: `rgb(${rgb.r},${rgb.g},${rgb.b})`,
    };
  }

  const rgb = hexToRgb(typeof colorValue === "string" ? colorValue : "#ffffff") ?? {
    r: 255,
    g: 255,
    b: 255,
  };
  return {
    color: { rgb },
    fillStyleStr: `rgb(${rgb.r},${rgb.g},${rgb.b})`,
  };
}

function resolveVelocityBase(direction: ParticlesConfig["particles"]["move"]["direction"]): {
  x: number;
  y: number;
} {
  switch (direction) {
    case "top":
      return { x: 0, y: -1 };
    case "top-right":
      return { x: 0.5, y: -0.5 };
    case "right":
      return { x: 1, y: 0 };
    case "bottom-right":
      return { x: 0.5, y: 0.5 };
    case "bottom":
      return { x: 0, y: 1 };
    case "bottom-left":
      return { x: -0.5, y: 1 };
    case "left":
      return { x: -1, y: 0 };
    case "top-left":
      return { x: -0.5, y: -0.5 };
    default:
      return { x: 0, y: 0 };
  }
}

export function createSpawnTemplate(config: ParticlesConfig): SpawnTemplate {
  const { particles } = config;
  const colorVal = particles.color.value;
  const isDynamicColor = Array.isArray(colorVal) || colorVal === "random";
  const fixedColor = isDynamicColor ? null : resolveColorState(colorVal);
  const velBase = resolveVelocityBase(particles.move.direction);
  const shapeCfg = particles.shape.type;
  const shapeList = Array.isArray(shapeCfg) ? shapeCfg : null;
  const fixedShape: ShapeType = Array.isArray(shapeCfg) ? (shapeCfg[0] ?? "circle") : shapeCfg;
  const imgRatio = particles.shape.image.width / particles.shape.image.height || 1;

  return {
    fixedColor,
    velBaseX: velBase.x,
    velBaseY: velBase.y,
    shapeList,
    fixedShape,
    imgRatio,
  };
}

export function createParticleSlot(
  idx: number,
  kernel: WasmKernel,
  config: ParticlesConfig,
  canvasW: number,
  canvasH: number,
  position?: Position,
  onCreateSvgImg?: (record: ParticleRecord) => void,
  template?: SpawnTemplate,
): ParticleRecord {
  const { particles } = config;
  const tpl = template ?? createSpawnTemplate(config);

  // Size
  const radius = (particles.size.random ? Math.random() : 1) * particles.size.value;
  let vs = 0;
  if (particles.size.anim.enable) {
    vs = particles.size.anim.speed / 100;
    if (!particles.size.anim.sync) vs *= Math.random();
  }

  // Position
  let x = position ? position.x : Math.random() * canvasW;
  let y = position ? position.y : Math.random() * canvasH;
  if (x > canvasW - radius * 2) x -= radius;
  else if (x < radius * 2) x += radius;
  if (y > canvasH - radius * 2) y -= radius;
  else if (y < radius * 2) y += radius;

  // Opacity
  const opacity = (particles.opacity.random ? Math.random() : 1) * particles.opacity.value;
  let vo = 0;
  if (particles.opacity.anim.enable) {
    vo = particles.opacity.anim.speed / 100;
    if (!particles.opacity.anim.sync) vo *= Math.random();
  }

  // Velocity
  let vx: number;
  let vy: number;
  if (particles.move.straight) {
    vx = tpl.velBaseX;
    vy = tpl.velBaseY;
    if (particles.move.random) {
      vx *= Math.random();
      vy *= Math.random();
    }
  } else {
    vx = tpl.velBaseX + Math.random() - 0.5;
    vy = tpl.velBaseY + Math.random() - 0.5;
  }

  // Write to Wasm SoA buffers
  kernel.x[idx] = x;
  kernel.y[idx] = y;
  kernel.vx[idx] = vx;
  kernel.vy[idx] = vy;
  kernel.vxI[idx] = vx;
  kernel.vyI[idx] = vy;
  kernel.radius[idx] = radius;
  kernel.radiusBubble[idx] = -1;
  kernel.vs[idx] = vs;
  kernel.opacity[idx] = opacity;
  kernel.opacityBubble[idx] = -1;
  kernel.vo[idx] = vo;
  kernel.flags[idx] = 0;

  if (particles.move.bounce) {
    kernel.resolveOverlap(idx, canvasW, canvasH, Boolean(position), x, y);
  }

  // Color & shape
  const resolvedColor = tpl.fixedColor ?? resolveColorState(particles.color.value);
  const shape: ShapeType = tpl.shapeList
    ? (tpl.shapeList[Math.floor(Math.random() * tpl.shapeList.length)] ?? "circle")
    : tpl.fixedShape;

  let img: ParticleImageState | undefined;
  if (shape === "image") {
    img = { ratio: tpl.imgRatio };
  }

  const record: ParticleRecord = {
    index: idx,
    shape,
    color: resolvedColor.color,
    fillStyleStr: resolvedColor.fillStyleStr,
    img,
  };

  if (shape === "image" && onCreateSvgImg) {
    onCreateSvgImg(record);
  }

  return record;
}
