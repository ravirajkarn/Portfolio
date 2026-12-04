import { createDefaultConfig } from "./defaults.ts";
import {
  copyKernelSlot,
  createEmittedParticleSlot,
  createParticleSlot,
  createSpawnTemplate,
  releaseHoverHold,
  resolveColorState,
  stepHoverHold,
  subsampleEmittedPoints,
  type ParticleRecord,
} from "./particle.ts";
import type {
  EmitParticlesOptions,
  EmittedParticleHandle,
  EmittedParticlePoint,
  HoverMode,
  ParticleColorValue,
  ParticleHitEvent,
  ParticleInteractionHooks,
  ParticlesConfig,
  ParticlesParams,
  Position,
  RgbColor,
} from "./types.ts";
import {
  appendPolygonSubpath,
  deepExtend,
  getPolygonUnitVertices,
  hexToRgb,
  isInModeList,
} from "./utils.ts";
import { ALPHA_BUCKETS, PARAM, WasmKernel } from "./wasm-bridge.ts";

const TWO_PI = Math.PI * 2;
const TARGET_FRAME_MS = 1000 / 60;
const MAX_DT_MS = 50; // clamp frame delta to avoid jumps after tab switch
const PARTICLE_ALPHA_BUCKETS = 32;
const WAVE_FADE_MS = 260;
const DEFAULT_MAX_MOBILE_PARTICLES = 200;
const DEFAULT_MAX_DESKTOP_PARTICLES = 400;
const HOVER_HIT_RADIUS_CSS = 64;
const CLICK_HIT_RADIUS_CSS = 36;
const INTERACTIVE_DOM_SELECTOR =
  "a, button, input, textarea, select, summary, label, [role='button'], dialog";

function isInteractiveDomTarget(target: EventTarget | null): boolean {
  const el = target as { closest?: (sel: string) => unknown } | null;
  return Boolean(el?.closest?.(INTERACTIVE_DOM_SELECTOR));
}

interface BaseScaledValues {
  sizeValue: number;
  sizeAnimSpeed: number;
  moveSpeed: number;
  lineLinkedDist: number;
  lineLinkedWidth: number;
  grabDist: number;
  bubbleDist: number;
  bubbleSize: number;
  repulseDist: number;
}

interface MouseState {
  pos_x: number | null;
  pos_y: number | null;
  click_pos_x: number | null;
  click_pos_y: number | null;
  click_time: number;
}

export class ParticlesEngine {
  readonly config: ParticlesConfig;
  readonly canvasEl: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly records: ParticleRecord[] = [];
  readonly mouse: MouseState = {
    pos_x: null,
    pos_y: null,
    click_pos_x: null,
    click_pos_y: null,
    click_time: 0,
  };

  private kernel: WasmKernel;
  private baseValues: BaseScaledValues;
  private pxRatio = 1;
  private canvasW = 0;
  private canvasH = 0;
  private retinaActive = false;
  private canvasRectLeft = 0;
  private canvasRectTop = 0;
  private canvasRectDirty = true;

  private mouseStatus: 0 | 1 | 2 = 0; // 0=none, 1=mousemove, 2=mouseleave
  private bubbleClicking = false;
  private bubbleDurationEnd = false;
  private repulseState: 0 | 1 | 2 = 0; // 0=idle, 1=clicking, 2=reset
  private repulseTimer: number | null = null;

  private imgType = "";
  private sourceSvg: string | undefined;
  private imgObj: HTMLImageElement | undefined;
  private imgError = false;
  private countSvg = 0;
  private pendingObjectUrls = new Set<string>();
  private pendingImages = new Set<HTMLImageElement>();

  private animFrameId: number | null = null;
  private lastTimestamp = 0;
  private destroyed = false;
  private abortController = new AbortController();
  private resizeObserver: ResizeObserver | null = null;
  private resizeRafId: number | null = null;
  private onDestroyCallback?: () => void;

  private lineColorRgb: RgbColor = { r: 255, g: 255, b: 255 };
  private lineColorStr = "rgb(255,255,255)";
  private accentColorStr = "rgb(255,255,255)";
  private hoverGrab = false;
  private hoverBubble = false;
  private hoverRepulse = false;
  private clickBubble = false;
  private clickRepulse = false;

  private interactionHooks: ParticleInteractionHooks | null = null;
  private hoveredIndex: number | null = null;
  private pointerOverInteractiveDom = false;
  private paused = false;
  private cursorPointerActive = false;
  private resizeListeners = new Set<() => void>();

  private fastShape: "circle" | "edge" | null = null;
  private singleColorNoStroke = false;
  private constantOpacity = false;
  private triangleVerts = getPolygonUnitVertices(3, 2);
  private polygonVerts: Float32Array | null = null;
  private starVerts: Float32Array | null = null;

  // Reusable per-frame scratch buffers for alpha-bucketed batching (zero GC pressure)
  private grabBucketHead = new Int32Array(ALPHA_BUCKETS);
  private grabBucketCount = new Int32Array(ALPHA_BUCKETS);
  private grabBucketAlpha = new Float32Array(ALPHA_BUCKETS);
  private grabNext = new Int32Array(0);

  private pBucketHead = new Int32Array(PARTICLE_ALPHA_BUCKETS);
  private pBucketCount = new Int32Array(PARTICLE_ALPHA_BUCKETS);
  private pBucketAlpha = new Float32Array(PARTICLE_ALPHA_BUCKETS);
  private pBucketNext = new Int32Array(0);

  private constructor(
    canvasEl: HTMLCanvasElement,
    ctx: CanvasRenderingContext2D,
    config: ParticlesConfig,
    kernel: WasmKernel,
    onDestroy?: () => void,
  ) {
    this.canvasEl = canvasEl;
    this.ctx = ctx;
    this.config = config;
    this.kernel = kernel;
    this.onDestroyCallback = onDestroy;

    this.baseValues = {
      sizeValue: config.particles.size.value,
      sizeAnimSpeed: config.particles.size.anim.speed,
      moveSpeed: config.particles.move.speed,
      lineLinkedDist: config.particles.line_linked.distance,
      lineLinkedWidth: config.particles.line_linked.width,
      grabDist: config.interactivity.modes.grab.distance,
      bubbleDist: config.interactivity.modes.bubble.distance,
      bubbleSize: config.interactivity.modes.bubble.size,
      repulseDist: config.interactivity.modes.repulse.distance,
    };
  }

  static async create(
    canvasEl: HTMLCanvasElement,
    params?: ParticlesParams,
    onDestroy?: () => void,
  ): Promise<ParticlesEngine> {
    const ctx = canvasEl.getContext("2d", { alpha: true });
    if (!ctx) {
      throw new Error("particles: failed to acquire 2D canvas context");
    }

    const config = createDefaultConfig();
    if (params) {
      deepExtend(config, params as Record<string, unknown>);
    }

    const initialCount = Math.max(config.particles.number.value, 64);
    const kernel = await WasmKernel.create(initialCount * 2);
    const engine = new ParticlesEngine(canvasEl, ctx, config, kernel, onDestroy);
    engine.attachListeners();
    engine.start();
    return engine;
  }

  private initRetina(): void {
    const rawDpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    const maxDpr = this.config.max_dpr ?? 2;
    if (this.config.retina_detect && rawDpr > 1) {
      this.pxRatio = Math.min(rawDpr, maxDpr);
      this.retinaActive = true;
    } else {
      this.pxRatio = 1;
      this.retinaActive = false;
    }

    this.canvasW = Math.max(1, Math.round(this.canvasEl.offsetWidth * this.pxRatio));
    this.canvasH = Math.max(1, Math.round(this.canvasEl.offsetHeight * this.pxRatio));
    this.canvasRectDirty = true;

    const b = this.baseValues;
    const r = this.pxRatio;
    this.config.particles.size.value = b.sizeValue * r;
    this.config.particles.size.anim.speed = b.sizeAnimSpeed * r;
    this.config.particles.move.speed = b.moveSpeed * r;
    this.config.particles.line_linked.distance = b.lineLinkedDist * r;
    this.config.particles.line_linked.width = b.lineLinkedWidth * r;
    this.config.interactivity.modes.grab.distance = b.grabDist * r;
    this.config.interactivity.modes.bubble.distance = b.bubbleDist * r;
    this.config.interactivity.modes.bubble.size = b.bubbleSize * r;
    this.config.interactivity.modes.repulse.distance = b.repulseDist * r;
  }

  private syncCanvasDimensions(): void {
    this.canvasEl.width = this.canvasW;
    this.canvasEl.height = this.canvasH;
    this.canvasRectDirty = true;
  }

  private handleResize(): void {
    if (this.destroyed) return;
    if (this.resizeRafId !== null) return;

    this.resizeRafId = requestAnimationFrame(() => {
      this.resizeRafId = null;
      if (this.destroyed) return;

      const w = this.canvasEl.offsetWidth;
      const h = this.canvasEl.offsetHeight;
      if (w === 0 || h === 0) return;

      this.canvasW = Math.max(1, Math.round(w * (this.retinaActive ? this.pxRatio : 1)));
      this.canvasH = Math.max(1, Math.round(h * (this.retinaActive ? this.pxRatio : 1)));
      this.syncCanvasDimensions();
      this.kernel.params[PARAM.CANVAS_W] = this.canvasW;
      this.kernel.params[PARAM.CANVAS_H] = this.canvasH;

      if (!this.config.particles.move.enable) {
        this.removeAmbientParticles();
        this.spawnParticles(this.config.particles.number.value);
        this.densityAutoParticles();
        this.drawFrame(0);
      } else {
        this.densityAutoParticles();
      }

      for (const listener of this.resizeListeners) {
        listener();
      }
    });
  }

  private attachListeners(): void {
    const signal = this.abortController.signal;
    const target: EventTarget =
      this.config.interactivity.detect_on === "window" ? window : this.canvasEl;

    const { onhover, onclick, resize } = this.config.interactivity.events;

    const updatePointerCoords = (clientX: number, clientY: number): void => {
      let posX: number;
      let posY: number;
      if (target === window) {
        posX = clientX;
        posY = clientY;
      } else {
        if (this.canvasRectDirty) {
          const rect = this.canvasEl.getBoundingClientRect();
          this.canvasRectLeft = rect.left;
          this.canvasRectTop = rect.top;
          this.canvasRectDirty = false;
        }
        posX = clientX - this.canvasRectLeft;
        posY = clientY - this.canvasRectTop;
      }
      if (this.retinaActive) {
        posX *= this.pxRatio;
        posY *= this.pxRatio;
      }
      this.mouse.pos_x = posX;
      this.mouse.pos_y = posY;
    };

    const handleInteractiveClick = (evt: Event): void => {
      const e = evt as MouseEvent;
      const selectHook = this.interactionHooks?.onSelect;
      if (selectHook && !isInteractiveDomTarget(e.target)) {
        updatePointerCoords(e.clientX, e.clientY);
        if (this.mouse.pos_x !== null && this.mouse.pos_y !== null) {
          const hitIdx = this.findInteractiveParticle(
            this.mouse.pos_x,
            this.mouse.pos_y,
            CLICK_HIT_RADIUS_CSS * this.pxRatio,
          );
          if (hitIdx !== null) {
            const hit = this.buildHitEvent(hitIdx, e.clientX, e.clientY);
            if (hit) {
              selectHook(hit);
            }
          }
        }
      }

      if (!onclick.enable) return;
      if (this.mouse.pos_x === null || this.mouse.pos_y === null) {
        updatePointerCoords(e.clientX, e.clientY);
      }
      this.mouse.click_pos_x = this.mouse.pos_x;
      this.mouse.click_pos_y = this.mouse.pos_y;
      this.mouse.click_time = performance.now();

      const mode = onclick.mode;
      if (isInModeList("push", mode)) {
        const nb = this.config.interactivity.modes.push.particles_nb;
        if (this.config.particles.move.enable || nb === 1) {
          const pos =
            this.mouse.pos_x !== null && this.mouse.pos_y !== null
              ? { x: this.mouse.pos_x, y: this.mouse.pos_y }
              : undefined;
          this.pushParticles(nb, pos);
        } else if (nb > 1) {
          this.pushParticles(nb);
        }
      }
      if (isInModeList("remove", mode)) {
        this.removeParticles(this.config.interactivity.modes.remove.particles_nb);
      }
      if (isInModeList("bubble", mode)) {
        this.bubbleClicking = true;
        this.bubbleDurationEnd = false;
      }
      if (isInModeList("repulse", mode)) {
        this.repulseState = 1;
        if (this.repulseTimer !== null) {
          clearTimeout(this.repulseTimer);
        }
        this.repulseTimer = window.setTimeout(() => {
          this.repulseState = 2;
          this.repulseTimer = null;
        }, this.config.interactivity.modes.repulse.duration * 1000);
      }
    };

    if (onhover.enable || onclick.enable) {
      if (target !== window) {
        window.addEventListener(
          "scroll",
          () => {
            this.canvasRectDirty = true;
          },
          { capture: true, passive: true, signal },
        );
      }

      target.addEventListener(
        "pointermove",
        (evt) => {
          const e = evt as PointerEvent;
          this.pointerOverInteractiveDom = isInteractiveDomTarget(e.target);
          updatePointerCoords(e.clientX, e.clientY);
          this.mouseStatus = 1;
        },
        { passive: true, signal },
      );

      target.addEventListener(
        "pointerdown",
        (evt) => {
          const e = evt as PointerEvent;
          this.pointerOverInteractiveDom = isInteractiveDomTarget(e.target);
          updatePointerCoords(e.clientX, e.clientY);
          this.mouseStatus = 1;
        },
        { passive: true, signal },
      );

      const clearPointer = (): void => {
        this.mouse.pos_x = null;
        this.mouse.pos_y = null;
        this.mouseStatus = 2;
        this.pointerOverInteractiveDom = false;
      };

      target.addEventListener("pointerleave", clearPointer, { passive: true, signal });
      target.addEventListener("pointercancel", clearPointer, { passive: true, signal });
      target.addEventListener(
        "pointerup",
        (evt) => {
          if ((evt as PointerEvent).pointerType === "touch") {
            clearPointer();
          }
        },
        { passive: true, signal },
      );
    }

    target.addEventListener("click", handleInteractiveClick, { signal });

    if (resize) {
      if (typeof ResizeObserver !== "undefined") {
        this.resizeObserver = new ResizeObserver(() => this.handleResize());
        this.resizeObserver.observe(this.canvasEl);
      }
      window.addEventListener("resize", () => this.handleResize(), { passive: true, signal });
    }

    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) {
          this.stopLoop();
        } else if (!this.destroyed && this.config.particles.move.enable) {
          this.lastTimestamp = 0;
          this.startLoop();
        }
      },
      { signal },
    );
  }

  private evaluateFastPath(): void {
    const p = this.config.particles;
    const ev = this.config.interactivity.events;
    const hoverMode = ev.onhover.mode;
    const clickMode = ev.onclick.mode;

    this.hoverGrab = ev.onhover.enable && isInModeList<HoverMode>("grab", hoverMode);
    this.hoverBubble = ev.onhover.enable && isInModeList<HoverMode>("bubble", hoverMode);
    this.hoverRepulse = ev.onhover.enable && isInModeList<HoverMode>("repulse", hoverMode);
    this.clickBubble = ev.onclick.enable && isInModeList("bubble", clickMode);
    this.clickRepulse = ev.onclick.enable && isInModeList("repulse", clickMode);

    const shapeType = p.shape.type;
    const singleShape = Array.isArray(shapeType)
      ? shapeType.length === 1
        ? shapeType[0]
        : null
      : shapeType;

    this.fastShape = singleShape === "circle" || singleShape === "edge" ? singleShape : null;

    const singleColor =
      typeof p.color.value === "string"
        ? p.color.value !== "random"
        : !Array.isArray(p.color.value);

    let hasHeterogeneousRecords = this.hoveredIndex !== null;
    if (!hasHeterogeneousRecords) {
      for (let i = 0; i < this.records.length; i++) {
        const rec = this.records[i];
        if (rec.preserveColor || rec.payload !== undefined || rec.revealAt !== undefined) {
          hasHeterogeneousRecords = true;
          break;
        }
      }
    }

    this.singleColorNoStroke = singleColor && p.shape.stroke.width <= 0 && !hasHeterogeneousRecords;
    this.constantOpacity = !p.opacity.random && !p.opacity.anim.enable && !hasHeterogeneousRecords;

    const nbSides = p.shape.polygon.nb_sides;
    this.polygonVerts = getPolygonUnitVertices(nbSides, 1);
    this.starVerts = getPolygonUnitVertices(nbSides, 2);
  }

  private syncStaticParams(): void {
    const prm = this.kernel.params;
    const p = this.config.particles;
    const inter = this.config.interactivity;

    prm[PARAM.CANVAS_W] = this.canvasW;
    prm[PARAM.CANVAS_H] = this.canvasH;
    prm[PARAM.MOVE_ENABLE] = p.move.enable ? 1 : 0;
    prm[PARAM.MOVE_SPEED] = p.move.speed;
    prm[PARAM.OUT_BOUNCE] = p.move.out_mode === "bounce" ? 1 : 0;
    prm[PARAM.OPACITY_ANIM] = p.opacity.anim.enable ? 1 : 0;
    prm[PARAM.OPACITY_MAX] = p.opacity.value;
    prm[PARAM.OPACITY_MIN] = p.opacity.anim.opacity_min;
    prm[PARAM.SIZE_ANIM] = p.size.anim.enable ? 1 : 0;
    prm[PARAM.SIZE_MAX] = p.size.value;
    prm[PARAM.SIZE_MIN] = p.size.anim.size_min;
    prm[PARAM.LINK_ENABLE] = p.line_linked.enable ? 1 : 0;
    prm[PARAM.LINK_DIST] = p.line_linked.distance;
    prm[PARAM.LINK_OPACITY] = p.line_linked.opacity;
    prm[PARAM.ATTRACT_ENABLE] = p.move.attract.enable ? 1 : 0;
    prm[PARAM.ATTRACT_RX] = p.move.attract.rotateX;
    prm[PARAM.ATTRACT_RY] = p.move.attract.rotateY;
    prm[PARAM.BOUNCE_ENABLE] = p.move.bounce ? 1 : 0;

    prm[PARAM.HOVER_GRAB] = this.hoverGrab ? 1 : 0;
    prm[PARAM.HOVER_BUBBLE] = this.hoverBubble ? 1 : 0;
    prm[PARAM.HOVER_REPULSE] = this.hoverRepulse ? 1 : 0;
    prm[PARAM.CLICK_BUBBLE] = this.clickBubble ? 1 : 0;
    prm[PARAM.CLICK_REPULSE] = this.clickRepulse ? 1 : 0;

    prm[PARAM.BUBBLE_DIST] = inter.modes.bubble.distance;
    prm[PARAM.BUBBLE_SIZE] = inter.modes.bubble.size;
    prm[PARAM.BUBBLE_OPACITY] = inter.modes.bubble.opacity;
    prm[PARAM.BUBBLE_DURATION] = inter.modes.bubble.duration;

    prm[PARAM.REPULSE_DIST] = inter.modes.repulse.distance;
    prm[PARAM.GRAB_DIST] = inter.modes.grab.distance;
    prm[PARAM.GRAB_OPACITY] = inter.modes.grab.line_linked.opacity;

    prm[PARAM.SIZE_BASE] = p.size.value;
    prm[PARAM.OPACITY_BASE] = p.opacity.value;
    prm[PARAM.MAX_RADIUS] = p.size.value;
  }

  private syncDynamicParams(dtScale: number): void {
    const prm = this.kernel.params;
    let timeSpent = 0;
    if (this.clickBubble && this.bubbleClicking) {
      timeSpent = (performance.now() - this.mouse.click_time) / 1000;
      const dur = this.config.interactivity.modes.bubble.duration;
      if (timeSpent > dur) this.bubbleDurationEnd = true;
      if (timeSpent > dur * 2) {
        this.bubbleClicking = false;
        this.bubbleDurationEnd = false;
        this.kernel.radiusBubble.fill(-1, 0, this.records.length);
        this.kernel.opacityBubble.fill(-1, 0, this.records.length);
      }
    }

    prm[PARAM.COUNT] = this.records.length;
    prm[PARAM.DT_SCALE] = dtScale;
    prm[PARAM.MOUSE_STATUS] = this.mouseStatus;
    prm[PARAM.MOUSE_X] = this.mouse.pos_x ?? -99999;
    prm[PARAM.MOUSE_Y] = this.mouse.pos_y ?? -99999;
    prm[PARAM.CLICK_X] = this.mouse.click_pos_x ?? -99999;
    prm[PARAM.CLICK_Y] = this.mouse.click_pos_y ?? -99999;
    prm[PARAM.BUBBLE_CLICKING] = this.bubbleClicking ? 1 : 0;
    prm[PARAM.BUBBLE_DUR_END] = this.bubbleDurationEnd ? 1 : 0;
    prm[PARAM.BUBBLE_TIME] = timeSpent;
    prm[PARAM.REPULSE_STATE] = this.repulseState;
  }

  private initCanvasAndParticles(): void {
    this.initRetina();
    this.syncCanvasDimensions();
    this.lineColorRgb = hexToRgb(this.config.particles.line_linked.color) ?? {
      r: 255,
      g: 255,
      b: 255,
    };
    const { r, g, b } = this.lineColorRgb;
    this.lineColorStr = `rgb(${r},${g},${b})`;
    this.accentColorStr = this.lineColorStr;
    this.evaluateFastPath();
    this.syncStaticParams();
    this.spawnParticles(this.config.particles.number.value);
    this.densityAutoParticles();
  }

  get pixelRatio(): number {
    return this.pxRatio;
  }

  get canvasWidth(): number {
    return this.canvasW;
  }

  get canvasHeight(): number {
    return this.canvasH;
  }

  onResize(listener: () => void): () => void {
    this.resizeListeners.add(listener);
    return () => {
      this.resizeListeners.delete(listener);
    };
  }

  setPaused(paused: boolean): void {
    if (this.destroyed || this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      this.setPointerCursor(false);
    }
  }

  setInteractionHooks(hooks: ParticleInteractionHooks | null): void {
    if (this.destroyed) return;
    this.interactionHooks = hooks;
    if (!hooks && this.hoveredIndex !== null) {
      if (this.hoveredIndex < this.records.length) {
        releaseHoverHold(this.kernel, this.records[this.hoveredIndex], this.hoveredIndex);
      }
      this.hoveredIndex = null;
      this.setPointerCursor(false);
      this.evaluateFastPath();
    }
  }

  /** Emit portrait or content particles into the existing engine, respecting responsive budgets. */
  emitParticles(
    points: readonly EmittedParticlePoint[],
    options?: EmitParticlesOptions,
  ): EmittedParticleHandle {
    const groupId = options?.groupId ?? points[0]?.groupId ?? "emitted";
    if (this.destroyed || points.length === 0) {
      return { groupId, count: 0, remove: () => {} };
    }

    const cssWidth = this.canvasW / Math.max(1, this.pxRatio);
    const defaultCap =
      cssWidth < 640 ? DEFAULT_MAX_MOBILE_PARTICLES : DEFAULT_MAX_DESKTOP_PARTICLES;
    const maxTotal = Math.max(
      this.records.length,
      options?.maxTotalParticles ?? this.config.max_total_particles ?? defaultCap,
    );
    const budget = Math.max(0, maxTotal - this.records.length);
    const chosen = subsampleEmittedPoints(points, budget);
    if (chosen.length === 0) {
      return { groupId, count: 0, remove: () => this.removeGroup(groupId) };
    }

    this.kernel.ensureCapacity(this.records.length + chosen.length, this.records.length);
    const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();

    for (let i = 0; i < chosen.length; i++) {
      const idx = this.records.length;
      const rec = createEmittedParticleSlot(
        idx,
        this.kernel,
        this.config,
        this.canvasW,
        this.canvasH,
        this.pxRatio,
        chosen[i],
        nowMs,
        groupId,
      );
      this.records.push(rec);
    }

    this.evaluateFastPath();
    if (!this.config.particles.move.enable) {
      this.drawFrame(0);
    }

    return {
      groupId,
      count: chosen.length,
      remove: () => this.removeGroup(groupId),
    };
  }

  /** Remove all particles belonging to `groupId` while compacting surviving slots in place. */
  removeGroup(groupId: string): void {
    if (this.destroyed || this.records.length === 0) return;

    let writeIdx = 0;
    let nextHover: number | null = null;
    for (let readIdx = 0; readIdx < this.records.length; readIdx++) {
      const rec = this.records[readIdx];
      if (rec.groupId === groupId) {
        if (this.hoveredIndex === readIdx) {
          this.setPointerCursor(false);
        }
        continue;
      }
      if (writeIdx !== readIdx) {
        copyKernelSlot(this.kernel, readIdx, writeIdx);
        rec.index = writeIdx;
        this.records[writeIdx] = rec;
      }
      if (this.hoveredIndex === readIdx) {
        nextHover = writeIdx;
      }
      writeIdx++;
    }

    if (writeIdx === this.records.length) return;
    this.records.length = writeIdx;
    this.hoveredIndex = nextHover;
    this.evaluateFastPath();
    if (!this.config.particles.move.enable) {
      this.drawFrame(0);
    }
  }

  private removeAmbientParticles(): void {
    let writeIdx = 0;
    let nextHover: number | null = null;
    for (let readIdx = 0; readIdx < this.records.length; readIdx++) {
      const rec = this.records[readIdx];
      if (!rec.groupId && !rec.payload) continue;
      if (writeIdx !== readIdx) {
        copyKernelSlot(this.kernel, readIdx, writeIdx);
        rec.index = writeIdx;
        this.records[writeIdx] = rec;
      }
      if (this.hoveredIndex === readIdx) {
        nextHover = writeIdx;
      }
      writeIdx++;
    }
    this.records.length = writeIdx;
    this.hoveredIndex = nextHover;
  }

  private spawnParticles(count: number, pos?: Position): void {
    const countToAdd = Math.max(0, Math.floor(count));
    if (countToAdd === 0) return;

    this.kernel.ensureCapacity(this.records.length + countToAdd, this.records.length);
    const tpl = createSpawnTemplate(this.config);
    const createSvgCb =
      this.imgType === "svg" ? (r: ParticleRecord) => this.createSvgImg(r) : undefined;

    for (let i = 0; i < countToAdd; i++) {
      const idx = this.records.length;
      const rec = createParticleSlot(
        idx,
        this.kernel,
        this.config,
        this.canvasW,
        this.canvasH,
        pos,
        createSvgCb,
        tpl,
      );
      this.records.push(rec);
    }
  }

  densityAutoParticles(): void {
    if (this.destroyed || !this.config.particles.number.density.enable) return;
    let area = (this.canvasEl.width * this.canvasEl.height) / 1000;
    if (this.retinaActive) {
      area = area / (this.pxRatio * 2);
    }
    const target = Math.max(
      0,
      Math.round(
        (area * this.config.particles.number.value) /
          this.config.particles.number.density.value_area,
      ),
    );
    let ambientCount = 0;
    for (let i = 0; i < this.records.length; i++) {
      if (!this.records[i].groupId && !this.records[i].payload) {
        ambientCount++;
      }
    }
    const diff = ambientCount - target;
    if (diff < 0) {
      this.pushParticles(Math.abs(diff));
    } else if (diff > 0) {
      this.removeParticles(diff);
    }
  }

  pushParticles(nb: number, pos?: Position): void {
    if (this.destroyed) return;
    const countToAdd = Math.max(0, Math.floor(nb));
    if (countToAdd === 0) return;

    this.spawnParticles(countToAdd, pos);
    if (!this.config.particles.move.enable) {
      this.drawFrame(0);
    }
  }

  removeParticles(nb: number): void {
    if (this.destroyed) return;
    let toRemove = Math.max(0, Math.floor(nb));
    if (toRemove === 0 || this.records.length === 0) return;

    // Remove only ambient slots from the tail so emitted/payload particles survive resizes
    const keepMask = new Uint8Array(this.records.length);
    keepMask.fill(1);
    for (let i = this.records.length - 1; i >= 0 && toRemove > 0; i--) {
      const rec = this.records[i];
      if (!rec.groupId && !rec.payload) {
        keepMask[i] = 0;
        toRemove--;
      }
    }

    let writeIdx = 0;
    let nextHover: number | null = null;
    for (let readIdx = 0; readIdx < this.records.length; readIdx++) {
      if (keepMask[readIdx] === 0) continue;
      const rec = this.records[readIdx];
      if (writeIdx !== readIdx) {
        copyKernelSlot(this.kernel, readIdx, writeIdx);
        rec.index = writeIdx;
        this.records[writeIdx] = rec;
      }
      if (this.hoveredIndex === readIdx) {
        nextHover = writeIdx;
      }
      writeIdx++;
    }

    this.records.length = writeIdx;
    this.hoveredIndex = nextHover;
    if (!this.config.particles.move.enable) {
      this.drawFrame(0);
    }
  }

  /** Update particle and link colors/opacities live without resetting particle positions. */
  setColors(
    particleColor: ParticleColorValue,
    lineColor: string,
    particleOpacity?: number,
    lineOpacity?: number,
    grabOpacity?: number,
    accentColor?: string,
  ): void {
    if (this.destroyed) return;
    this.config.particles.color.value = particleColor;
    this.config.particles.line_linked.color = lineColor;
    if (particleOpacity !== undefined) {
      this.config.particles.opacity.value = particleOpacity;
      this.kernel.params[PARAM.OPACITY_MAX] = particleOpacity;
      this.kernel.params[PARAM.OPACITY_BASE] = particleOpacity;
    }
    if (lineOpacity !== undefined) {
      this.config.particles.line_linked.opacity = lineOpacity;
      this.kernel.params[PARAM.LINK_OPACITY] = lineOpacity;
    }
    if (grabOpacity !== undefined) {
      this.config.interactivity.modes.grab.line_linked.opacity = grabOpacity;
      this.kernel.params[PARAM.GRAB_OPACITY] = grabOpacity;
    }

    this.lineColorRgb = hexToRgb(lineColor) ?? { r: 255, g: 255, b: 255 };
    const { r, g, b } = this.lineColorRgb;
    this.lineColorStr = `rgb(${r},${g},${b})`;
    if (accentColor) {
      const accentRgb = hexToRgb(accentColor);
      this.accentColorStr = accentRgb
        ? `rgb(${accentRgb.r},${accentRgb.g},${accentRgb.b})`
        : accentColor;
    } else {
      this.accentColorStr = this.lineColorStr;
    }
    this.evaluateFastPath();

    const isDynamic = Array.isArray(particleColor) || particleColor === "random";
    const fixed = isDynamic ? null : resolveColorState(particleColor);
    for (let i = 0; i < this.records.length; i++) {
      const rec = this.records[i];
      if (rec.preserveColor) continue;
      const resolved = fixed ?? resolveColorState(particleColor);
      rec.color = resolved.color;
      rec.fillStyleStr = resolved.fillStyleStr;
      if (particleOpacity !== undefined && !this.config.particles.opacity.random) {
        this.kernel.opacity[i] = particleOpacity;
      }
    }

    if (!this.config.particles.move.enable) {
      this.drawFrame(0);
    }
  }

  private drawGrabLines(
    ctx: CanvasRenderingContext2D,
    grabCount: number,
    x: Float32Array,
    y: Float32Array,
    mx: number,
    my: number,
  ): void {
    const grabIdx = this.kernel.grabIdx;
    const grabAlpha = this.kernel.grabAlpha;

    if (grabCount === 1) {
      const idx = grabIdx[0];
      ctx.globalAlpha = grabAlpha[0];
      ctx.beginPath();
      ctx.moveTo(x[idx], y[idx]);
      ctx.lineTo(mx, my);
      ctx.stroke();
      return;
    }

    if (this.grabNext.length < grabCount) {
      this.grabNext = new Int32Array(Math.max(grabCount, this.kernel.maxParticles));
    }

    const head = this.grabBucketHead;
    const counts = this.grabBucketCount;
    const alphas = this.grabBucketAlpha;
    const next = this.grabNext;
    head.fill(-1);
    counts.fill(0);
    alphas.fill(0);

    const grabOpacity = this.config.interactivity.modes.grab.line_linked.opacity;
    const invGrabOpacity = grabOpacity > 0 ? 1 / grabOpacity : 0;
    const maxBucket = ALPHA_BUCKETS - 1;

    for (let k = 0; k < grabCount; k++) {
      const a = grabAlpha[k];
      let b = (a * invGrabOpacity * maxBucket + 0.5) | 0;
      if (b < 0) b = 0;
      else if (b > maxBucket) b = maxBucket;
      next[k] = head[b];
      head[b] = k;
      counts[b]++;
      alphas[b] += a;
    }

    for (let bucket = 0; bucket < ALPHA_BUCKETS; bucket++) {
      const cnt = counts[bucket];
      if (cnt === 0) continue;

      ctx.globalAlpha = alphas[bucket] / cnt;
      ctx.beginPath();
      let k = head[bucket];
      while (k !== -1) {
        const idx = grabIdx[k];
        ctx.moveTo(x[idx], y[idx]);
        ctx.lineTo(mx, my);
        k = next[k];
      }
      ctx.stroke();
    }
  }

  private drawUniformFastParticles(
    ctx: CanvasRenderingContext2D,
    count: number,
    shape: "circle" | "edge",
    fillStyleStr: string,
    alpha: number,
    x: Float32Array,
    y: Float32Array,
    radii: Float32Array,
  ): void {
    if (alpha <= 0) return;
    ctx.fillStyle = fillStyleStr;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    if (shape === "circle") {
      for (let i = 0; i < count; i++) {
        const r = radii[i];
        if (r <= 0) continue;
        const px = x[i];
        const py = y[i];
        ctx.moveTo(px + r, py);
        ctx.arc(px, py, r, 0, TWO_PI, false);
      }
    } else {
      for (let i = 0; i < count; i++) {
        const r = radii[i];
        if (r <= 0) continue;
        ctx.rect(x[i] - r, y[i] - r, r * 2, r * 2);
      }
    }
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  private drawBucketedSingleColorParticles(
    ctx: CanvasRenderingContext2D,
    count: number,
    shape: "circle" | "edge",
    fillStyleStr: string,
    x: Float32Array,
    y: Float32Array,
    radii: Float32Array,
    radiiBubble: Float32Array,
    opacities: Float32Array,
    opacitiesBubble: Float32Array,
  ): void {
    if (this.pBucketNext.length < count) {
      this.pBucketNext = new Int32Array(Math.max(count, this.kernel.maxParticles));
    }

    const head = this.pBucketHead;
    const counts = this.pBucketCount;
    const alphas = this.pBucketAlpha;
    const next = this.pBucketNext;
    head.fill(-1);
    counts.fill(0);
    alphas.fill(0);

    const maxBucket = PARTICLE_ALPHA_BUCKETS - 1;
    for (let i = 0; i < count; i++) {
      const r = radiiBubble[i] >= 0 ? radiiBubble[i] : radii[i];
      if (r <= 0) continue;
      const a = opacitiesBubble[i] >= 0 ? opacitiesBubble[i] : opacities[i];
      if (a <= 0) continue;

      let b = (a * maxBucket + 0.5) | 0;
      if (b < 0) b = 0;
      else if (b > maxBucket) b = maxBucket;
      next[i] = head[b];
      head[b] = i;
      counts[b]++;
      alphas[b] += a;
    }

    ctx.fillStyle = fillStyleStr;
    for (let bucket = 0; bucket < PARTICLE_ALPHA_BUCKETS; bucket++) {
      const cnt = counts[bucket];
      if (cnt === 0) continue;

      ctx.globalAlpha = alphas[bucket] / cnt;
      ctx.beginPath();
      let i = head[bucket];
      if (shape === "circle") {
        while (i !== -1) {
          const r = radiiBubble[i] >= 0 ? radiiBubble[i] : radii[i];
          const px = x[i];
          const py = y[i];
          ctx.moveTo(px + r, py);
          ctx.arc(px, py, r, 0, TWO_PI, false);
          i = next[i];
        }
      } else {
        while (i !== -1) {
          const r = radiiBubble[i] >= 0 ? radiiBubble[i] : radii[i];
          ctx.rect(x[i] - r, y[i] - r, r * 2, r * 2);
          i = next[i];
        }
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private isFinePointer(): boolean {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return true;
    }
    return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  }

  private isReducedMotion(): boolean {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return false;
    }
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  private setPointerCursor(active: boolean): void {
    if (this.cursorPointerActive === active) return;
    this.cursorPointerActive = active;
    if (typeof document !== "undefined" && document.body?.style) {
      document.body.style.cursor = active ? "pointer" : "";
    }
  }

  private findInteractiveParticle(mx: number, my: number, hitRadiusPx: number): number | null {
    const x = this.kernel.x;
    const y = this.kernel.y;
    const radii = this.kernel.radius;
    const radiiBubble = this.kernel.radiusBubble;
    const opacities = this.kernel.opacity;
    const baseSq = hitRadiusPx * hitRadiusPx;
    let bestIdx: number | null = null;
    let bestDistSq = Infinity;

    for (let i = 0; i < this.records.length; i++) {
      const rec = this.records[i];
      if (!rec.payload || rec.revealAt !== undefined || opacities[i] <= 0.02) continue;
      const r = radiiBubble[i] >= 0 ? radiiBubble[i] : radii[i];
      const maxDistSq = Math.max(baseSq, r * r * 9);
      const dx = x[i] - mx;
      const dy = y[i] - my;
      const d2 = dx * dx + dy * dy;
      if (d2 <= maxDistSq && d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  private buildHitEvent(
    idx: number,
    fallbackClientX?: number,
    fallbackClientY?: number,
  ): ParticleHitEvent | null {
    const rec = this.records[idx];
    if (!rec?.payload) return null;
    const r =
      this.kernel.radiusBubble[idx] >= 0 ? this.kernel.radiusBubble[idx] : this.kernel.radius[idx];
    const ratio = Math.max(1, this.pxRatio);
    let clientX = fallbackClientX;
    let clientY = fallbackClientY;
    if (clientX === undefined || clientY === undefined) {
      if (this.config.interactivity.detect_on === "window") {
        clientX = this.kernel.x[idx] / ratio;
        clientY = this.kernel.y[idx] / ratio;
      } else {
        if (this.canvasRectDirty && typeof this.canvasEl.getBoundingClientRect === "function") {
          const rect = this.canvasEl.getBoundingClientRect();
          this.canvasRectLeft = rect.left;
          this.canvasRectTop = rect.top;
          this.canvasRectDirty = false;
        }
        clientX = this.canvasRectLeft + this.kernel.x[idx] / ratio;
        clientY = this.canvasRectTop + this.kernel.y[idx] / ratio;
      }
    }
    return {
      index: idx,
      payload: rec.payload,
      clientX,
      clientY,
      radiusCss: r / ratio,
      color: rec.fillStyleStr,
    };
  }

  private updateWaveReveals(nowMs: number): void {
    let anyPending = false;
    for (let i = 0; i < this.records.length; i++) {
      const rec = this.records[i];
      if (rec.revealAt === undefined) continue;
      const elapsed = nowMs - rec.revealAt;
      const targetOpacity = rec.targetOpacity ?? this.config.particles.opacity.value;
      if (elapsed < 0) {
        anyPending = true;
        this.kernel.opacity[i] = 0;
      } else if (elapsed < WAVE_FADE_MS) {
        anyPending = true;
        this.kernel.opacity[i] = targetOpacity * (elapsed / WAVE_FADE_MS);
      } else {
        this.kernel.opacity[i] = targetOpacity;
        rec.revealAt = undefined;
      }
    }
    if (!anyPending) {
      this.evaluateFastPath();
    }
  }

  private updateInteractiveHover(dtScale: number): void {
    const canHover =
      this.interactionHooks !== null &&
      !this.paused &&
      !this.pointerOverInteractiveDom &&
      this.mouseStatus === 1 &&
      this.mouse.pos_x !== null &&
      this.mouse.pos_y !== null &&
      this.isFinePointer();

    const nextHover = canHover
      ? this.findInteractiveParticle(
          this.mouse.pos_x!,
          this.mouse.pos_y!,
          HOVER_HIT_RADIUS_CSS * this.pxRatio,
        )
      : null;

    if (nextHover !== this.hoveredIndex) {
      if (this.hoveredIndex !== null && this.hoveredIndex < this.records.length) {
        releaseHoverHold(this.kernel, this.records[this.hoveredIndex], this.hoveredIndex);
      }
      this.hoveredIndex = nextHover;
      this.setPointerCursor(nextHover !== null);
      this.evaluateFastPath();
      if (this.interactionHooks?.onHover) {
        this.interactionHooks.onHover(nextHover !== null ? this.buildHitEvent(nextHover) : null);
      }
    }

    if (
      this.hoveredIndex !== null &&
      this.hoveredIndex < this.records.length &&
      !this.isReducedMotion() &&
      this.mouse.pos_x !== null &&
      this.mouse.pos_y !== null &&
      !this.paused
    ) {
      stepHoverHold(
        this.kernel,
        this.records[this.hoveredIndex],
        this.hoveredIndex,
        this.mouse.pos_x,
        this.mouse.pos_y,
        this.pxRatio,
        dtScale,
      );
    }
  }

  /** Advance physics by one frame and render onto the canvas. */
  stepFrame(dtScale = 1): void {
    if (this.destroyed) return;
    this.drawFrame(dtScale);
  }

  private drawFrame(dtScale: number): void {
    const ctx = this.ctx;
    const count = this.records.length;
    ctx.clearRect(0, 0, this.canvasW, this.canvasH);
    if (count === 0) return;

    const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
    this.updateWaveReveals(nowMs);
    this.updateInteractiveHover(dtScale);

    this.syncDynamicParams(this.paused ? 0 : dtScale);
    if (this.paused) {
      this.kernel.params[PARAM.MOVE_ENABLE] = 0;
    } else {
      this.kernel.params[PARAM.MOVE_ENABLE] = this.config.particles.move.enable ? 1 : 0;
    }
    this.kernel.step();

    if (this.repulseState === 2) {
      this.repulseState = 0;
    }
    if (this.mouseStatus === 2) {
      this.mouseStatus = 0;
    }

    const x = this.kernel.x;
    const y = this.kernel.y;
    const radii = this.kernel.radius;
    const radiiBubble = this.kernel.radiusBubble;
    const opacities = this.kernel.opacity;
    const opacitiesBubble = this.kernel.opacityBubble;

    // 1) Batched linked lines + grab lines (zero per-frame strokeStyle string allocation)
    const linkCount = this.kernel.getLinkCount();
    const grabCount = this.kernel.getGrabCount();
    const hasGrab = grabCount > 0 && this.mouse.pos_x !== null && this.mouse.pos_y !== null;

    if (linkCount > 0 || hasGrab) {
      ctx.lineWidth = this.config.particles.line_linked.width;
      ctx.strokeStyle = this.lineColorStr;

      if (linkCount > 0) {
        const bucketHead = this.kernel.bucketHead;
        const bucketCount = this.kernel.bucketCount;
        const bucketAlpha = this.kernel.bucketAlpha;
        const linkA = this.kernel.linkA;
        const linkB = this.kernel.linkB;
        const linkNext = this.kernel.linkNext;

        for (let bucket = 0; bucket < ALPHA_BUCKETS; bucket++) {
          const cnt = bucketCount[bucket];
          if (cnt === 0) continue;

          ctx.globalAlpha = bucketAlpha[bucket] / cnt;
          ctx.beginPath();

          let idx = bucketHead[bucket];
          while (idx !== -1) {
            const a = linkA[idx];
            const bIdx = linkB[idx];
            ctx.moveTo(x[a], y[a]);
            ctx.lineTo(x[bIdx], y[bIdx]);
            idx = linkNext[idx];
          }
          ctx.stroke();
        }
      }

      if (hasGrab) {
        this.drawGrabLines(ctx, grabCount, x, y, this.mouse.pos_x!, this.mouse.pos_y!);
      }
    }

    // 2) Particles
    const bubbleActive =
      (this.hoverBubble && this.mouseStatus === 1) || (this.clickBubble && this.bubbleClicking);

    if (this.fastShape !== null && this.singleColorNoStroke) {
      const fillStr = this.records[0].fillStyleStr;
      if (this.constantOpacity && !bubbleActive) {
        this.drawUniformFastParticles(
          ctx,
          count,
          this.fastShape,
          fillStr,
          opacities[0],
          x,
          y,
          radii,
        );
        return;
      }

      this.drawBucketedSingleColorParticles(
        ctx,
        count,
        this.fastShape,
        fillStr,
        x,
        y,
        radii,
        radiiBubble,
        opacities,
        opacitiesBubble,
      );
      return;
    }

    const strokeWidth = this.config.particles.shape.stroke.width;
    const strokeColor = this.config.particles.shape.stroke.color;
    const nbSides = this.config.particles.shape.polygon.nb_sides;
    const polyVerts = this.polygonVerts ?? getPolygonUnitVertices(nbSides, 1);
    const starVerts = this.starVerts ?? getPolygonUnitVertices(nbSides, 2);
    const hasStroke = strokeWidth > 0;

    let lastFill = "";
    let lastAlpha = -1;
    let pathOpen = false;

    if (hasStroke) {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = strokeWidth;
    }

    for (let i = 0; i < count; i++) {
      const rec = this.records[i];
      const radius = radiiBubble[i] >= 0 ? radiiBubble[i] : radii[i];
      const alpha = opacitiesBubble[i] >= 0 ? opacitiesBubble[i] : opacities[i];
      if (radius <= 0 || alpha <= 0) continue;

      const px = x[i];
      const py = y[i];

      if (rec.shape === "image") {
        if (pathOpen) {
          ctx.fill();
          pathOpen = false;
        }
        const imgObj = this.imgType === "svg" ? rec.img?.obj : this.imgObj;
        if (imgObj && rec.img) {
          if (alpha !== lastAlpha) {
            ctx.globalAlpha = alpha;
            lastAlpha = alpha;
          }
          ctx.drawImage(imgObj, px - radius, py - radius, radius * 2, (radius * 2) / rec.img.ratio);
        }
        continue;
      }

      const stateChanged = rec.fillStyleStr !== lastFill || alpha !== lastAlpha;
      if (hasStroke || stateChanged) {
        if (pathOpen) {
          ctx.fill();
          pathOpen = false;
        }
        if (rec.fillStyleStr !== lastFill) {
          ctx.fillStyle = rec.fillStyleStr;
          lastFill = rec.fillStyleStr;
        }
        if (alpha !== lastAlpha) {
          ctx.globalAlpha = alpha;
          lastAlpha = alpha;
        }
      }

      if (!pathOpen) {
        ctx.beginPath();
        pathOpen = true;
      }

      switch (rec.shape) {
        case "circle":
          ctx.moveTo(px + radius, py);
          ctx.arc(px, py, radius, 0, TWO_PI, false);
          break;
        case "edge":
          ctx.rect(px - radius, py - radius, radius * 2, radius * 2);
          break;
        case "triangle":
          appendPolygonSubpath(
            ctx,
            px - radius,
            py + radius / 1.66,
            radius * 2,
            this.triangleVerts,
          );
          ctx.closePath();
          break;
        case "polygon":
          appendPolygonSubpath(
            ctx,
            px - radius / (nbSides / 3.5),
            py - radius / (2.66 / 3.5),
            (radius * 2.66) / (nbSides / 3),
            polyVerts,
          );
          ctx.closePath();
          break;
        case "star":
          appendPolygonSubpath(
            ctx,
            px - (radius * 2) / (nbSides / 4),
            py - radius / ((2 * 2.66) / 3.5),
            (radius * 2 * 2.66) / (nbSides / 3),
            starVerts,
          );
          ctx.closePath();
          break;
      }

      if (hasStroke) {
        ctx.stroke();
        ctx.fill();
        pathOpen = false;
      }
    }

    if (pathOpen) {
      ctx.fill();
    }

    if (this.hoveredIndex !== null && this.hoveredIndex < count) {
      const hIdx = this.hoveredIndex;
      const hr = radiiBubble[hIdx] >= 0 ? radiiBubble[hIdx] : radii[hIdx];
      if (hr > 0) {
        ctx.save();
        ctx.strokeStyle = this.accentColorStr;
        ctx.lineWidth = 1.5 * this.pxRatio;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.arc(x[hIdx], y[hIdx], hr + 4 * this.pxRatio, 0, TWO_PI, false);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.globalAlpha = 1;
  }

  private loop = (timestamp: number): void => {
    if (this.destroyed) return;

    if (this.lastTimestamp === 0) {
      this.lastTimestamp = timestamp;
    }
    const elapsed = Math.min(Math.max(timestamp - this.lastTimestamp, 0), MAX_DT_MS);
    this.lastTimestamp = timestamp;
    const dtScale = elapsed > 0 ? elapsed / TARGET_FRAME_MS : 1;

    if (this.config.particles.shape.type === "image") {
      const ready =
        this.imgType === "svg"
          ? this.countSvg >= this.config.particles.number.value
          : this.imgObj !== undefined;
      if (ready) {
        this.drawFrame(dtScale);
      } else if (this.imgError) {
        this.stopLoop();
        return;
      }
    } else {
      this.drawFrame(dtScale);
    }

    if (!this.config.particles.move.enable) {
      this.stopLoop();
      return;
    }

    this.animFrameId = requestAnimationFrame(this.loop);
  };

  private startLoop(): void {
    if (this.animFrameId !== null || this.destroyed) return;
    this.animFrameId = requestAnimationFrame(this.loop);
  }

  private stopLoop(): void {
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
  }

  private createSvgImg(record: ParticleRecord): void {
    if (this.destroyed || !this.sourceSvg || !record.img) return;
    const opacity = this.kernel.opacity[record.index];
    const colorValue = record.color.rgb
      ? `rgba(${record.color.rgb.r},${record.color.rgb.g},${record.color.rgb.b},${opacity})`
      : record.color.hsl
        ? `hsla(${record.color.hsl.h},${record.color.hsl.s}%,${record.color.hsl.l}%,${opacity})`
        : "#ffffff";

    const coloredSvg = this.sourceSvg.replace(/#([0-9A-F]{3,6})/gi, colorValue);
    const svgBlob = new Blob([coloredSvg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    this.pendingObjectUrls.add(url);
    this.pendingImages.add(img);

    const releasePending = (): void => {
      if (this.pendingObjectUrls.delete(url)) {
        URL.revokeObjectURL(url);
      }
      this.pendingImages.delete(img);
    };

    const signal = this.abortController.signal;
    img.addEventListener(
      "load",
      () => {
        releasePending();
        if (this.destroyed) return;
        if (record.img) {
          record.img.obj = img;
        }
        this.countSvg++;
      },
      { once: true, signal },
    );
    img.addEventListener(
      "error",
      () => {
        releasePending();
      },
      { once: true, signal },
    );
    img.src = url;
  }

  private loadImageAndStart(): void {
    const src = this.config.particles.shape.image.src;
    this.imgError = false;
    if (!src) {
      this.imgError = true;
      return;
    }

    const signal = this.abortController.signal;

    if (this.imgType === "svg") {
      fetch(src, { signal })
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.text();
        })
        .then((svgText) => {
          if (this.destroyed) return;
          this.sourceSvg = svgText;
          this.initCanvasAndParticles();
          this.startLoop();
        })
        .catch(() => {
          if (!this.destroyed) {
            this.imgError = true;
          }
        });
    } else {
      const img = new Image();
      this.pendingImages.add(img);
      img.addEventListener(
        "load",
        () => {
          this.pendingImages.delete(img);
          if (this.destroyed) return;
          this.imgObj = img;
          this.initCanvasAndParticles();
          this.startLoop();
        },
        { once: true, signal },
      );
      img.addEventListener(
        "error",
        () => {
          this.pendingImages.delete(img);
          if (!this.destroyed) {
            this.imgError = true;
          }
        },
        { once: true, signal },
      );
      img.src = src;
    }
  }

  private start(): void {
    if (isInModeList("image", this.config.particles.shape.type)) {
      const src = this.config.particles.shape.image.src;
      this.imgType = src.slice(Math.max(0, src.length - 3)).toLowerCase();
      this.loadImageAndStart();
    } else {
      this.initCanvasAndParticles();
      this.startLoop();
    }
  }

  get isDestroyed(): boolean {
    return this.destroyed;
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.stopLoop();
    if (this.resizeRafId !== null) {
      cancelAnimationFrame(this.resizeRafId);
      this.resizeRafId = null;
    }
    if (this.repulseTimer !== null) {
      clearTimeout(this.repulseTimer);
      this.repulseTimer = null;
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.abortController.abort();

    for (const img of this.pendingImages) {
      img.src = "";
    }
    this.pendingImages.clear();
    for (const url of this.pendingObjectUrls) {
      URL.revokeObjectURL(url);
    }
    this.pendingObjectUrls.clear();

    this.setPointerCursor(false);
    this.interactionHooks = null;
    this.hoveredIndex = null;
    this.resizeListeners.clear();
    this.records.length = 0;
    this.imgObj = undefined;
    this.sourceSvg = undefined;
    this.polygonVerts = null;
    this.starVerts = null;
    this.grabNext = new Int32Array(0);
    this.pBucketNext = new Int32Array(0);
    this.kernel.dispose();
    this.canvasEl.width = 0;
    this.canvasEl.height = 0;
    this.canvasEl.remove();

    const onDestroy = this.onDestroyCallback;
    this.onDestroyCallback = undefined;
    onDestroy?.();
  }
}
