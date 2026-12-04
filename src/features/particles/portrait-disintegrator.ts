import { onParticleEngineReady, type ParticlesEngine } from "./index.ts";
import type { EmittedParticlePoint, ParticleContentItem } from "./types.ts";

export const LANDING_PORTRAIT_GROUP = "landing-portrait";
export const DEFAULT_HOLD_MS = 15000;

export interface RectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Responsive portrait particle cap keeping total active particles within 60 FPS budgets. */
export function getPortraitParticleBudget(viewportWidth: number): number {
  if (viewportWidth < 640) return 120;
  if (viewportWidth < 1280) return 200;
  return 260;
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

function readManifestItems(): ParticleContentItem[] {
  const el = document.getElementById("particle-content-manifest");
  if (!el?.textContent) return [];
  try {
    const parsed = JSON.parse(el.textContent) as unknown;
    return Array.isArray(parsed) ? (parsed as ParticleContentItem[]) : [];
  } catch {
    return [];
  }
}

function samplePortraitImage(
  imgEl: HTMLImageElement,
  portraitRect: RectLike,
  canvasRect: RectLike,
  engine: ParticlesEngine,
  payloads: readonly ParticleContentItem[],
  maxPoints: number,
): EmittedParticlePoint[] {
  if (portraitRect.width <= 0 || portraitRect.height <= 0) return [];

  const offscreen = document.createElement("canvas");
  const sampleW = Math.min(96, Math.max(40, Math.round(portraitRect.width / 3.5)));
  const sampleH = Math.max(
    40,
    Math.round((sampleW * portraitRect.height) / Math.max(1, portraitRect.width)),
  );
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
  const candidates: EmittedParticlePoint[] = [];
  const centerX = sampleW * 0.5;
  const centerY = sampleH * 0.5;
  const pxRatio = engine.pixelRatio;
  const canvasW = engine.canvasWidth;
  const canvasH = engine.canvasHeight;

  for (let sy = 0; sy < sampleH; sy += cellStep) {
    for (let sx = 0; sx < sampleW; sx += cellStep) {
      const offset = (sy * sampleW + sx) * 4;
      const alpha = data[offset + 3];
      if (alpha < 128) continue;

      const r = data[offset];
      const g = data[offset + 1];
      const b = data[offset + 2];

      const localX = ((sx + 0.5) / sampleW) * portraitRect.width;
      const localY = ((sy + 0.5) / sampleH) * portraitRect.height;
      const radiusCss = 2.4 + ((sx + sy) % 3) * 0.35;
      const mapped = mapPortraitPointToCanvas(
        localX,
        localY,
        portraitRect,
        canvasRect,
        canvasW,
        canvasH,
        radiusCss * pxRatio,
      );

      const dx = sx - centerX;
      const dy = sy - centerY;
      const dist = Math.hypot(dx, dy) || 1;
      const normX = dx / dist;
      const normY = dy / dist;
      const jitter = ((sx * 31 + sy * 17) % 11) / 11 - 0.5;
      const speed = 0.75 + (((sx + sy) % 7) / 7) * 0.65;
      const waveProgress = sx / Math.max(1, sampleW);

      candidates.push({
        x: mapped.x,
        y: mapped.y,
        vx: normX * speed + jitter * 0.45,
        vy: normY * speed - 0.2 + jitter * 0.45,
        radius: radiusCss,
        opacity: 0.88,
        color: { r, g, b },
        preserveColor: true,
        groupId: LANDING_PORTRAIT_GROUP,
        delayMs: Math.round(waveProgress * 550 + (sy % 5) * 35),
      });
    }
  }

  if (candidates.length === 0) return [];

  // Uniformly downsample to `maxPoints` while preserving balanced silhouette coverage
  let selected: EmittedParticlePoint[];
  if (candidates.length <= maxPoints) {
    selected = candidates;
  } else {
    selected = [];
    const stride = candidates.length / maxPoints;
    for (let i = 0; i < maxPoints; i++) {
      selected.push(candidates[Math.min(candidates.length - 1, Math.floor(i * stride))]);
    }
  }

  // Attach curated payloads evenly across emitted portrait points
  if (payloads.length > 0 && selected.length > 0) {
    const step = Math.max(1, Math.floor(selected.length / payloads.length));
    for (let pIdx = 0; pIdx < payloads.length; pIdx++) {
      const targetIdx = Math.min(selected.length - 1, pIdx * step + Math.floor(step * 0.5));
      selected[targetIdx].payload = payloads[pIdx];
      selected[targetIdx].radius = (selected[targetIdx].radius ?? 2.8) + 0.9;
    }
  }

  return selected;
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
  let remainingMs = holdMs;
  let timerStartedAt = 0;
  let isVisibleInViewport = true;
  let disintegrated = false;
  let cancelReadyListener: (() => void) | null = null;

  const clearTimer = () => {
    if (timerId !== null) {
      globalThis.clearTimeout(timerId);
      timerId = null;
    }
  };

  const pauseCountdown = () => {
    if (timerId === null) return;
    const elapsed = performance.now() - timerStartedAt;
    remainingMs = Math.max(0, remainingMs - elapsed);
    clearTimer();
  };

  const triggerDisintegration = () => {
    if (disintegrated || signal.aborted) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const run = (engine: ParticlesEngine) => {
      if (disintegrated || signal.aborted || engine.isDestroyed) return;
      const portraitRect = imgEl.getBoundingClientRect();
      const canvasRect = engine.canvasEl.getBoundingClientRect();
      if (portraitRect.width <= 0 || portraitRect.height <= 0) return;

      const budget = getPortraitParticleBudget(window.innerWidth);
      const payloads = readManifestItems();
      const points = samplePortraitImage(imgEl, portraitRect, canvasRect, engine, payloads, budget);
      if (points.length === 0) return;

      disintegrated = true;
      rootEl.dataset.portraitState = "disintegrated";
      engine.removeGroup(LANDING_PORTRAIT_GROUP);
      engine.emitParticles(points, { groupId: LANDING_PORTRAIT_GROUP });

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
      imgEl.classList.remove("opacity-0", "pointer-events-none");
      replayBtn.hidden = true;
      startCountdown();
    },
    { signal },
  );

  const cleanup = () => {
    clearTimer();
    cancelReadyListener?.();
    cancelReadyListener = null;
    observer?.disconnect();
    observer = null;
    abortController.abort();
    delete rootEl.dataset.portraitInit;
  };

  document.addEventListener("astro:before-swap", cleanup, { once: true, signal });

  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    rootEl.dataset.portraitState = "holding";
    startCountdown();
  } else {
    rootEl.dataset.portraitState = "static";
  }

  return cleanup;
}
