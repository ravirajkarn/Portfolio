import type {
  EmittedParticlePoint,
  ParticleColorState,
  ParticleColorValue,
  ParticleContentItem,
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
  preserveColor?: boolean;
  groupId?: string;
  payload?: ParticleContentItem;
  baseVx?: number;
  baseVy?: number;
  holdActive?: boolean;
  revealAt?: number;
  targetOpacity?: number;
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

/** Uniformly subsample emitted points to fit `maxCount`, prioritizing payload-bearing points. */
export function subsampleEmittedPoints(
  points: readonly EmittedParticlePoint[],
  maxCount: number,
): EmittedParticlePoint[] {
  const cap = Math.max(0, Math.floor(maxCount));
  if (cap === 0 || points.length === 0) return [];
  if (points.length <= cap) return points.slice();

  const withPayload: EmittedParticlePoint[] = [];
  const plain: EmittedParticlePoint[] = [];
  for (let i = 0; i < points.length; i++) {
    if (points[i].payload) withPayload.push(points[i]);
    else plain.push(points[i]);
  }

  if (withPayload.length >= cap) {
    return withPayload.slice(0, cap);
  }

  const remaining = cap - withPayload.length;
  const result = withPayload.slice();
  const step = plain.length / remaining;
  for (let i = 0; i < remaining; i++) {
    const idx = Math.min(plain.length - 1, Math.floor(i * step));
    result.push(plain[idx]);
  }
  return result;
}

/** Populate a Wasm SoA slot for an externally emitted particle (portrait burst or content seed). */
export function createEmittedParticleSlot(
  idx: number,
  kernel: WasmKernel,
  config: ParticlesConfig,
  canvasW: number,
  canvasH: number,
  pxRatio: number,
  point: EmittedParticlePoint,
  nowMs: number,
  defaultGroupId?: string,
): ParticleRecord {
  const radius =
    point.radius !== undefined
      ? Math.max(0.5, point.radius * pxRatio)
      : Math.max(1, config.particles.size.value);

  const minX = Math.min(radius, canvasW * 0.5);
  const maxX = Math.max(minX, canvasW - radius);
  const minY = Math.min(radius, canvasH * 0.5);
  const maxY = Math.max(minY, canvasH - radius);

  const x = Math.min(maxX, Math.max(minX, point.x));
  const y = Math.min(maxY, Math.max(minY, point.y));

  const vx = point.vx ?? (Math.random() - 0.5) * 0.9;
  const vy = point.vy ?? (Math.random() - 0.5) * 0.9;
  const targetOpacity = Math.min(
    1,
    Math.max(0.05, point.opacity ?? config.particles.opacity.value),
  );
  const delayMs = point.delayMs && point.delayMs > 0 ? point.delayMs : 0;

  kernel.x[idx] = x;
  kernel.y[idx] = y;
  kernel.vx[idx] = vx;
  kernel.vy[idx] = vy;
  kernel.vxI[idx] = vx;
  kernel.vyI[idx] = vy;
  kernel.radius[idx] = radius;
  kernel.radiusBubble[idx] = -1;
  kernel.vs[idx] = 0;
  kernel.opacity[idx] = delayMs > 0 ? 0 : targetOpacity;
  kernel.opacityBubble[idx] = -1;
  kernel.vo[idx] = 0;
  kernel.flags[idx] = 0;

  const resolvedColor = resolveColorState(point.color ?? config.particles.color.value);
  return {
    index: idx,
    shape: "circle",
    color: resolvedColor.color,
    fillStyleStr: resolvedColor.fillStyleStr,
    preserveColor: point.preserveColor ?? point.color !== undefined,
    groupId: point.groupId ?? defaultGroupId,
    payload: point.payload,
    baseVx: vx,
    baseVy: vy,
    revealAt: delayMs > 0 ? nowMs + delayMs : undefined,
    targetOpacity,
  };
}

/** Copy all Wasm SoA fields from `fromIdx` to `toIdx` when compacting `records`. */
export function copyKernelSlot(kernel: WasmKernel, fromIdx: number, toIdx: number): void {
  if (fromIdx === toIdx) return;
  kernel.x[toIdx] = kernel.x[fromIdx];
  kernel.y[toIdx] = kernel.y[fromIdx];
  kernel.vx[toIdx] = kernel.vx[fromIdx];
  kernel.vy[toIdx] = kernel.vy[fromIdx];
  kernel.vxI[toIdx] = kernel.vxI[fromIdx];
  kernel.vyI[toIdx] = kernel.vyI[fromIdx];
  kernel.radius[toIdx] = kernel.radius[fromIdx];
  kernel.radiusBubble[toIdx] = kernel.radiusBubble[fromIdx];
  kernel.vs[toIdx] = kernel.vs[fromIdx];
  kernel.opacity[toIdx] = kernel.opacity[fromIdx];
  kernel.opacityBubble[toIdx] = kernel.opacityBubble[fromIdx];
  kernel.vo[toIdx] = kernel.vo[fromIdx];
  kernel.flags[toIdx] = kernel.flags[fromIdx];
}

/** Apply viscous velocity damping, gentle cursor spring attraction, and bubble growth on hover. */
export function stepHoverHold(
  kernel: WasmKernel,
  record: ParticleRecord,
  idx: number,
  targetX: number,
  targetY: number,
  pxRatio: number,
  dtScale: number,
): void {
  if (!record.holdActive) {
    record.baseVx = kernel.vx[idx];
    record.baseVy = kernel.vy[idx];
    record.holdActive = true;
  }

  const damp = Math.pow(0.72, Math.max(0.25, dtScale));
  const spring = 0.045 * Math.min(2, Math.max(0.25, dtScale));
  kernel.vx[idx] = kernel.vx[idx] * damp + (targetX - kernel.x[idx]) * spring;
  kernel.vy[idx] = kernel.vy[idx] * damp + (targetY - kernel.y[idx]) * spring;

  const baseR = kernel.radius[idx];
  const targetR = Math.max(baseR * 3.2, baseR + 5.5 * pxRatio);
  const currentR = kernel.radiusBubble[idx] >= 0 ? kernel.radiusBubble[idx] : baseR;
  const lerp = Math.min(1, 0.24 * Math.max(0.25, dtScale));
  kernel.radiusBubble[idx] = currentR + (targetR - currentR) * lerp;

  const baseO = kernel.opacity[idx];
  const currentO = kernel.opacityBubble[idx] >= 0 ? kernel.opacityBubble[idx] : baseO;
  kernel.opacityBubble[idx] = currentO + (1 - currentO) * lerp;
}

/** Release magnetic hover-hold, restoring prior drift velocity and clearing bubble overrides. */
export function releaseHoverHold(kernel: WasmKernel, record: ParticleRecord, idx: number): void {
  if (record.holdActive) {
    kernel.vx[idx] = record.baseVx ?? kernel.vxI[idx];
    kernel.vy[idx] = record.baseVy ?? kernel.vyI[idx];
    record.holdActive = false;
  }
  kernel.radiusBubble[idx] = -1;
  kernel.opacityBubble[idx] = -1;
}
