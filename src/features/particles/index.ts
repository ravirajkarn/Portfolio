import { ParticlesEngine } from "./engine.ts";
import type { ParticlesParams } from "./types.ts";

export { createDefaultConfig } from "./defaults.ts";
export { ParticlesEngine } from "./engine.ts";
export type { ParticleRecord } from "./particle.ts";
export type * from "./types.ts";
export { WasmKernel } from "./wasm-bridge.ts";

export const pJSDom: ParticlesEngine[] = [];

const CANVAS_CLASS = "particles-js-canvas-el";
const pendingInits = new WeakMap<HTMLElement, symbol>();

async function initParticles(
  tagIdOrParams?: string | ParticlesParams,
  params?: ParticlesParams,
): Promise<ParticlesEngine | null> {
  let tagId = "particles-js";
  let resolvedParams = params;

  if (typeof tagIdOrParams !== "string") {
    resolvedParams = tagIdOrParams;
  } else if (tagIdOrParams) {
    tagId = tagIdOrParams;
  }

  const container = document.getElementById(tagId);
  if (!container) {
    console.warn(`particles.js: container "#${tagId}" not found`);
    return null;
  }

  const initToken = Symbol("particles-init");
  pendingInits.set(container, initToken);

  // Clean up any previous engine attached to the same container
  for (let i = pJSDom.length - 1; i >= 0; i--) {
    if (pJSDom[i].canvasEl.parentElement === container) {
      pJSDom[i].destroy();
    }
  }

  const existing = Array.from(container.getElementsByClassName(CANVAS_CLASS));
  for (const el of existing) {
    el.remove();
  }

  const canvasEl = document.createElement("canvas");
  canvasEl.className = CANVAS_CLASS;
  canvasEl.style.width = "100%";
  canvasEl.style.height = "100%";
  canvasEl.style.display = "block";
  container.appendChild(canvasEl);

  let engineRef: ParticlesEngine | null = null;
  try {
    engineRef = await ParticlesEngine.create(canvasEl, resolvedParams, () => {
      if (!engineRef) return;
      const idx = pJSDom.indexOf(engineRef);
      if (idx !== -1) {
        pJSDom.splice(idx, 1);
      }
    });
  } catch (err) {
    canvasEl.remove();
    if (pendingInits.get(container) === initToken) {
      pendingInits.delete(container);
    }
    throw err;
  }

  const superseded = pendingInits.get(container) !== initToken;
  if (superseded) {
    engineRef.destroy();
    return null;
  }
  pendingInits.delete(container);

  if (engineRef.isDestroyed || canvasEl.parentElement !== container) {
    engineRef.destroy();
    return null;
  }

  pJSDom.push(engineRef);
  return engineRef;
}

export async function particlesJS(
  tagIdOrParams?: string | ParticlesParams,
  params?: ParticlesParams,
): Promise<void> {
  await initParticles(tagIdOrParams, params);
}
