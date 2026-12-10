import type {
  EmittedParticlePoint,
  ParticleColorState,
  ParticleColorValue,
  ParticleContentItem,
  ParticleDeckDomain,
  ParticleImageState,
  ParticlesConfig,
  Position,
  RgbColor,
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
  domain?: ParticleDeckDomain;
  shadeIndex?: number;
  interactive?: boolean;
  boundLocale?: string;
  magnetCooldownUntil?: number;
  payload?: ParticleContentItem;
  baseVx?: number;
  baseVy?: number;
  burstVx?: number;
  burstVy?: number;
  revealActivated?: boolean;
  settleStartAt?: number;
  settleDurationMs?: number;
  morphStartRgb?: RgbColor;
  morphTargetRgb?: RgbColor;
  morphStartAt?: number;
  morphDelayMs?: number;
  morphDurationMs?: number;
  morphToDomainColor?: boolean;
  morphLastR?: number;
  morphLastG?: number;
  morphLastB?: number;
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
  morphTargetHex?: string,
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

  const burstVx = point.vx ?? (Math.random() - 0.5) * 0.9;
  const burstVy = point.vy ?? (Math.random() - 0.5) * 0.9;
  const baseVx = point.targetVx ?? burstVx;
  const baseVy = point.targetVy ?? burstVy;
  const targetOpacity = Math.min(
    1,
    Math.max(0.05, point.opacity ?? config.particles.opacity.value),
  );
  const delayMs = point.delayMs && point.delayMs > 0 ? point.delayMs : 0;
  const settleDurationMs =
    point.settleDurationMs && point.settleDurationMs > 0 ? point.settleDurationMs : undefined;

  kernel.x[idx] = x;
  kernel.y[idx] = y;
  // Pin delayed particles at exact spawn coordinates until their reveal wave begins
  kernel.vx[idx] = delayMs > 0 ? 0 : burstVx;
  kernel.vy[idx] = delayMs > 0 ? 0 : burstVy;
  kernel.vxI[idx] = delayMs > 0 ? 0 : burstVx;
  kernel.vyI[idx] = delayMs > 0 ? 0 : burstVy;
  kernel.radius[idx] = radius;
  kernel.radiusBubble[idx] = -1;
  kernel.vs[idx] = 0;
  kernel.opacity[idx] = delayMs > 0 ? 0 : targetOpacity;
  kernel.opacityBubble[idx] = -1;
  kernel.vo[idx] = 0;
  kernel.flags[idx] = 0;

  const resolvedColor = resolveColorState(point.color ?? config.particles.color.value);
  const shouldMorph =
    Boolean(point.morphToDomainColor) &&
    point.domain !== undefined &&
    point.shadeIndex !== undefined;
  const startRgb = resolvedColor.color.rgb ?? { r: 255, g: 255, b: 255 };
  const targetRgb =
    shouldMorph && morphTargetHex ? (hexToRgb(morphTargetHex) ?? undefined) : undefined;

  return {
    index: idx,
    shape: "circle",
    color: resolvedColor.color,
    fillStyleStr: resolvedColor.fillStyleStr,
    preserveColor: shouldMorph ? true : (point.preserveColor ?? point.color !== undefined),
    groupId: point.groupId ?? defaultGroupId,
    domain: point.domain,
    shadeIndex: point.shadeIndex,
    interactive: point.interactive ?? Boolean(point.payload),
    payload: point.payload,
    baseVx,
    baseVy,
    burstVx: delayMs > 0 ? burstVx : undefined,
    burstVy: delayMs > 0 ? burstVy : undefined,
    revealActivated: delayMs <= 0,
    revealAt: delayMs > 0 ? nowMs + delayMs : undefined,
    settleDurationMs,
    settleStartAt: settleDurationMs && delayMs <= 0 ? nowMs : undefined,
    morphToDomainColor: shouldMorph ? true : undefined,
    morphStartRgb: shouldMorph ? { r: startRgb.r, g: startRgb.g, b: startRgb.b } : undefined,
    morphTargetRgb: targetRgb,
    morphStartAt: shouldMorph && delayMs <= 0 ? nowMs : undefined,
    morphDelayMs: shouldMorph ? (point.morphDelayMs ?? 150) : undefined,
    morphDurationMs: shouldMorph ? (point.morphDurationMs ?? 1350) : undefined,
    morphLastR: shouldMorph ? startRgb.r : undefined,
    morphLastG: shouldMorph ? startRgb.g : undefined,
    morphLastB: shouldMorph ? startRgb.b : undefined,
    targetOpacity,
  };
}

export interface EmittedTransitionStepResult {
  anyPending: boolean;
  revealCompleted: boolean;
  morphCompleted: boolean;
}

/**
 * Advance wave reveal velocity gating, opacity fade-in, exponential burst-to-drift settling,
 * and smooth photo-to-domain OKLCH RGB color morphing using clamped transition clock timestamps.
 */
export function stepEmittedTransitions(
  kernel: WasmKernel,
  records: ParticleRecord[],
  nowMs: number,
  dtMs: number,
  defaultOpacity: number,
  waveFadeMs = 260,
  resolveDomainHex?: (domain: ParticleDeckDomain, shadeIndex: number) => string | undefined,
): EmittedTransitionStepResult {
  let anyPending = false;
  let revealCompleted = false;
  let morphCompleted = false;

  for (let i = 0; i < records.length; i++) {
    const rec = records[i];
    const hasReveal = rec.revealAt !== undefined;
    const hasSettle = rec.settleStartAt !== undefined && rec.settleDurationMs !== undefined;
    const hasMorph = Boolean(rec.morphToDomainColor);
    if (!hasReveal && !hasSettle && !hasMorph) continue;

    // 1) Reveal gating + fade-in
    if (rec.revealAt !== undefined) {
      const elapsed = nowMs - rec.revealAt;
      const targetOpacity = rec.targetOpacity ?? defaultOpacity;
      if (elapsed < 0) {
        anyPending = true;
        kernel.opacity[i] = 0;
        kernel.vx[i] = 0;
        kernel.vy[i] = 0;
        continue;
      }

      if (!rec.revealActivated) {
        rec.revealActivated = true;
        if (!rec.holdActive) {
          const vx = rec.burstVx ?? rec.baseVx ?? 0;
          const vy = rec.burstVy ?? rec.baseVy ?? 0;
          kernel.vx[i] = vx;
          kernel.vy[i] = vy;
          kernel.vxI[i] = vx;
          kernel.vyI[i] = vy;
        }
        if (rec.settleDurationMs && rec.settleDurationMs > 0) {
          rec.settleStartAt = rec.revealAt;
        }
        if (rec.morphToDomainColor) {
          rec.morphStartAt = rec.revealAt;
        }
      }

      if (elapsed < waveFadeMs) {
        anyPending = true;
        kernel.opacity[i] = targetOpacity * (elapsed / waveFadeMs);
      } else {
        kernel.opacity[i] = targetOpacity;
        rec.revealAt = undefined;
        rec.burstVx = undefined;
        rec.burstVy = undefined;
        revealCompleted = true;
      }
    }

    // 2) Exponential burst -> calm drift velocity settling (yields cleanly to active magnet hold)
    if (rec.settleStartAt !== undefined && rec.settleDurationMs !== undefined) {
      const settleElapsed = nowMs - rec.settleStartAt;
      const baseVx = rec.baseVx ?? 0;
      const baseVy = rec.baseVy ?? 0;
      if (settleElapsed >= rec.settleDurationMs) {
        if (!rec.holdActive) {
          kernel.vx[i] = baseVx;
          kernel.vy[i] = baseVy;
          kernel.vxI[i] = baseVx;
          kernel.vyI[i] = baseVy;
        }
        rec.settleStartAt = undefined;
        rec.settleDurationMs = undefined;
      } else {
        anyPending = true;
        if (!rec.holdActive && dtMs > 0) {
          const tau = rec.settleDurationMs / 4.5;
          const factor = 1 - Math.exp(-dtMs / tau);
          const nextVx = kernel.vx[i] + (baseVx - kernel.vx[i]) * factor;
          const nextVy = kernel.vy[i] + (baseVy - kernel.vy[i]) * factor;
          kernel.vx[i] = nextVx;
          kernel.vy[i] = nextVy;
          kernel.vxI[i] = nextVx;
          kernel.vyI[i] = nextVy;
        }
      }
    }

    // 3) Smooth easeOutCubic RGB -> canonical domain palette color morph
    if (rec.morphToDomainColor && rec.morphStartRgb) {
      if (
        !rec.morphTargetRgb &&
        rec.domain !== undefined &&
        rec.shadeIndex !== undefined &&
        resolveDomainHex
      ) {
        const hex = resolveDomainHex(rec.domain, rec.shadeIndex);
        if (hex) {
          rec.morphTargetRgb = hexToRgb(hex) ?? undefined;
        }
      }
      if (rec.morphStartAt === undefined) {
        rec.morphStartAt = nowMs;
      }
      const morphDelay = rec.morphDelayMs ?? 150;
      const morphDur = Math.max(1, rec.morphDurationMs ?? 1350);
      const morphElapsed = nowMs - rec.morphStartAt - morphDelay;

      if (morphElapsed <= 0) {
        anyPending = true;
      } else if (morphElapsed < morphDur) {
        anyPending = true;
        const target = rec.morphTargetRgb;
        if (target) {
          const rawT = morphElapsed / morphDur;
          const inv = 1 - rawT;
          const eased = 1 - inv * inv * inv;
          const nr = Math.round(rec.morphStartRgb.r + (target.r - rec.morphStartRgb.r) * eased);
          const ng = Math.round(rec.morphStartRgb.g + (target.g - rec.morphStartRgb.g) * eased);
          const nb = Math.round(rec.morphStartRgb.b + (target.b - rec.morphStartRgb.b) * eased);
          if (nr !== rec.morphLastR || ng !== rec.morphLastG || nb !== rec.morphLastB) {
            rec.morphLastR = nr;
            rec.morphLastG = ng;
            rec.morphLastB = nb;
            if (rec.color.rgb) {
              rec.color.rgb.r = nr;
              rec.color.rgb.g = ng;
              rec.color.rgb.b = nb;
            } else {
              rec.color.rgb = { r: nr, g: ng, b: nb };
            }
            rec.fillStyleStr = `rgb(${nr},${ng},${nb})`;
          }
        }
      } else {
        const canonicalHex =
          rec.domain !== undefined && rec.shadeIndex !== undefined
            ? resolveDomainHex?.(rec.domain, rec.shadeIndex)
            : undefined;
        rec.preserveColor = false;
        if (canonicalHex) {
          const rgb = hexToRgb(canonicalHex);
          if (rgb) {
            if (rec.color.rgb) {
              rec.color.rgb.r = rgb.r;
              rec.color.rgb.g = rgb.g;
              rec.color.rgb.b = rgb.b;
            } else {
              rec.color.rgb = rgb;
            }
          }
          rec.fillStyleStr = canonicalHex;
        } else if (rec.morphTargetRgb) {
          const tr = rec.morphTargetRgb;
          rec.color = { rgb: { r: tr.r, g: tr.g, b: tr.b } };
          rec.fillStyleStr = `rgb(${tr.r},${tr.g},${tr.b})`;
        }
        rec.morphStartRgb = undefined;
        rec.morphTargetRgb = undefined;
        rec.morphStartAt = undefined;
        rec.morphDelayMs = undefined;
        rec.morphDurationMs = undefined;
        rec.morphToDomainColor = undefined;
        rec.morphLastR = undefined;
        rec.morphLastG = undefined;
        rec.morphLastB = undefined;
        morphCompleted = true;
      }
    }
  }

  return { anyPending, revealCompleted, morphCompleted };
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

/** Apply weak magnetic damping, soft cursor attraction, and smooth bubble growth on hover. */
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

  const stepScale = Math.max(0.25, dtScale);
  const damp = Math.pow(0.84, stepScale);
  const spring = 0.028 * Math.min(2, stepScale);
  kernel.vx[idx] = kernel.vx[idx] * damp + (targetX - kernel.x[idx]) * spring;
  kernel.vy[idx] = kernel.vy[idx] * damp + (targetY - kernel.y[idx]) * spring;

  const baseR = kernel.radius[idx];
  const targetR = Math.max(baseR * 2.8, baseR + 4.5 * pxRatio);
  const currentR = kernel.radiusBubble[idx] >= 0 ? kernel.radiusBubble[idx] : baseR;
  const lerp = Math.min(1, 0.22 * stepScale);
  kernel.radiusBubble[idx] = currentR + (targetR - currentR) * lerp;

  const baseO = kernel.opacity[idx];
  const currentO = kernel.opacityBubble[idx] >= 0 ? kernel.opacityBubble[idx] : baseO;
  kernel.opacityBubble[idx] = currentO + (1 - currentO) * lerp;
}

/** Release magnetic hover-hold, restoring prior drift velocity and stamping optional cooldown. */
export function releaseHoverHold(
  kernel: WasmKernel,
  record: ParticleRecord,
  idx: number,
  cooldownUntilMs?: number,
): void {
  if (record.holdActive) {
    kernel.vx[idx] = record.baseVx ?? kernel.vxI[idx];
    kernel.vy[idx] = record.baseVy ?? kernel.vyI[idx];
    record.holdActive = false;
  }
  if (cooldownUntilMs !== undefined) {
    record.magnetCooldownUntil = cooldownUntilMs;
  }
  kernel.radiusBubble[idx] = -1;
  kernel.opacityBubble[idx] = -1;
}
