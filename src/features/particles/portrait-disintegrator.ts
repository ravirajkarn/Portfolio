import { getActiveParticleEngine, onParticleEngineReady, type ParticlesEngine } from "./index.ts";
import { assignDomainColorSpec, buildDomainWeightSchedule } from "./session-palette.ts";
import type { EmittedParticlePoint, ParticleDeckDomain } from "./types.ts";

export const LANDING_PORTRAIT_GROUP = "landing-portrait";
export const DEFAULT_HOLD_MS = 9000;
export const PORTRAIT_SETTLE_DURATION_MS = 1350;
export const PORTRAIT_MORPH_DELAY_MS = 150;
export const PORTRAIT_MORPH_DURATION_MS = 1350;

export interface RectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface NormalizedPortraitSample {
  normX: number;
  normY: number;
  r: number;
  g: number;
  b: number;
  radiusCss: number;
  burstVx: number;
  burstVy: number;
  targetVx: number;
  targetVy: number;
  delayMs: number;
}

const DEFAULT_WEIGHT_SCHEDULE = buildDomainWeightSchedule();

/** Responsive portrait particle cap keeping combined active particles within 60 FPS budgets. */
export function getPortraitParticleBudget(viewportWidth: number): number {
  if (viewportWidth < 640) return 80;
  if (viewportWidth < 1280) return 115;
  return 145;
}

/** Map an element-local coordinate into canvas backing-store pixels clamped inside bounds. */
export function mapPortraitPointToCanvas(
  localX: number,
  localY: number,
  portraitRect: RectLike,
  canvasRect: RectLike,
  canvasW: number,
  canvasH: number,
  radiusPx: number,
): { x: number; y: number } {
  const scaleX = canvasW / Math.max(1, canvasRect.width);
  const scaleY = canvasH / Math.max(1, canvasRect.height);
  const rawX = (portraitRect.left - canvasRect.left + localX) * scaleX;
  const rawY = (portraitRect.top - canvasRect.top + localY) * scaleY;
  const minX = Math.min(radiusPx, canvasW * 0.5);
  const maxX = Math.max(minX, canvasW - radiusPx);
  const minY = Math.min(radiusPx, canvasH * 0.5);
  const maxY = Math.max(minY, canvasH - radiusPx);
  return {
    x: Math.min(maxX, Math.max(minX, rawX)),
    y: Math.min(maxY, Math.max(minY, rawY)),
  };
}

/** Extract aspect-normalized pixel samples onto a temporary offscreen canvas, freeing it immediately. */
export function extractNormalizedPortraitSamples(
  imgEl: HTMLImageElement,
  maxPoints: number,
  refWidth = 288,
  refHeight = 384,
): NormalizedPortraitSample[] {
  const basisW = imgEl.clientWidth > 0 ? imgEl.clientWidth : imgEl.naturalWidth || refWidth;
  const basisH = imgEl.clientHeight > 0 ? imgEl.clientHeight : imgEl.naturalHeight || refHeight;
  if (basisW <= 0 || basisH <= 0 || maxPoints <= 0) return [];

  const offscreen = document.createElement("canvas");
  const sampleW = Math.min(96, Math.max(40, Math.round(basisW / 3.5)));
  const sampleH = Math.max(40, Math.round((sampleW * basisH) / Math.max(1, basisW)));
  offscreen.width = sampleW;
  offscreen.height = sampleH;

  const ctx = offscreen.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    offscreen.width = 0;
    offscreen.height = 0;
    return [];
  }

  let data: Uint8ClampedArray;
  try {
    ctx.drawImage(imgEl, 0, 0, sampleW, sampleH);
    data = ctx.getImageData(0, 0, sampleW, sampleH).data;
  } catch {
    offscreen.width = 0;
    offscreen.height = 0;
    return [];
  }

  // Immediately release temporary offscreen canvas memory
  offscreen.width = 0;
  offscreen.height = 0;

  const cellStep = Math.max(1, Math.floor(Math.sqrt((sampleW * sampleH) / (maxPoints * 1.35))));
  const candidates: NormalizedPortraitSample[] = [];
  const centerX = sampleW * 0.5;
  const centerY = sampleH * 0.5;

  for (let sy = 0; sy < sampleH; sy += cellStep) {
    for (let sx = 0; sx < sampleW; sx += cellStep) {
      const offset = (sy * sampleW + sx) * 4;
      const alpha = data[offset + 3];
      if (alpha < 128) continue;

      const r = data[offset];
      const g = data[offset + 1];
      const b = data[offset + 2];

      const dx = sx - centerX;
      const dy = sy - centerY;
      const dist = Math.hypot(dx, dy) || 1;
      const dirX = dx / dist;
      const dirY = dy / dist;
      const jitter = ((sx * 31 + sy * 17) % 11) / 11 - 0.5;
      const burstSpeed = 0.55 + (((sx + sy) % 7) / 7) * 0.45;
      const waveProgress = sx / Math.max(1, sampleW);

      candidates.push({
        normX: (sx + 0.5) / sampleW,
        normY: (sy + 0.5) / sampleH,
        r,
        g,
        b,
        radiusCss: 2.4 + ((sx + sy) % 3) * 0.35,
        burstVx: dirX * burstSpeed + jitter * 0.3,
        burstVy: dirY * burstSpeed - 0.12 + jitter * 0.3,
        targetVx: Math.random() - 0.5,
        targetVy: Math.random() - 0.5,
        delayMs: Math.round(waveProgress * 360 + (sy % 5) * 20),
      });
    }
  }

  if (candidates.length <= maxPoints) {
    return candidates;
  }

  const selected: NormalizedPortraitSample[] = [];
  const stride = candidates.length / maxPoints;
  for (let i = 0; i < maxPoints; i++) {
    selected.push(candidates[Math.min(candidates.length - 1, Math.floor(i * stride))]);
  }
  return selected;
}

/** Project normalized samples onto live canvas bounds and attach balanced lazy-clickable domain specs. */
export function buildPortraitEmittedPoints(
  samples: readonly NormalizedPortraitSample[],
  portraitRect: RectLike,
  canvasRect: RectLike,
  canvasW: number,
  canvasH: number,
  pxRatio: number,
  domainSchedule: readonly ParticleDeckDomain[] | null = DEFAULT_WEIGHT_SCHEDULE,
): EmittedParticlePoint[] {
  if (portraitRect.width <= 0 || portraitRect.height <= 0 || samples.length === 0) return [];
  const schedule =
    domainSchedule && domainSchedule.length > 0 ? domainSchedule : DEFAULT_WEIGHT_SCHEDULE;
  const points: EmittedParticlePoint[] = [];

  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const mapped = mapPortraitPointToCanvas(
      s.normX * portraitRect.width,
      s.normY * portraitRect.height,
      portraitRect,
      canvasRect,
      canvasW,
      canvasH,
      s.radiusCss * pxRatio,
    );
    const spec = assignDomainColorSpec(i, schedule);
    points.push({
      x: mapped.x,
      y: mapped.y,
      vx: s.burstVx,
      vy: s.burstVy,
      targetVx: s.targetVx,
      targetVy: s.targetVy,
      settleDurationMs: PORTRAIT_SETTLE_DURATION_MS,
      radius: s.radiusCss,
      opacity: 0.88,
      color: { r: s.r, g: s.g, b: s.b },
      preserveColor: true,
      morphToDomainColor: true,
      morphDelayMs: PORTRAIT_MORPH_DELAY_MS,
      morphDurationMs: PORTRAIT_MORPH_DURATION_MS,
      groupId: LANDING_PORTRAIT_GROUP,
      domain: spec.domain,
      shadeIndex: spec.shadeIndex,
      interactive: true,
      delayMs: s.delayMs,
    });
  }
  return points;
}

export function initLandingPortraitDisintegration(rootEl: HTMLElement): () => void {
  if (rootEl.dataset.portraitInit === "true") {
    return () => {};
  }
  rootEl.dataset.portraitInit = "true";

  const imgEl = rootEl.querySelector("[data-portrait-img]") as HTMLImageElement | null;
  const replayBtn = rootEl.querySelector("[data-portrait-replay]") as HTMLButtonElement | null;
  if (!imgEl) return () => {};

  const queryHoldRaw =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("portraitHoldMs")
      : null;
  const parsedQueryHold = queryHoldRaw !== null ? Number(queryHoldRaw) : NaN;
  const parsedAttrHold = Number(rootEl.getAttribute("data-hold-ms"));
  const holdMs =
    Number.isFinite(parsedQueryHold) && parsedQueryHold >= 0
      ? parsedQueryHold
      : Number.isFinite(parsedAttrHold) && parsedAttrHold >= 0
        ? parsedAttrHold
        : DEFAULT_HOLD_MS;

  const abortController = new AbortController();
  const { signal } = abortController;

  let timerId: ReturnType<typeof setTimeout> | null = null;
  let idleSampleId: number | null = null;
  let remainingMs = holdMs;
  let timerStartedAt = 0;
  let isVisibleInViewport = true;
  let disintegrated = false;
  let cancelReadyListener: (() => void) | null = null;
  let presamplingPromise: Promise<void> | null = null;
  let cachedSamples: { budget: number; samples: NormalizedPortraitSample[] } | null = null;

  const clearTimer = () => {
    if (timerId !== null) {
      globalThis.clearTimeout(timerId);
      timerId = null;
    }
  };

  const clearIdleSample = () => {
    if (idleSampleId !== null) {
      if (typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleSampleId);
      } else {
        globalThis.clearTimeout(idleSampleId);
      }
      idleSampleId = null;
    }
  };

  const pauseCountdown = () => {
    if (timerId === null) return;
    const elapsed = performance.now() - timerStartedAt;
    remainingMs = Math.max(0, remainingMs - elapsed);
    clearTimer();
  };

  const applyAlreadyDisintegrated = () => {
    disintegrated = true;
    clearTimer();
    clearIdleSample();
    rootEl.dataset.portraitState = "disintegrated";
    imgEl.style.transitionDuration = "0ms";
    imgEl.style.transitionDelay = "";
    imgEl.classList.add("opacity-0", "pointer-events-none");
    if (replayBtn) {
      replayBtn.hidden = false;
    }
  };

  const ensurePreSampled = async (): Promise<void> => {
    if (signal.aborted || disintegrated) return;
    const budget = getPortraitParticleBudget(window.innerWidth);
    if (cachedSamples && cachedSamples.budget === budget) return;

    if (!imgEl.complete || imgEl.naturalWidth <= 0) {
      await new Promise<void>((resolve) => {
        if (imgEl.complete && imgEl.naturalWidth > 0) {
          resolve();
          return;
        }
        imgEl.addEventListener("load", () => resolve(), { once: true, signal });
        imgEl.addEventListener("error", () => resolve(), { once: true, signal });
      });
    }

    if (signal.aborted || disintegrated || !imgEl.complete || imgEl.naturalWidth <= 0) return;
    if (typeof imgEl.decode === "function") {
      await imgEl.decode().catch(() => {});
    }
    if (signal.aborted || disintegrated) return;

    const currentBudget = getPortraitParticleBudget(window.innerWidth);
    const samples = extractNormalizedPortraitSamples(imgEl, currentBudget);
    if (samples.length > 0) {
      cachedSamples = { budget: currentBudget, samples };
    }
  };

  const scheduleIdlePreSample = () => {
    if (presamplingPromise || signal.aborted || disintegrated) return;
    const startSample = () => {
      idleSampleId = null;
      if (signal.aborted || disintegrated || presamplingPromise) return;
      presamplingPromise = ensurePreSampled().finally(() => {
        presamplingPromise = null;
      });
    };
    if (typeof window.requestIdleCallback === "function") {
      idleSampleId = window.requestIdleCallback(startSample, { timeout: 1500 });
    } else {
      idleSampleId = globalThis.setTimeout(startSample, 16) as unknown as number;
    }
  };

  const triggerDisintegration = () => {
    if (disintegrated || signal.aborted) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const run = (engine: ParticlesEngine) => {
      if (disintegrated || signal.aborted || engine.isDestroyed) return;
      if (engine.hasGroup(LANDING_PORTRAIT_GROUP)) {
        applyAlreadyDisintegrated();
        return;
      }

      const portraitRect = imgEl.getBoundingClientRect();
      const canvasRect = engine.canvasEl.getBoundingClientRect();
      if (portraitRect.width <= 0 || portraitRect.height <= 0) return;

      const budget = getPortraitParticleBudget(window.innerWidth);
      const samples =
        cachedSamples && cachedSamples.budget === budget
          ? cachedSamples.samples
          : extractNormalizedPortraitSamples(imgEl, budget);
      if (samples.length === 0) return;
      cachedSamples = { budget, samples };

      const points = buildPortraitEmittedPoints(
        samples,
        portraitRect,
        canvasRect,
        engine.canvasWidth,
        engine.canvasHeight,
        engine.pixelRatio,
        engine.getDomainSchedule(),
      );
      if (points.length === 0) return;

      disintegrated = true;
      clearIdleSample();
      rootEl.dataset.portraitState = "disintegrated";
      engine.emitParticles(points, { groupId: LANDING_PORTRAIT_GROUP });

      // Cross-fade portrait smoothly over ~400ms synced to initial particle peel wave
      imgEl.style.transitionDuration = "400ms";
      imgEl.style.transitionDelay = "90ms";
      imgEl.classList.add("opacity-0", "pointer-events-none");
      if (replayBtn) {
        replayBtn.hidden = false;
      }
    };

    const startWithLoadedImage = () => {
      cancelReadyListener?.();
      cancelReadyListener = onParticleEngineReady((engine) => {
        run(engine);
      });
    };

    if (imgEl.complete && imgEl.naturalWidth > 0) {
      startWithLoadedImage();
    } else {
      imgEl.addEventListener("load", startWithLoadedImage, { once: true, signal });
    }
  };

  const startCountdown = () => {
    if (disintegrated || signal.aborted) return;
    if (document.hidden || !isVisibleInViewport) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    clearTimer();
    scheduleIdlePreSample();
    timerStartedAt = performance.now();
    timerId = globalThis.setTimeout(() => {
      timerId = null;
      remainingMs = 0;
      triggerDisintegration();
    }, remainingMs);
  };

  const syncPlaybackState = () => {
    if (disintegrated) return;
    if (document.hidden || !isVisibleInViewport) {
      pauseCountdown();
    } else {
      startCountdown();
    }
  };

  let observer: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== "undefined") {
    observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        isVisibleInViewport = entry.isIntersecting;
        syncPlaybackState();
      },
      { threshold: 0.15 },
    );
    observer.observe(rootEl);
  }

  document.addEventListener("visibilitychange", syncPlaybackState, { signal });

  replayBtn?.addEventListener(
    "click",
    () => {
      if (signal.aborted) return;
      clearTimer();
      cancelReadyListener?.();
      cancelReadyListener = null;

      onParticleEngineReady((engine) => {
        engine.removeGroup(LANDING_PORTRAIT_GROUP);
      })();

      disintegrated = false;
      remainingMs = holdMs;
      rootEl.dataset.portraitState = "holding";
      imgEl.style.transitionDuration = "";
      imgEl.style.transitionDelay = "";
      imgEl.classList.remove("opacity-0", "pointer-events-none");
      replayBtn.hidden = true;
      startCountdown();
    },
    { signal },
  );

  const cleanup = () => {
    clearTimer();
    clearIdleSample();
    cancelReadyListener?.();
    cancelReadyListener = null;
    observer?.disconnect();
    observer = null;
    abortController.abort();
    delete rootEl.dataset.portraitInit;
  };

  document.addEventListener("astro:before-swap", cleanup, { once: true, signal });

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const existingEngine = getActiveParticleEngine();
  if (reducedMotion) {
    rootEl.dataset.portraitState = "static";
  } else if (existingEngine?.hasGroup(LANDING_PORTRAIT_GROUP)) {
    applyAlreadyDisintegrated();
  } else {
    rootEl.dataset.portraitState = "holding";
    startCountdown();
    cancelReadyListener = onParticleEngineReady((engine) => {
      if (!disintegrated && engine.hasGroup(LANDING_PORTRAIT_GROUP)) {
        applyAlreadyDisintegrated();
      }
      cancelReadyListener?.();
      cancelReadyListener = null;
    });
  }

  return cleanup;
}
