import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("astro:i18n", () => ({
  getRelativeLocaleUrl: (locale: string, path = "") => {
    const clean = path.replace(/^\/+|\/+$/g, "");
    if (locale === "en") return clean ? `/${clean}` : "/";
    return clean ? `/${locale}/${clean}` : `/${locale}`;
  },
}));

import {
  buildDomainWeightSchedule,
  buildSessionDomainPalette,
} from "../../src/features/particles/session-palette.ts";
import { hexToRgb } from "../../src/features/particles/utils.ts";
import {
  ParticlesEngine,
  releaseHoverHold,
  stepHoverHold,
  type ParticleRecord,
} from "../../src/features/particles/index.ts";
import {
  buildPortraitEmittedPoints,
  getPortraitParticleBudget,
  LANDING_PORTRAIT_GROUP,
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

  it("enforces responsive mobile, tablet, and desktop portrait budgets without Wasm realloc", async () => {
    expect(getPortraitParticleBudget(360)).toBeLessThanOrEqual(85);
    expect(getPortraitParticleBudget(360)).toBeGreaterThanOrEqual(75);
    expect(getPortraitParticleBudget(900)).toBeLessThanOrEqual(120);
    expect(getPortraitParticleBudget(900)).toBeGreaterThanOrEqual(110);
    expect(getPortraitParticleBudget(1280)).toBeLessThanOrEqual(150);
    expect(getPortraitParticleBudget(1280)).toBeGreaterThanOrEqual(135);

    await withMockBrowser(360, 800, async ({ canvas }) => {
      const engine = await ParticlesEngine.create(canvas as unknown as HTMLCanvasElement, {
        particles: {
          number: { value: 30, density: { enable: false } },
          move: { enable: false },
        },
      });

      const kernel = (engine as unknown as { kernel: WasmKernel }).kernel;
      const initialBuffer = kernel.x.buffer;
      expect(kernel.maxParticles).toBeGreaterThanOrEqual(200);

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
      // Pre-allocated capacity avoids mid-burst Wasm memory grow
      expect(kernel.x.buffer).toBe(initialBuffer);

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

  it("engages weak magnet only on calm movement, releases on flick > 1.4 px/ms with cooldown, and suppresses reading zones", async () => {
    await withMockBrowser(1280, 800, async ({ canvas, mockWindow }) => {
      const engine = await ParticlesEngine.create(canvas as unknown as HTMLCanvasElement, {
        particles: {
          number: { value: 20, density: { enable: false } },
          move: { enable: false },
        },
        interactivity: { detect_on: "window" },
      });

      const schedule = buildDomainWeightSchedule();
      const lightPalette = buildSessionDomainPalette(120, false);
      const darkPalette = buildSessionDomainPalette(120, true);
      engine.configureDomainParticles(schedule, lightPalette);

      // Position particle 0 deterministically at (300, 300) and give a portrait particle with preserveColor
      const kernel = (engine as unknown as { kernel: WasmKernel }).kernel;
      kernel.x[0] = 300;
      kernel.y[0] = 300;
      engine.emitParticles([
        {
          x: 600,
          y: 400,
          color: { r: 222, g: 111, b: 55 },
          preserveColor: true,
          groupId: "landing-portrait",
        },
      ]);

      // Live dark theme switch updates domain particles while preserving portrait pixel color
      engine.setDomainColors(darkPalette, ["#818cf8"], "#818cf8", 0.6, 0.25, 0.45, "#818cf8");
      const portraitRec = engine.records.find((r) => r.groupId === "landing-portrait");
      expect(portraitRec?.fillStyleStr).toBe("rgb(222,111,55)");
      expect(engine.records[0].fillStyleStr).not.toBe("rgb(222,111,55)");

      const onHover = vi.fn();
      const onSelect = vi.fn();
      engine.setInteractionHooks({ onHover, onSelect });

      let now = 1000;
      const perfSpy = vi.spyOn(performance, "now").mockImplementation(() => now);
      try {
        // Calm pointer move engages weak magnet near (300, 300)
        mockWindow.dispatchEvent({
          type: "pointermove",
          clientX: 305,
          clientY: 305,
          target: { closest: () => null },
        } as unknown as Event);
        now += 40;
        mockWindow.dispatchEvent({
          type: "pointermove",
          clientX: 308,
          clientY: 306,
          target: { closest: () => null },
        } as unknown as Event);
        engine.stepFrame(1);
        expect(engine.hoveredRecordIndex).not.toBeNull();
        expect(onHover).toHaveBeenCalled();

        // Sharp flick > 1.4 px/ms releases magnet immediately
        now += 10;
        mockWindow.dispatchEvent({
          type: "pointermove",
          clientX: 330,
          clientY: 306,
          target: { closest: () => null },
        } as unknown as Event);
        now += 10;
        mockWindow.dispatchEvent({
          type: "pointermove",
          clientX: 360,
          clientY: 306,
          target: { closest: () => null },
        } as unknown as Event);
        expect(engine.pointerSpeedPxMs).toBeGreaterThan(1.4);
        engine.stepFrame(1);
        expect(engine.hoveredRecordIndex).toBeNull();

        // Reset pointer speed after pause (> 150ms), then move over .prose / article zone -> suppressed
        now += 300;
        mockWindow.dispatchEvent({
          type: "pointermove",
          clientX: 300,
          clientY: 300,
          target: { closest: (sel: string) => (sel.includes(".prose") ? {} : null) },
        } as unknown as Event);
        engine.stepFrame(1);
        expect(engine.hoveredRecordIndex).toBeNull();

        // Touch tap without prior hover invokes onSelect directly
        mockWindow.dispatchEvent({
          type: "pointerdown",
          pointerType: "touch",
          clientX: 300,
          clientY: 300,
          target: { closest: () => null },
        } as unknown as Event);
        mockWindow.dispatchEvent({
          type: "pointerup",
          pointerType: "touch",
          clientX: 300,
          clientY: 300,
          target: { closest: () => null },
        } as unknown as Event);
        mockWindow.dispatchEvent({
          type: "click",
          clientX: 302,
          clientY: 301,
          target: { closest: () => null },
        } as unknown as Event);
        expect(onSelect).toHaveBeenCalledTimes(1);

        // syncBaseParticleCount resizes base particles cleanly while keeping landing-portrait intact
        engine.syncBaseParticleCount(38);
        expect(engine.records.filter((r) => !r.groupId)).toHaveLength(38);
        expect(engine.records.filter((r) => r.groupId === "landing-portrait")).toHaveLength(1);
        expect(engine.records[37].interactive).toBe(true);
        expect(engine.records[37].domain).toBeDefined();
      } finally {
        perfSpy.mockRestore();
        engine.destroy();
      }
    });
  });

  it("gates revealAt burst velocity until reveal, freezes on pause, and unlocks interactive clicking", async () => {
    await withMockBrowser(1280, 800, async ({ canvas, mockWindow }) => {
      const engine = await ParticlesEngine.create(canvas as unknown as HTMLCanvasElement, {
        particles: {
          number: { value: 0, density: { enable: false } },
          move: { enable: true, speed: 2 },
        },
        interactivity: { detect_on: "window" },
      });

      const kernel = (engine as unknown as { kernel: WasmKernel }).kernel;
      expect(kernel.maxParticles).toBeGreaterThanOrEqual(400);

      engine.emitParticles([
        {
          x: 500,
          y: 400,
          vx: 1.8,
          vy: -1.2,
          radius: 3,
          opacity: 0.9,
          color: { r: 200, g: 100, b: 80 },
          domain: "notes",
          shadeIndex: 0,
          interactive: true,
          delayMs: 200,
          groupId: LANDING_PORTRAIT_GROUP,
        },
      ]);

      const onSelect = vi.fn();
      engine.setInteractionHooks({ onSelect });

      // While now < revealAt (200ms), velocity stays pinned at 0 and position unchanged
      for (let i = 0; i < 6; i++) {
        engine.stepFrame(1); // ~100ms total
      }
      expect(kernel.x[0]).toBeCloseTo(500, 4);
      expect(kernel.y[0]).toBeCloseTo(400, 4);
      expect(kernel.vx[0]).toBe(0);
      expect(kernel.vy[0]).toBe(0);
      expect(kernel.opacity[0]).toBe(0);
      expect(engine.records[0].revealAt).toBeDefined();

      // Pausing freezes the transition clock without unlocking reveal
      engine.setPaused(true);
      for (let i = 0; i < 20; i++) {
        engine.stepFrame(1);
      }
      expect(engine.records[0].revealAt).toBeDefined();
      expect(kernel.opacity[0]).toBe(0);
      engine.setPaused(false);

      // Stepping past revealAt (200ms) + WAVE_FADE_MS (260ms) activates burst velocity and fades in
      for (let i = 0; i < 30; i++) {
        engine.stepFrame(1); // ~500ms more -> ~600ms total
      }
      expect(engine.records[0].revealAt).toBeUndefined();
      expect(kernel.x[0]).toBeGreaterThan(500);
      expect(kernel.y[0]).toBeLessThan(400);
      expect(kernel.opacity[0]).toBeCloseTo(0.9, 3);

      // Settled revealed particle responds to click hits
      mockWindow.dispatchEvent({
        type: "click",
        clientX: kernel.x[0],
        clientY: kernel.y[0],
        target: { closest: () => null },
      } as unknown as Event);
      expect(onSelect).toHaveBeenCalledTimes(1);

      engine.destroy();
    });
  });

  it("relaxes burst velocity exponentially to calm target drift and yields during magnet hold", async () => {
    await withMockBrowser(1280, 800, async ({ canvas }) => {
      const engine = await ParticlesEngine.create(canvas as unknown as HTMLCanvasElement, {
        particles: {
          number: { value: 0, density: { enable: false } },
          move: { enable: true, speed: 1.2 },
        },
      });
      const kernel = (engine as unknown as { kernel: WasmKernel }).kernel;

      engine.emitParticles([
        {
          x: 400,
          y: 400,
          vx: 1.6,
          vy: -1.4,
          targetVx: 0.25,
          targetVy: -0.15,
          settleDurationMs: 1200,
          groupId: LANDING_PORTRAIT_GROUP,
        },
        {
          x: 450,
          y: 400,
          vx: 1.6,
          vy: -1.4,
          targetVx: 0.2,
          targetVy: 0.1,
          settleDurationMs: 1200,
          groupId: LANDING_PORTRAIT_GROUP,
        },
      ]);

      // Mid-settle (~400ms): particle 0 relaxes toward target without jumping instantly
      for (let i = 0; i < 24; i++) {
        engine.stepFrame(1);
      }
      expect(kernel.vx[0]).toBeGreaterThan(0.25);
      expect(kernel.vx[0]).toBeLessThan(1.6);

      // Simulated magnet hold on particle 1 prevents settling from overwriting hold velocity
      engine.records[1].holdActive = true;
      kernel.vx[1] = 0.05;
      kernel.vy[1] = 0.05;

      // Finish settling past 1200ms
      for (let i = 0; i < 60; i++) {
        engine.stepFrame(1);
      }
      expect(kernel.vx[0]).toBeCloseTo(0.25, 4);
      expect(kernel.vy[0]).toBeCloseTo(-0.15, 4);
      expect(engine.records[0].settleStartAt).toBeUndefined();
      // Held particle yielded during settle, and restoring hold uses calm baseVx/baseVy
      expect(kernel.vx[1]).toBeCloseTo(0.05, 4);
      releaseHoverHold(kernel, engine.records[1], 1);
      expect(kernel.vx[1]).toBeCloseTo(0.2, 4);

      engine.destroy();
    });
  });

  it("morphs photo RGB to canonical session domain color, adapts to theme toggles mid-morph, and joins color batches", async () => {
    await withMockBrowser(1280, 800, async ({ canvas }) => {
      const engine = await ParticlesEngine.create(canvas as unknown as HTMLCanvasElement, {
        particles: {
          number: { value: 4, density: { enable: false } },
          move: { enable: true, speed: 1.2 },
        },
      });

      const schedule = buildDomainWeightSchedule();
      const lightPalette = buildSessionDomainPalette(180, false);
      const darkPalette = buildSessionDomainPalette(180, true);
      engine.configureDomainParticles(schedule, lightPalette);

      engine.emitParticles([
        {
          x: 400,
          y: 300,
          color: { r: 220, g: 120, b: 60 },
          preserveColor: true,
          morphToDomainColor: true,
          morphDelayMs: 150,
          morphDurationMs: 1200,
          domain: "projects",
          shadeIndex: 2,
          interactive: true,
          groupId: LANDING_PORTRAIT_GROUP,
        },
      ]);

      const rec = engine.records.find((r) => r.groupId === LANDING_PORTRAIT_GROUP)!;
      expect(rec.fillStyleStr).toBe("rgb(220,120,60)");
      expect(rec.preserveColor).toBe(true);

      // During initial hold (<= 150ms), sampled photo color stays intact
      for (let i = 0; i < 6; i++) {
        engine.stepFrame(1); // ~100ms
      }
      expect(rec.fillStyleStr).toBe("rgb(220,120,60)");

      // Halfway into morph (~650ms total): color has interpolated away from startRgb
      for (let i = 0; i < 33; i++) {
        engine.stepFrame(1);
      }
      expect(rec.preserveColor).toBe(true);
      expect(rec.fillStyleStr).not.toBe("rgb(220,120,60)");
      expect(rec.fillStyleStr).not.toBe(lightPalette.projects[2]);

      // Toggle dark theme mid-morph -> target updates without canceling morph
      engine.setDomainColors(darkPalette, ["#818cf8"], "#818cf8", 0.6, 0.25, 0.45, "#818cf8");
      const expectedDarkRgb = hexToRgb(darkPalette.projects[2]);
      expect(rec.morphTargetRgb).toEqual(expectedDarkRgb);
      expect(rec.preserveColor).toBe(true);

      // Advance past morph completion (~150 + 1200ms) -> snaps to exact canonical dark hex
      for (let i = 0; i < 60; i++) {
        engine.stepFrame(1);
      }
      expect(rec.preserveColor).toBe(false);
      expect(rec.morphToDomainColor).toBeUndefined();
      expect(rec.fillStyleStr).toBe(darkPalette.projects[2]);

      // Subsequent Light theme toggle automatically updates the settled portrait particle
      engine.setDomainColors(lightPalette, ["#4338ca"], "#4338ca", 0.6, 0.25, 0.45, "#4338ca");
      expect(rec.fillStyleStr).toBe(lightPalette.projects[2]);

      engine.destroy();
    });
  });

  it("builds lazy-clickable portrait points with balanced domain distribution and no pre-bound payloads", () => {
    const samples = Array.from({ length: 40 }, (_, i) => ({
      normX: (i % 10) / 10,
      normY: Math.floor(i / 10) / 4,
      r: 200,
      g: 150,
      b: 100,
      radiusCss: 2.6,
      burstVx: 0.4,
      burstVy: -0.2,
      targetVx: 0.1,
      targetVy: -0.1,
      delayMs: i * 10,
    }));

    const points = buildPortraitEmittedPoints(
      samples,
      { left: 700, top: 140, width: 280, height: 360 },
      { left: 0, top: 0, width: 1280, height: 800 },
      1280,
      800,
      1,
      buildDomainWeightSchedule(),
    );

    expect(points).toHaveLength(40);
    expect(points.every((p) => p.interactive === true)).toBe(true);
    expect(points.every((p) => p.payload === undefined)).toBe(true);
    expect(points.every((p) => p.morphToDomainColor === true)).toBe(true);
    expect(new Set(points.map((p) => p.domain))).toEqual(
      new Set(["notes", "projects", "social", "pages"]),
    );
  });
});
