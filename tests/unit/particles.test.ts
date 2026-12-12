import { describe, expect, it } from "vite-plus/test";
import { ParticlesEngine, particlesJS, pJSDom } from "../../src/features/particles/index.ts";
import { getParticleThemePalette } from "../../src/features/particles/theme-palette.ts";
import { DEFAULT_THEME_ID } from "../../src/features/theme/themes.ts";
import {
  deepExtend,
  drawPolygonShape,
  hexToRgb,
  isInModeList,
} from "../../src/features/particles/utils.ts";
import { ALPHA_BUCKETS, PARAM, WasmKernel } from "../../src/features/particles/wasm-bridge.ts";

describe("utils", () => {
  it("parses shorthand and full hex colors", () => {
    expect(hexToRgb("#fff")).toEqual({ r: 255, g: 255, b: 255 });
    expect(hexToRgb("03f")).toEqual({ r: 0, g: 51, b: 255 });
    expect(hexToRgb("#b61924")).toEqual({ r: 182, g: 25, b: 36 });
    expect(hexToRgb("invalid")).toBeNull();
  });

  it("deepExtends nested objects without mutating unrelated keys", () => {
    const base = { a: { x: 1, y: 2 }, b: 3 };
    deepExtend(base, { a: { x: 10 }, c: 4 });
    expect(base).toEqual({ a: { x: 10, y: 2 }, b: 3, c: 4 });
  });

  it("matches mode lists", () => {
    expect(isInModeList("grab", "grab")).toBe(true);
    expect(isInModeList("grab", ["repulse", "grab"])).toBe(true);
    expect(isInModeList("bubble", ["repulse", "grab"])).toBe(false);
  });

  it("draws polygon shapes without save/restore/translate/rotate calls", () => {
    const ops: Array<[string, number, number]> = [];
    const mockCtx = {
      beginPath: () => ops.push(["beginPath", 0, 0]),
      moveTo: (x: number, y: number) => ops.push(["moveTo", x, y]),
      lineTo: (x: number, y: number) => ops.push(["lineTo", x, y]),
      save: () => {
        throw new Error("save should not be called");
      },
      restore: () => {
        throw new Error("restore should not be called");
      },
      translate: () => {
        throw new Error("translate should not be called");
      },
      rotate: () => {
        throw new Error("rotate should not be called");
      },
    } as unknown as CanvasRenderingContext2D;

    drawPolygonShape(mockCtx, 10, 20, 30, 3, 2);
    expect(ops[0]).toEqual(["beginPath", 0, 0]);
    expect(ops[1]).toEqual(["moveTo", 10, 20]);
    expect(ops[2][0]).toBe("lineTo");
    expect(ops[2][1]).toBeCloseTo(40, 4);
    expect(ops[2][2]).toBeCloseTo(20, 4);
    expect(ops).toHaveLength(2 + 6);
  });
});

describe("C++ WebAssembly kernel", () => {
  it("steps particle motion and detects spatial-grid links within distance", async () => {
    const kernel = await WasmKernel.create(64);
    kernel.params[PARAM.COUNT] = 3;
    kernel.params[PARAM.CANVAS_W] = 800;
    kernel.params[PARAM.CANVAS_H] = 600;
    kernel.params[PARAM.DT_SCALE] = 1;
    kernel.params[PARAM.MOVE_ENABLE] = 1;
    kernel.params[PARAM.MOVE_SPEED] = 4;
    kernel.params[PARAM.LINK_ENABLE] = 1;
    kernel.params[PARAM.LINK_DIST] = 100;
    kernel.params[PARAM.LINK_OPACITY] = 0.8;

    // Two nearby particles (distance = 50 <= 100) and one far particle (distance > 100)
    kernel.x[0] = 100;
    kernel.y[0] = 100;
    kernel.vx[0] = 1;
    kernel.vy[0] = 0;
    kernel.radius[0] = 4;
    kernel.opacity[0] = 1;

    kernel.x[1] = 150;
    kernel.y[1] = 100;
    kernel.vx[1] = 0;
    kernel.vy[1] = 1;
    kernel.radius[1] = 4;
    kernel.opacity[1] = 1;

    kernel.x[2] = 500;
    kernel.y[2] = 500;
    kernel.vx[2] = 0;
    kernel.vy[2] = 0;
    kernel.radius[2] = 4;
    kernel.opacity[2] = 1;

    kernel.step();

    // Particle 0 moved by vx * (move_speed * 0.5) * dt = 1 * 2 * 1 = +2
    expect(kernel.x[0]).toBeCloseTo(102, 4);
    expect(kernel.y[1]).toBeCloseTo(102, 4);

    // Exactly 1 link between particle 0 and particle 1
    expect(kernel.getLinkCount()).toBe(1);
    let bucketSum = 0;
    for (let b = 0; b < ALPHA_BUCKETS; b++) {
      bucketSum += kernel.bucketCount[b];
    }
    expect(bucketSum).toBe(1);
  });

  it("bounces particles off canvas edges in bounce mode", async () => {
    const kernel = await WasmKernel.create(64);
    kernel.params[PARAM.COUNT] = 1;
    kernel.params[PARAM.CANVAS_W] = 100;
    kernel.params[PARAM.CANVAS_H] = 100;
    kernel.params[PARAM.DT_SCALE] = 1;
    kernel.params[PARAM.MOVE_ENABLE] = 1;
    kernel.params[PARAM.MOVE_SPEED] = 10;
    kernel.params[PARAM.OUT_BOUNCE] = 1;

    kernel.x[0] = 94;
    kernel.y[0] = 50;
    kernel.vx[0] = 2;
    kernel.vy[0] = 0;
    kernel.radius[0] = 5;

    kernel.step();

    expect(kernel.x[0]).toBeCloseTo(95, 4);
    expect(kernel.vx[0]).toBeCloseTo(-2, 4);
  });

  it("preserves active particles when growing Wasm linear memory capacity", async () => {
    const kernel = await WasmKernel.create(256);
    kernel.x[0] = 42.5;
    kernel.y[0] = 84.25;
    kernel.vx[0] = -1.5;

    kernel.ensureCapacity(1024, 1);

    expect(kernel.maxParticles).toBeGreaterThanOrEqual(1024);
    expect(kernel.x[0]).toBeCloseTo(42.5, 4);
    expect(kernel.y[0]).toBeCloseTo(84.25, 4);
    expect(kernel.vx[0]).toBeCloseTo(-1.5, 4);
  });

  it("handles cross-cell links, attract, bounce, and hover modes accurately", async () => {
    const kernel = await WasmKernel.create(64);
    kernel.params[PARAM.COUNT] = 4;
    kernel.params[PARAM.CANVAS_W] = 800;
    kernel.params[PARAM.CANVAS_H] = 600;
    kernel.params[PARAM.DT_SCALE] = 1;
    kernel.params[PARAM.MOVE_ENABLE] = 0;
    kernel.params[PARAM.LINK_ENABLE] = 1;
    kernel.params[PARAM.LINK_DIST] = 100;
    kernel.params[PARAM.LINK_OPACITY] = 1;
    kernel.params[PARAM.ATTRACT_ENABLE] = 1;
    kernel.params[PARAM.ATTRACT_RX] = 1;
    kernel.params[PARAM.ATTRACT_RY] = 1;
    kernel.params[PARAM.BOUNCE_ENABLE] = 1;
    kernel.params[PARAM.MAX_RADIUS] = 10;

    // Pair (0, 1) straddles cell boundary x=100; pair (2, 3) overlaps and bounces
    kernel.x[0] = 95;
    kernel.y[0] = 95;
    kernel.vx[0] = 0;
    kernel.vy[0] = 0;
    kernel.radius[0] = 4;
    kernel.opacity[0] = 0.5;

    kernel.x[1] = 105;
    kernel.y[1] = 105;
    kernel.vx[1] = 0;
    kernel.vy[1] = 0;
    kernel.radius[1] = 4;
    kernel.opacity[1] = 0.5;

    kernel.x[2] = 400;
    kernel.y[2] = 400;
    kernel.vx[2] = 1;
    kernel.vy[2] = -2;
    kernel.radius[2] = 10;
    kernel.opacity[2] = 0.5;

    kernel.x[3] = 405;
    kernel.y[3] = 400;
    kernel.vx[3] = -1;
    kernel.vy[3] = 3;
    kernel.radius[3] = 10;
    kernel.opacity[3] = 0.5;

    // Also exercise hover grab + bubble
    kernel.params[PARAM.HOVER_GRAB] = 1;
    kernel.params[PARAM.GRAB_DIST] = 50;
    kernel.params[PARAM.GRAB_OPACITY] = 0.8;
    kernel.params[PARAM.HOVER_BUBBLE] = 1;
    kernel.params[PARAM.BUBBLE_DIST] = 50;
    kernel.params[PARAM.BUBBLE_SIZE] = 20;
    kernel.params[PARAM.BUBBLE_OPACITY] = 1;
    kernel.params[PARAM.SIZE_BASE] = 4;
    kernel.params[PARAM.OPACITY_BASE] = 0.5;
    kernel.params[PARAM.MOUSE_STATUS] = 1;
    kernel.params[PARAM.MOUSE_X] = 100;
    kernel.params[PARAM.MOUSE_Y] = 100;

    kernel.step();

    // Cross-cell pair (0,1) + overlapping pair (2,3) = 2 links
    expect(kernel.getLinkCount()).toBe(2);
    // Attract pulled 0 and 1 toward each other
    expect(kernel.vx[0]).toBeGreaterThan(0);
    expect(kernel.vx[1]).toBeLessThan(0);
    // Overlapping pair (2,3) attracted by dx*0.001=+-0.005 then bounced velocities
    expect(kernel.vx[2]).toBeCloseTo(-1.005, 3);
    expect(kernel.vx[3]).toBeCloseTo(1.005, 3);
    // Hover grab & bubble affected particles 0 & 1
    expect(kernel.getGrabCount()).toBe(2);
    expect(kernel.radiusBubble[0]).toBeGreaterThan(4);
    expect(kernel.radiusBubble[2]).toBe(-1);

    // Mouse leave resets bubble overrides
    kernel.params[PARAM.MOUSE_STATUS] = 2;
    kernel.step();
    expect(kernel.radiusBubble[0]).toBe(-1);
    expect(kernel.opacityBubble[0]).toBe(-1);
  });

  it("releases Wasm memory views on dispose and ignores subsequent calls", async () => {
    const kernel = await WasmKernel.create(64);
    expect(kernel.maxParticles).toBeGreaterThanOrEqual(64);
    expect(kernel.x.length).toBe(kernel.maxParticles);

    kernel.dispose();

    expect(kernel.maxParticles).toBe(0);
    expect(kernel.x.length).toBe(0);
    expect(kernel.params.length).toBe(0);

    kernel.ensureCapacity(1024, 0);
    kernel.step();
    kernel.resolveOverlap(0, 100, 100, false, 0, 0);
    expect(kernel.getLinkCount()).toBe(0);
    expect(kernel.getGrabCount()).toBe(0);
  });
});

interface MockEnvState {
  activeRafs: Set<number>;
  activeListeners: Set<string>;
  revokedUrls: string[];
  createdUrls: string[];
  container: MockElement;
}

class MockEventTarget {
  private listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
  private activeTracker: Set<string>;
  private prefix: string;

  constructor(prefix: string, activeTracker: Set<string>) {
    this.prefix = prefix;
    this.activeTracker = activeTracker;
  }

  addEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: AddEventListenerOptions | boolean,
  ): void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(listener);
    const key = `${this.prefix}:${type}:${set.size}`;
    this.activeTracker.add(key);

    const opts = typeof options === "object" ? options : undefined;
    if (opts?.signal) {
      opts.signal.addEventListener(
        "abort",
        () => {
          set?.delete(listener);
          this.activeTracker.delete(key);
        },
        { once: true },
      );
    }
  }

  removeEventListener(type: string, listener: EventListenerOrEventListenerObject): void {
    this.listeners.get(type)?.delete(listener);
  }

  dispatchEvent(evt: Event): boolean {
    const set = this.listeners.get(evt.type);
    if (set) {
      for (const fn of Array.from(set)) {
        if (typeof fn === "function") fn(evt);
        else fn.handleEvent(evt);
      }
    }
    return true;
  }
}

class MockElement extends MockEventTarget {
  className = "";
  style: Record<string, string> = {};
  parentElement: MockElement | null = null;
  children: MockElement[] = [];
  offsetWidth = 800;
  offsetHeight = 600;
  width = 0;
  height = 0;

  constructor(prefix: string, activeTracker: Set<string>) {
    super(prefix, activeTracker);
  }

  appendChild(child: MockElement): MockElement {
    child.parentElement = this;
    this.children.push(child);
    return child;
  }

  remove(): void {
    if (this.parentElement) {
      const idx = this.parentElement.children.indexOf(this);
      if (idx !== -1) this.parentElement.children.splice(idx, 1);
      this.parentElement = null;
    }
  }

  getElementsByClassName(cls: string): MockElement[] {
    return this.children.filter((c) => c.className === cls);
  }

  getBoundingClientRect(): DOMRect {
    return { left: 0, top: 0, width: this.offsetWidth, height: this.offsetHeight } as DOMRect;
  }

  getContext(): CanvasRenderingContext2D {
    return {
      clearRect: () => {},
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      arc: () => {},
      rect: () => {},
      closePath: () => {},
      fill: () => {},
      stroke: () => {},
      drawImage: () => {},
      globalAlpha: 1,
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
    } as unknown as CanvasRenderingContext2D;
  }
}

function withMockDom(run: (env: MockEnvState) => Promise<void>): Promise<void> {
  const g = globalThis as Record<string, unknown>;
  const savedCreateObjectURL = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
  const savedRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");
  const saved = {
    window: g.window,
    document: g.document,
    requestAnimationFrame: g.requestAnimationFrame,
    cancelAnimationFrame: g.cancelAnimationFrame,
    Image: g.Image,
    fetch: g.fetch,
  };

  const activeRafs = new Set<number>();
  const activeListeners = new Set<string>();
  const createdUrls: string[] = [];
  const revokedUrls: string[] = [];
  let nextRafId = 1;
  let nextUrlId = 1;

  const container = new MockElement("container", activeListeners);
  const mockWindow = new MockEventTarget("window", activeListeners);
  const mockDocument = new MockEventTarget("document", activeListeners);

  Object.assign(mockWindow, {
    devicePixelRatio: 1,
    setTimeout: globalThis.setTimeout.bind(globalThis),
  });
  Object.assign(mockDocument, {
    hidden: false,
    getElementById: (id: string) => (id === "particles-js" ? container : null),
    createElement: (tag: string) => new MockElement(tag, activeListeners),
  });

  class MockImage extends MockEventTarget {
    private _src = "";
    constructor() {
      super("img", activeListeners);
    }
    get src(): string {
      return this._src;
    }
    set src(val: string) {
      this._src = val;
    }
  }

  g.window = mockWindow;
  g.document = mockDocument;
  g.requestAnimationFrame = () => {
    const id = nextRafId++;
    activeRafs.add(id);
    return id;
  };
  g.cancelAnimationFrame = (id: number) => {
    activeRafs.delete(id);
  };
  g.Image = MockImage;
  URL.createObjectURL = () => {
    const u = `blob:mock-${nextUrlId++}`;
    createdUrls.push(u);
    return u;
  };
  URL.revokeObjectURL = (u: string) => {
    revokedUrls.push(u);
  };

  return run({ activeRafs, activeListeners, createdUrls, revokedUrls, container }).finally(() => {
    for (let i = pJSDom.length - 1; i >= 0; i--) {
      pJSDom[i].destroy();
    }
    g.window = saved.window;
    g.document = saved.document;
    g.requestAnimationFrame = saved.requestAnimationFrame;
    g.cancelAnimationFrame = saved.cancelAnimationFrame;
    g.Image = saved.Image;
    g.fetch = saved.fetch;
    if (savedCreateObjectURL) Object.defineProperty(URL, "createObjectURL", savedCreateObjectURL);
    if (savedRevokeObjectURL) Object.defineProperty(URL, "revokeObjectURL", savedRevokeObjectURL);
  });
}

describe("memory leak prevention", () => {
  it("prevents orphaned engines on concurrent particlesJS calls", async () => {
    await withMockDom(async ({ activeRafs, activeListeners, container }) => {
      await Promise.all([
        particlesJS("particles-js", { particles: { number: { value: 10 } } }),
        particlesJS("particles-js", { particles: { number: { value: 20 } } }),
        particlesJS("particles-js", { particles: { number: { value: 30 } } }),
      ]);

      expect(pJSDom).toHaveLength(1);
      expect(container.children).toHaveLength(1);
      expect(pJSDom[0].records.length).toBeGreaterThan(0);
      expect(activeRafs.size).toBe(1);

      pJSDom[0].destroy();

      expect(pJSDom).toHaveLength(0);
      expect(container.children).toHaveLength(0);
      expect(activeRafs.size).toBe(0);
      expect(activeListeners.size).toBe(0);
    });
  });

  it("revokes pending SVG blob URLs and cleans up resources on destroy", async () => {
    await withMockDom(
      async ({ activeRafs, activeListeners, createdUrls, revokedUrls, container }) => {
        (globalThis as Record<string, unknown>).fetch = () =>
          Promise.resolve({
            ok: true,
            text: () => Promise.resolve('<svg><circle fill="#fff"/></svg>'),
          });

        const canvas = (
          globalThis.document as unknown as { createElement: (t: string) => MockElement }
        ).createElement("canvas");
        container.appendChild(canvas);

        const engine = await ParticlesEngine.create(canvas as unknown as HTMLCanvasElement, {
          particles: {
            number: { value: 5, density: { enable: false } },
            shape: { type: "image", image: { src: "/test.svg", width: 10, height: 10 } },
          },
        });

        // Wait for fetch microtasks to spawn pending SVG blob URLs
        await new Promise((r) => setTimeout(r, 0));

        expect(createdUrls).toHaveLength(5);
        expect(revokedUrls).toHaveLength(0);

        engine.destroy();

        expect(revokedUrls).toHaveLength(5);
        expect(new Set(revokedUrls)).toEqual(new Set(createdUrls));
        expect(engine.records).toHaveLength(0);
        expect(canvas.width).toBe(0);
        expect(canvas.height).toBe(0);
        expect(activeRafs.size).toBe(0);
        expect(activeListeners.size).toBe(0);

        // Post-destroy mutations are safe no-ops
        engine.pushParticles(10);
        engine.removeParticles(5);
        engine.densityAutoParticles();
        expect(engine.records).toHaveLength(0);
      },
    );
  });

  it("revokes SVG blob URLs when image loading errors", async () => {
    await withMockDom(async ({ createdUrls, revokedUrls, container }) => {
      const spawnedImages: MockEventTarget[] = [];
      const BaseMockImage = globalThis.Image as unknown as new () => MockEventTarget;
      globalThis.Image = class extends BaseMockImage {
        constructor() {
          super();
          spawnedImages.push(this);
        }
      } as unknown as typeof Image;

      (globalThis as Record<string, unknown>).fetch = () =>
        Promise.resolve({
          ok: true,
          text: () => Promise.resolve('<svg><circle fill="#fff"/></svg>'),
        });

      const canvas = (
        globalThis.document as unknown as { createElement: (t: string) => MockElement }
      ).createElement("canvas");
      container.appendChild(canvas);

      const engine = await ParticlesEngine.create(canvas as unknown as HTMLCanvasElement, {
        particles: {
          number: { value: 2, density: { enable: false } },
          shape: { type: "image", image: { src: "/broken.svg", width: 10, height: 10 } },
        },
      });

      await new Promise((r) => setTimeout(r, 0));

      expect(createdUrls).toHaveLength(2);
      expect(revokedUrls).toHaveLength(0);

      for (const img of spawnedImages) {
        img.dispatchEvent({ type: "error" } as Event);
      }

      expect(revokedUrls).toHaveLength(2);
      expect(new Set(revokedUrls)).toEqual(new Set(createdUrls));

      engine.destroy();
    });
  });
});

describe("theme integration", () => {
  it("resolves distinct light and dark palettes from the theme manifest", () => {
    const light = getParticleThemePalette("frosted", false);
    const dark = getParticleThemePalette("frosted", true);
    const glacierLight = getParticleThemePalette("glacier", false);
    const glacierDark = getParticleThemePalette("glacier", true);
    const mochaLight = getParticleThemePalette("catppuccin-mocha", false);
    const mochaDark = getParticleThemePalette("catppuccin-mocha", true);
    const macchiatoLight = getParticleThemePalette("catppuccin-macchiato", false);
    const macchiatoDark = getParticleThemePalette("catppuccin-macchiato", true);
    const frappeLight = getParticleThemePalette("catppuccin-frappe", false);
    const frappeDark = getParticleThemePalette("catppuccin-frappe", true);
    const tokyoNightLight = getParticleThemePalette("tokyo-night", false);
    const tokyoNightDark = getParticleThemePalette("tokyo-night", true);
    const tokyoStormLight = getParticleThemePalette("tokyo-night-storm", false);
    const tokyoStormDark = getParticleThemePalette("tokyo-night-storm", true);
    const defaultDark = getParticleThemePalette(DEFAULT_THEME_ID, true);
    const legacyFallback = getParticleThemePalette("slate-indigo", true);
    const fallback = getParticleThemePalette("unknown-theme", true);

    expect(light.lineColor).toBe("#4338ca");
    expect(dark.lineColor).toBe("#818cf8");
    expect(light.particleColors[0]).toBe("#4338ca");
    expect(dark.particleColors[0]).toBe("#818cf8");
    expect(glacierLight.lineColor).toBe("#2b6780");
    expect(glacierDark.lineColor).toBe("#72b7d4");
    expect(glacierLight.particleColors).toEqual(["#2b6780", "#447f98", "#5b7c8d"]);
    expect(glacierDark.particleColors).toEqual(["#72b7d4", "#b9d8e1", "#8fb3c4"]);
    expect(mochaLight.lineColor).toBe("#7c2ae8");
    expect(mochaDark.lineColor).toBe("#cba6f7");
    expect(macchiatoLight.lineColor).toBe("#1657e0");
    expect(macchiatoDark.lineColor).toBe("#8aadf4");
    expect(frappeLight.lineColor).toBe("#0f767c");
    expect(frappeDark.lineColor).toBe("#81c8be");
    expect(tokyoNightLight.lineColor).toBe("#2959aa");
    expect(tokyoNightDark.lineColor).toBe("#7aa2f7");
    expect(tokyoStormLight.lineColor).toBe("#5a3e8e");
    expect(tokyoStormDark.lineColor).toBe("#bb9af7");
    expect(legacyFallback).toEqual(defaultDark);
    expect(fallback).toEqual(defaultDark);
  });

  it("updates particle and link colors live via setColors without respawning", async () => {
    await withMockDom(async ({ container }) => {
      const canvas = (
        globalThis.document as unknown as { createElement: (t: string) => MockElement }
      ).createElement("canvas");
      container.appendChild(canvas);

      const engine = await ParticlesEngine.create(canvas as unknown as HTMLCanvasElement, {
        particles: {
          number: { value: 6, density: { enable: false } },
          color: { value: "#4338ca" },
          line_linked: { enable: true, color: "#4338ca", opacity: 0.18 },
          move: { enable: false },
        },
      });

      const initialRecords = engine.records.length;
      expect(initialRecords).toBe(6);
      expect(engine.records[0].fillStyleStr).toBe("rgb(67,56,202)");

      engine.setColors("#818cf8", "#818cf8", 0.6, 0.25, 0.45);

      expect(engine.records.length).toBe(initialRecords);
      expect(engine.records[0].fillStyleStr).toBe("rgb(129,140,248)");
      expect(engine.config.particles.line_linked.color).toBe("#818cf8");
      expect(engine.config.particles.line_linked.opacity).toBe(0.25);

      engine.destroy();
    });
  });
});
