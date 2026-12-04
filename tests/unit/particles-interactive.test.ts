import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("astro:i18n", () => ({
  getRelativeLocaleUrl: (locale: string, path = "") => {
    const clean = path.replace(/^\/+|\/+$/g, "");
    if (locale === "en") return clean ? `/${clean}` : "/";
    return clean ? `/${locale}/${clean}` : `/${locale}`;
  },
}));

import {
  buildParticleContentManifest,
  normalizeInstagramItems,
  normalizeNotesItems,
} from "../../src/features/particles/content-manifest.ts";
import {
  ParticlesEngine,
  releaseHoverHold,
  stepHoverHold,
  type ParticleRecord,
} from "../../src/features/particles/index.ts";
import {
  getPortraitParticleBudget,
  mapPortraitPointToCanvas,
} from "../../src/features/particles/portrait-disintegrator.ts";
import type { ParticleContentItem } from "../../src/features/particles/types.ts";
import { WasmKernel } from "../../src/features/particles/wasm-bridge.ts";

class MockEventTarget {
  private listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();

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
    const opts = typeof options === "object" ? options : undefined;
    if (opts?.signal) {
      opts.signal.addEventListener(
        "abort",
        () => {
          set?.delete(listener);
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

class MockCanvas extends MockEventTarget {
  className = "";
  style: Record<string, string> = {};
  offsetWidth: number;
  offsetHeight: number;
  width = 0;
  height = 0;

  constructor(width = 1280, height = 800) {
    super();
    this.offsetWidth = width;
    this.offsetHeight = height;
  }

  remove(): void {}

  getBoundingClientRect(): DOMRect {
    return {
      left: 0,
      top: 0,
      width: this.offsetWidth,
      height: this.offsetHeight,
    } as DOMRect;
  }

  getContext(): CanvasRenderingContext2D {
    const noop = () => {};
    return {
      clearRect: noop,
      beginPath: noop,
      moveTo: noop,
      lineTo: noop,
      arc: noop,
      rect: noop,
      closePath: noop,
      fill: noop,
      stroke: noop,
      drawImage: noop,
      save: noop,
      restore: noop,
      globalAlpha: 1,
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
    } as unknown as CanvasRenderingContext2D;
  }
}

async function withMockBrowser(
  width: number,
  height: number,
  run: (ctx: {
    canvas: MockCanvas;
    mockWindow: MockEventTarget;
    triggerResize: (nextW: number, nextH: number) => void;
  }) => Promise<void>,
): Promise<void> {
  const g = globalThis as Record<string, unknown>;
  const saved = {
    window: g.window,
    document: g.document,
    requestAnimationFrame: g.requestAnimationFrame,
    cancelAnimationFrame: g.cancelAnimationFrame,
  };

  const rafQueue = new Map<number, FrameRequestCallback>();
  let nextRafId = 1;
  const mockWindow = new MockEventTarget();
  const mockDocument = new MockEventTarget();
  const canvas = new MockCanvas(width, height);

  Object.assign(mockWindow, {
    devicePixelRatio: 1,
    innerWidth: width,
    innerHeight: height,
    setTimeout: globalThis.setTimeout.bind(globalThis),
    matchMedia: (query: string) => ({
      matches: query.includes("hover: hover"),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  });

  Object.assign(mockDocument, {
    hidden: false,
    body: { style: { cursor: "" } },
  });

  g.window = mockWindow;
  g.document = mockDocument;
  g.requestAnimationFrame = (cb: FrameRequestCallback) => {
    const id = nextRafId++;
    rafQueue.set(id, cb);
    return id;
  };
  g.cancelAnimationFrame = (id: number) => {
    rafQueue.delete(id);
  };

  const triggerResize = (nextW: number, nextH: number) => {
    canvas.offsetWidth = nextW;
    canvas.offsetHeight = nextH;
    mockWindow.dispatchEvent({ type: "resize" } as Event);
    for (const [id, cb] of Array.from(rafQueue.entries())) {
      rafQueue.delete(id);
      cb(performance.now());
    }
  };

  try {
    await run({ canvas, mockWindow, triggerResize });
  } finally {
    g.window = saved.window;
    g.document = saved.document;
    g.requestAnimationFrame = saved.requestAnimationFrame;
    g.cancelAnimationFrame = saved.cancelAnimationFrame;
  }
}

const samplePayload: ParticleContentItem = {
  id: "projects:demo",
  domain: "projects",
  title: "Demo Project",
  summary: "Sample summary",
  href: "/projects",
};

describe("interactive & emitted particles", () => {
  it("preserves emitted and payload-bearing particles when densityAutoParticles shrinks on resize", async () => {
    await withMockBrowser(1280, 800, async ({ canvas, triggerResize }) => {
      const engine = await ParticlesEngine.create(canvas as unknown as HTMLCanvasElement, {
        particles: {
          number: { value: 40, density: { enable: true, value_area: 800 } },
          move: { enable: false },
        },
        interactivity: { detect_on: "window" },
      });

      const initialAmbient = engine.records.length;
      expect(initialAmbient).toBeGreaterThan(20);

      engine.emitParticles(
        [
          {
            x: 200,
            y: 200,
            color: { r: 220, g: 80, b: 60 },
            preserveColor: true,
            groupId: "landing-portrait",
            payload: samplePayload,
          },
          {
            x: 240,
            y: 240,
            color: { r: 100, g: 180, b: 220 },
            preserveColor: true,
            groupId: "landing-portrait",
          },
        ],
        { groupId: "landing-portrait" },
      );

      // Shrink viewport dramatically to force ambient truncation
      triggerResize(360, 640);

      const portraitRecords = engine.records.filter((r) => r.groupId === "landing-portrait");
      expect(portraitRecords).toHaveLength(2);
      expect(portraitRecords[0].payload?.id).toBe("projects:demo");

      engine.destroy();
    });
  });

  it("skips preserveColor records during live setColors theme updates", async () => {
    await withMockBrowser(1280, 800, async ({ canvas }) => {
      const engine = await ParticlesEngine.create(canvas as unknown as HTMLCanvasElement, {
        particles: {
          number: { value: 4, density: { enable: false } },
          color: { value: "#4338ca" },
          move: { enable: false },
        },
      });

      engine.emitParticles([
        {
          x: 150,
          y: 150,
          color: { r: 210, g: 120, b: 45 },
          preserveColor: true,
          groupId: "landing-portrait",
        },
      ]);

      engine.setColors("#818cf8", "#818cf8", 0.6, 0.25, 0.45, "#818cf8");

      const ambient = engine.records.find((r) => !r.preserveColor);
      const portrait = engine.records.find((r) => r.preserveColor);
      expect(ambient?.fillStyleStr).toBe("rgb(129,140,248)");
      expect(portrait?.fillStyleStr).toBe("rgb(210,120,45)");

      engine.destroy();
    });
  });

  it("enforces responsive mobile and desktop portrait budgets", async () => {
    expect(getPortraitParticleBudget(360)).toBeLessThanOrEqual(140);
    expect(getPortraitParticleBudget(360)).toBeGreaterThanOrEqual(80);
    expect(getPortraitParticleBudget(1280)).toBeLessThanOrEqual(300);
    expect(getPortraitParticleBudget(1280)).toBeGreaterThanOrEqual(180);

    await withMockBrowser(360, 800, async ({ canvas }) => {
      const engine = await ParticlesEngine.create(canvas as unknown as HTMLCanvasElement, {
        particles: {
          number: { value: 30, density: { enable: false } },
          move: { enable: false },
        },
      });

      const hugeBatch = Array.from({ length: 500 }, (_, i) => ({
        x: (i * 7) % 360,
        y: (i * 11) % 800,
        color: "#ffffff",
        preserveColor: true,
        payload: i === 250 ? samplePayload : undefined,
      }));

      const handle = engine.emitParticles(hugeBatch, { groupId: "landing-portrait" });
      expect(engine.records.length).toBeLessThanOrEqual(200);
      expect(handle.count).toBe(engine.records.length - 30);
      expect(engine.records.some((r) => r.payload?.id === "projects:demo")).toBe(true);

      engine.destroy();
    });
  });

  it("maps portrait coordinates cleanly via getBoundingClientRect across mobile and desktop", () => {
    const mobile = mapPortraitPointToCanvas(
      112,
      149,
      { left: 68, top: 200, width: 224, height: 298 },
      { left: 0, top: 0, width: 360, height: 800 },
      720,
      1600,
      4,
    );
    expect(mobile.x).toBeCloseTo(360, 2);
    expect(mobile.y).toBeCloseTo(698, 2);

    const desktop = mapPortraitPointToCanvas(
      144,
      192,
      { left: 800, top: 120, width: 288, height: 384 },
      { left: 0, top: 0, width: 1280, height: 800 },
      1280,
      800,
      3,
    );
    expect(desktop.x).toBeCloseTo(944, 2);
    expect(desktop.y).toBeCloseTo(312, 2);
  });

  it("applies magnetic hover-hold damping, radiusBubble growth, and release-to-drift math", async () => {
    const kernel = await WasmKernel.create(64);
    kernel.x[0] = 100;
    kernel.y[0] = 100;
    kernel.vx[0] = 1.5;
    kernel.vy[0] = -1.0;
    kernel.vxI[0] = 1.5;
    kernel.vyI[0] = -1.0;
    kernel.radius[0] = 3;
    kernel.radiusBubble[0] = -1;
    kernel.opacity[0] = 0.6;
    kernel.opacityBubble[0] = -1;

    const rec: ParticleRecord = {
      index: 0,
      shape: "circle",
      color: { rgb: { r: 255, g: 255, b: 255 } },
      fillStyleStr: "rgb(255,255,255)",
      payload: samplePayload,
    };

    stepHoverHold(kernel, rec, 0, 110, 105, 1, 1);
    expect(rec.holdActive).toBe(true);
    expect(rec.baseVx).toBeCloseTo(1.5, 4);
    expect(kernel.radiusBubble[0]).toBeGreaterThan(3);
    expect(kernel.opacityBubble[0]).toBeGreaterThan(0.6);

    releaseHoverHold(kernel, rec, 0);
    expect(rec.holdActive).toBe(false);
    expect(kernel.vx[0]).toBeCloseTo(1.5, 4);
    expect(kernel.vy[0]).toBeCloseTo(-1.0, 4);
    expect(kernel.radiusBubble[0]).toBe(-1);
    expect(kernel.opacityBubble[0]).toBe(-1);

    kernel.dispose();
  });

  it("does not intercept foreground interactive DOM clicks while firing onSelect for canvas hits", async () => {
    await withMockBrowser(1280, 800, async ({ canvas, mockWindow }) => {
      const engine = await ParticlesEngine.create(canvas as unknown as HTMLCanvasElement, {
        particles: {
          number: { value: 2, density: { enable: false } },
          move: { enable: false },
        },
        interactivity: { detect_on: "window" },
      });

      engine.emitParticles([
        {
          x: 400,
          y: 300,
          radius: 4,
          opacity: 0.9,
          color: "#4338ca",
          payload: samplePayload,
        },
      ]);

      const onSelect = vi.fn();
      engine.setInteractionHooks({ onSelect });

      // Click originating from a foreground link/button should be ignored
      mockWindow.dispatchEvent({
        type: "click",
        clientX: 400,
        clientY: 300,
        target: { closest: () => ({}) },
      } as unknown as Event);
      expect(onSelect).not.toHaveBeenCalled();

      // Click hitting the interactive particle directly invokes onSelect
      mockWindow.dispatchEvent({
        type: "click",
        clientX: 402,
        clientY: 301,
        target: { closest: () => null },
      } as unknown as Event);
      expect(onSelect).toHaveBeenCalledTimes(1);
      expect(onSelect.mock.calls[0][0].payload.id).toBe("projects:demo");

      engine.destroy();
    });
  });

  it("normalizes published GitHub Notes, falls back on missing Instagram cache, and localizes manifest", () => {
    const notes = normalizeNotesItems(
      [
        { slug: "draft-note", title: "Draft", published: false },
        { slug: "wasm-grid", body: "# Spatial Grid\nFast neighbor lookups.", published: true },
      ],
      "en",
    );
    expect(notes).toHaveLength(1);
    expect(notes[0].title).toBe("Spatial Grid");
    expect(notes[0].domain).toBe("notes");

    const socialFallback = normalizeInstagramItems([], "en", "/portrait.webp");
    expect(socialFallback).toHaveLength(1);
    expect(socialFallback[0].domain).toBe("social");
    expect(socialFallback[0].imageSrc).toBe("/portrait.webp");

    const hiManifest = buildParticleContentManifest("hi", { portraitSrc: "/portrait.webp" });
    expect(hiManifest.length).toBeGreaterThanOrEqual(6);
    expect(new Set(hiManifest.map((item) => item.domain))).toEqual(
      new Set(["identity", "projects", "blog", "notes", "achievements", "social"]),
    );
  });
});
