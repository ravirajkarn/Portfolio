import type { RgbColor } from "./types.ts";

const SHORTHAND_HEX_RE = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
const FULL_HEX_RE = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i;

export function hexToRgb(hex: string): RgbColor | null {
  const expanded = hex.replace(
    SHORTHAND_HEX_RE,
    (_m, r: string, g: string, b: string) => r + r + g + g + b + b,
  );
  const result = FULL_HEX_RE.exec(expanded);
  if (!result) return null;
  return {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16),
  };
}

export function isInModeList<T extends string>(value: T, target: T | T[]): boolean {
  return Array.isArray(target) ? target.includes(value) : target === value;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && value.constructor === Object;
}

export function deepExtend<T extends object>(destination: T, source: Record<string, unknown>): T {
  const dest = destination as Record<string, unknown>;
  for (const key of Object.keys(source)) {
    const srcVal = source[key];
    if (srcVal === undefined) continue;
    if (isPlainObject(srcVal)) {
      const existing = dest[key];
      const target = isPlainObject(existing) ? existing : {};
      dest[key] = target;
      deepExtend(target, srcVal);
    } else {
      dest[key] = srcVal;
    }
  }
  return destination;
}

const MAX_POLYGON_CACHE_ENTRIES = 64;
const polygonVertexCache = new Map<string, Float32Array>();

export function getPolygonUnitVertices(
  sideCountNumerator: number,
  sideCountDenominator: number,
): Float32Array {
  const key = `${sideCountNumerator}:${sideCountDenominator}`;
  const cached = polygonVertexCache.get(key);
  if (cached) return cached;

  const sideCount = Math.max(1, Math.round(sideCountNumerator * sideCountDenominator));
  const decimalSides = sideCountNumerator / sideCountDenominator;
  const interiorAngleDegrees = (180 * (decimalSides - 2)) / decimalSides;
  const interiorAngle = Math.PI - (Math.PI * interiorAngleDegrees) / 180;

  const verts = new Float32Array(sideCount * 2);
  let x = 0;
  let y = 0;
  let angle = 0;
  for (let i = 0; i < sideCount; i++) {
    x += Math.cos(angle);
    y += Math.sin(angle);
    verts[i * 2] = x;
    verts[i * 2 + 1] = y;
    angle += interiorAngle;
  }

  if (polygonVertexCache.size >= MAX_POLYGON_CACHE_ENTRIES) {
    polygonVertexCache.clear();
  }
  polygonVertexCache.set(key, verts);
  return verts;
}

export function appendPolygonSubpath(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  sideLength: number,
  verts: Float32Array,
): void {
  ctx.moveTo(startX, startY);
  for (let i = 0; i < verts.length; i += 2) {
    ctx.lineTo(startX + verts[i] * sideLength, startY + verts[i + 1] * sideLength);
  }
}

export function drawPolygonShape(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  sideLength: number,
  sideCountNumerator: number,
  sideCountDenominator: number,
): void {
  const verts = getPolygonUnitVertices(sideCountNumerator, sideCountDenominator);
  ctx.beginPath();
  appendPolygonSubpath(ctx, startX, startY, sideLength, verts);
}
