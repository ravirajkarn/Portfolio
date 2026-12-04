import { decodeWasmBytes } from "./wasm/particles-bytes.ts";

export const ALPHA_BUCKETS = 16;

export const PARAM = {
  COUNT: 0,
  CANVAS_W: 1,
  CANVAS_H: 2,
  DT_SCALE: 3,
  MOVE_ENABLE: 4,
  MOVE_SPEED: 5,
  OUT_BOUNCE: 6,
  OPACITY_ANIM: 7,
  OPACITY_MAX: 8,
  OPACITY_MIN: 9,
  SIZE_ANIM: 10,
  SIZE_MAX: 11,
  SIZE_MIN: 12,
  LINK_ENABLE: 13,
  LINK_DIST: 14,
  LINK_OPACITY: 15,
  ATTRACT_ENABLE: 16,
  ATTRACT_RX: 17,
  ATTRACT_RY: 18,
  BOUNCE_ENABLE: 19,
  HOVER_GRAB: 20,
  HOVER_BUBBLE: 21,
  HOVER_REPULSE: 22,
  CLICK_BUBBLE: 23,
  CLICK_REPULSE: 24,
  MOUSE_STATUS: 25,
  MOUSE_X: 26,
  MOUSE_Y: 27,
  CLICK_X: 28,
  CLICK_Y: 29,
  BUBBLE_DIST: 30,
  BUBBLE_SIZE: 31,
  BUBBLE_OPACITY: 32,
  BUBBLE_DURATION: 33,
  BUBBLE_CLICKING: 34,
  BUBBLE_DUR_END: 35,
  BUBBLE_TIME: 36,
  REPULSE_DIST: 37,
  REPULSE_STATE: 38,
  GRAB_DIST: 39,
  GRAB_OPACITY: 40,
  SIZE_BASE: 41,
  OPACITY_BASE: 42,
  MAX_RADIUS: 43,
} as const;

interface WasmExports {
  memory: WebAssembly.Memory;
  seed_rng: (s: number) => void;
  init_buffers: (maxParticles: number, maxLinks: number) => number;
  resolve_overlap: (
    idx: number,
    w: number,
    h: number,
    hasPos: number,
    px: number,
    py: number,
  ) => void;
  step: () => void;
  get_link_count: () => number;
  get_grab_count: () => number;
  ptr_x: () => number;
  ptr_y: () => number;
  ptr_vx: () => number;
  ptr_vy: () => number;
  ptr_vx_i: () => number;
  ptr_vy_i: () => number;
  ptr_radius: () => number;
  ptr_radius_bubble: () => number;
  ptr_vs: () => number;
  ptr_opacity: () => number;
  ptr_opacity_bubble: () => number;
  ptr_vo: () => number;
  ptr_flags: () => number;
  ptr_bucket_head: () => number;
  ptr_bucket_count: () => number;
  ptr_bucket_alpha: () => number;
  ptr_link_a: () => number;
  ptr_link_b: () => number;
  ptr_link_next: () => number;
  ptr_grab_idx: () => number;
  ptr_grab_alpha: () => number;
  ptr_params: () => number;
}

let compiledModulePromise: Promise<WebAssembly.Module> | null = null;

function getCompiledModule(): Promise<WebAssembly.Module> {
  if (!compiledModulePromise) {
    compiledModulePromise = WebAssembly.compile(decodeWasmBytes());
  }
  return compiledModulePromise;
}

const EMPTY_F32 = new Float32Array(0);
const EMPTY_I32 = new Int32Array(0);
const EMPTY_U16 = new Uint16Array(0);
const EMPTY_U8 = new Uint8Array(0);

export class WasmKernel {
  private exports: WasmExports | null;
  maxParticles: number;
  private maxLinks: number;
  private disposed = false;

  x!: Float32Array;
  y!: Float32Array;
  vx!: Float32Array;
  vy!: Float32Array;
  vxI!: Float32Array;
  vyI!: Float32Array;
  radius!: Float32Array;
  radiusBubble!: Float32Array;
  vs!: Float32Array;
  opacity!: Float32Array;
  opacityBubble!: Float32Array;
  vo!: Float32Array;
  flags!: Uint8Array;

  bucketHead!: Int32Array;
  bucketCount!: Int32Array;
  bucketAlpha!: Float32Array;
  linkA!: Uint16Array;
  linkB!: Uint16Array;
  linkNext!: Int32Array;
  grabIdx!: Uint16Array;
  grabAlpha!: Float32Array;
  params!: Float32Array;

  private constructor(exports: WasmExports, maxParticles: number, maxLinks: number) {
    this.exports = exports;
    this.maxParticles = maxParticles;
    this.maxLinks = maxLinks;
    this.exports.seed_rng((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
    this.allocate(maxParticles, maxLinks);
  }

  static async create(initialMaxParticles = 512): Promise<WasmKernel> {
    const mod = await getCompiledModule();
    const instance = await WebAssembly.instantiate(mod, {});
    const exports = instance.exports as unknown as WasmExports;
    const cap = Math.max(initialMaxParticles, 256);
    const links = Math.min(cap * 24, 65536);
    return new WasmKernel(exports, cap, links);
  }

  private allocate(maxParticles: number, maxLinks: number): void {
    if (!this.exports) return;
    const endPtr = this.exports.init_buffers(maxParticles, maxLinks);
    if (endPtr === 0) {
      throw new Error("particles-wasm: failed to grow WebAssembly memory");
    }
    this.maxParticles = maxParticles;
    this.maxLinks = maxLinks;
    this.bindViews();
  }

  private bindViews(): void {
    const ex = this.exports;
    if (!ex) return;
    const buf = ex.memory.buffer;
    const mp = this.maxParticles;
    const ml = this.maxLinks;

    this.x = new Float32Array(buf, ex.ptr_x(), mp);
    this.y = new Float32Array(buf, ex.ptr_y(), mp);
    this.vx = new Float32Array(buf, ex.ptr_vx(), mp);
    this.vy = new Float32Array(buf, ex.ptr_vy(), mp);
    this.vxI = new Float32Array(buf, ex.ptr_vx_i(), mp);
    this.vyI = new Float32Array(buf, ex.ptr_vy_i(), mp);
    this.radius = new Float32Array(buf, ex.ptr_radius(), mp);
    this.radiusBubble = new Float32Array(buf, ex.ptr_radius_bubble(), mp);
    this.vs = new Float32Array(buf, ex.ptr_vs(), mp);
    this.opacity = new Float32Array(buf, ex.ptr_opacity(), mp);
    this.opacityBubble = new Float32Array(buf, ex.ptr_opacity_bubble(), mp);
    this.vo = new Float32Array(buf, ex.ptr_vo(), mp);
    this.flags = new Uint8Array(buf, ex.ptr_flags(), mp);

    this.bucketHead = new Int32Array(buf, ex.ptr_bucket_head(), ALPHA_BUCKETS);
    this.bucketCount = new Int32Array(buf, ex.ptr_bucket_count(), ALPHA_BUCKETS);
    this.bucketAlpha = new Float32Array(buf, ex.ptr_bucket_alpha(), ALPHA_BUCKETS);
    this.linkA = new Uint16Array(buf, ex.ptr_link_a(), ml);
    this.linkB = new Uint16Array(buf, ex.ptr_link_b(), ml);
    this.linkNext = new Int32Array(buf, ex.ptr_link_next(), ml);
    this.grabIdx = new Uint16Array(buf, ex.ptr_grab_idx(), mp);
    this.grabAlpha = new Float32Array(buf, ex.ptr_grab_alpha(), mp);
    this.params = new Float32Array(buf, ex.ptr_params(), 44);
  }

  ensureCapacity(requiredParticles: number, activeCount: number): void {
    if (this.disposed || requiredParticles <= this.maxParticles) return;

    const newMax = Math.max(requiredParticles, this.maxParticles * 2);
    const newLinks = Math.min(newMax * 24, 131072);

    // Snapshot active particle SoA state before init_buffers/memory.grow detaches views
    const snapX = this.x.slice(0, activeCount);
    const snapY = this.y.slice(0, activeCount);
    const snapVx = this.vx.slice(0, activeCount);
    const snapVy = this.vy.slice(0, activeCount);
    const snapVxI = this.vxI.slice(0, activeCount);
    const snapVyI = this.vyI.slice(0, activeCount);
    const snapR = this.radius.slice(0, activeCount);
    const snapRB = this.radiusBubble.slice(0, activeCount);
    const snapVs = this.vs.slice(0, activeCount);
    const snapO = this.opacity.slice(0, activeCount);
    const snapOB = this.opacityBubble.slice(0, activeCount);
    const snapVo = this.vo.slice(0, activeCount);
    const snapFlags = this.flags.slice(0, activeCount);
    const snapParams = this.params.slice();

    this.allocate(newMax, newLinks);

    this.x.set(snapX);
    this.y.set(snapY);
    this.vx.set(snapVx);
    this.vy.set(snapVy);
    this.vxI.set(snapVxI);
    this.vyI.set(snapVyI);
    this.radius.set(snapR);
    this.radiusBubble.set(snapRB);
    this.vs.set(snapVs);
    this.opacity.set(snapO);
    this.opacityBubble.set(snapOB);
    this.vo.set(snapVo);
    this.flags.set(snapFlags);
    this.params.set(snapParams);
  }

  resolveOverlap(idx: number, w: number, h: number, hasPos: boolean, px: number, py: number): void {
    this.exports?.resolve_overlap(idx, w, h, hasPos ? 1 : 0, px, py);
  }

  step(): void {
    this.exports?.step();
  }

  getLinkCount(): number {
    return this.exports?.get_link_count() ?? 0;
  }

  getGrabCount(): number {
    return this.exports?.get_grab_count() ?? 0;
  }

  /** Release Wasm instance and linear-memory TypedArray views so they can be GC'd immediately. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.exports = null;
    this.maxParticles = 0;
    this.maxLinks = 0;
    this.x = EMPTY_F32;
    this.y = EMPTY_F32;
    this.vx = EMPTY_F32;
    this.vy = EMPTY_F32;
    this.vxI = EMPTY_F32;
    this.vyI = EMPTY_F32;
    this.radius = EMPTY_F32;
    this.radiusBubble = EMPTY_F32;
    this.vs = EMPTY_F32;
    this.opacity = EMPTY_F32;
    this.opacityBubble = EMPTY_F32;
    this.vo = EMPTY_F32;
    this.flags = EMPTY_U8;
    this.bucketHead = EMPTY_I32;
    this.bucketCount = EMPTY_I32;
    this.bucketAlpha = EMPTY_F32;
    this.linkA = EMPTY_U16;
    this.linkB = EMPTY_U16;
    this.linkNext = EMPTY_I32;
    this.grabIdx = EMPTY_U16;
    this.grabAlpha = EMPTY_F32;
    this.params = EMPTY_F32;
  }
}
