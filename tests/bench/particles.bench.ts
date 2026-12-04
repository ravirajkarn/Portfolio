import { afterAll, beforeAll, describe, it } from "vite-plus/test";
import { ParticlesEngine } from "../../src/features/particles/engine.ts";
import { getParticleThemePalette } from "../../src/features/particles/theme-palette.ts";
import { getPolygonUnitVertices, hexToRgb } from "../../src/features/particles/utils.ts";
import { PARAM, WasmKernel } from "../../src/features/particles/wasm-bridge.ts";

function createKernelFixture(count: number, opts?: { bounce?: boolean; attract?: boolean }) {
  return WasmKernel.create(Math.max(count, 256)).then((kernel) => {
    kernel.params[PARAM.COUNT] = count;
    kernel.params[PARAM.CANVAS_W] = 1440;
    kernel.params[PARAM.CANVAS_H] = 900;
    kernel.params[PARAM.DT_SCALE] = 1;
    kernel.params[PARAM.MOVE_ENABLE] = 1;
    kernel.params[PARAM.MOVE_SPEED] = 1.5;
    kernel.params[PARAM.LINK_ENABLE] = 1;
    kernel.params[PARAM.LINK_DIST] = 135;
    kernel.params[PARAM.LINK_OPACITY] = 0.25;
    kernel.params[PARAM.HOVER_GRAB] = 1;
    kernel.params[PARAM.GRAB_DIST] = 150;
    kernel.params[PARAM.GRAB_OPACITY] = 0.45;
    kernel.params[PARAM.MOUSE_STATUS] = 1;
    kernel.params[PARAM.MOUSE_X] = 720;
    kernel.params[PARAM.MOUSE_Y] = 450;
    kernel.params[PARAM.BOUNCE_ENABLE] = opts?.bounce ? 1 : 0;
    kernel.params[PARAM.ATTRACT_ENABLE] = opts?.attract ? 1 : 0;
    kernel.params[PARAM.ATTRACT_RX] = 3000;
    kernel.params[PARAM.ATTRACT_RY] = 3000;
    kernel.params[PARAM.MAX_RADIUS] = 4;

    for (let i = 0; i < count; i++) {
      kernel.x[i] = ((i * 197) % 1440) + 0.5;
      kernel.y[i] = ((i * 313) % 900) + 0.5;
      kernel.vx[i] = ((i % 7) - 3) * 0.25;
      kernel.vy[i] = ((i % 5) - 2) * 0.25;
      kernel.radius[i] = 2.8;
      kernel.opacity[i] = 0.6;
    }
    return kernel;
  });
}

function createBenchCanvas(): HTMLCanvasElement {
  const noop = () => {};
  const ctx = {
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
    globalAlpha: 1,
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
  } as unknown as CanvasRenderingContext2D;

  return {
    width: 1440,
    height: 900,
    offsetWidth: 1440,
    offsetHeight: 900,
    style: {},
    addEventListener: noop,
    removeEventListener: noop,
    remove: noop,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1440, height: 900 }),
    getContext: () => ctx,
  } as unknown as HTMLCanvasElement;
}

describe("WasmKernel.step() throughput", () => {
  let k65: WasmKernel;
  let k250: WasmKernel;
  let k1000: WasmKernel;
  let k2000: WasmKernel;

  beforeAll(async () => {
    [k65, k250, k1000, k2000] = await Promise.all([
      createKernelFixture(65),
      createKernelFixture(250, { bounce: true }),
      createKernelFixture(1000, { bounce: true }),
      createKernelFixture(2000, { bounce: true, attract: true }),
    ]);
  });

  afterAll(() => {
    k65?.dispose();
    k250?.dispose();
    k1000?.dispose();
    k2000?.dispose();
  });

  it("compares Wasm physics step across particle counts", async ({ bench }) => {
    await bench.compare(
      bench("65 particles (portfolio background)", () => {
        k65.step();
      }),
      bench("250 particles (linked + grab + bounce)", () => {
        k250.step();
      }),
      bench("1000 particles (spatial grid + bounce)", () => {
        k1000.step();
      }),
      bench("2000 particles (spatial grid + bounce + attract)", () => {
        k2000.step();
      }),
    );
  });
});

describe("ParticlesEngine frame render + theme switching", () => {
  const g = globalThis as Record<string, unknown>;
  const savedGlobals = {
    window: g.window,
    document: g.document,
    requestAnimationFrame: g.requestAnimationFrame,
    cancelAnimationFrame: g.cancelAnimationFrame,
  };

  let enginePortfolio: ParticlesEngine;
  let engine500Uniform: ParticlesEngine;
  let toggleFlag = false;

  beforeAll(async () => {
    const noop = () => {};
    g.window = {
      devicePixelRatio: 1,
      addEventListener: noop,
      removeEventListener: noop,
      setTimeout: globalThis.setTimeout.bind(globalThis),
    };
    g.document = {
      hidden: false,
      addEventListener: noop,
      removeEventListener: noop,
    };
    g.requestAnimationFrame = () => 1;
    g.cancelAnimationFrame = noop;

    const darkPalette = getParticleThemePalette("slate-indigo", true);
    enginePortfolio = await ParticlesEngine.create(createBenchCanvas(), {
      particles: {
        number: { value: 65, density: { enable: false } },
        color: { value: darkPalette.particleColors },
        opacity: { value: darkPalette.particleOpacity, random: true },
        line_linked: {
          enable: true,
          distance: 135,
          color: darkPalette.lineColor,
          opacity: darkPalette.lineOpacity,
        },
        move: { enable: true, speed: 1.2 },
      },
      interactivity: {
        detect_on: "window",
        events: { onhover: { enable: true, mode: "grab" }, onclick: { enable: false } },
      },
      retina_detect: false,
    });

    engine500Uniform = await ParticlesEngine.create(createBenchCanvas(), {
      particles: {
        number: { value: 500, density: { enable: false } },
        color: { value: "#818cf8" },
        opacity: { value: 0.6, random: false },
        line_linked: { enable: true, distance: 120, color: "#818cf8", opacity: 0.25 },
        move: { enable: true, speed: 1.5 },
      },
      interactivity: {
        events: { onhover: { enable: false }, onclick: { enable: false } },
      },
      retina_detect: false,
    });
  });

  afterAll(() => {
    enginePortfolio?.destroy();
    engine500Uniform?.destroy();
    g.window = savedGlobals.window;
    g.document = savedGlobals.document;
    g.requestAnimationFrame = savedGlobals.requestAnimationFrame;
    g.cancelAnimationFrame = savedGlobals.cancelAnimationFrame;
  });

  it("compares full frame rendering and live theme switching", async ({ bench }) => {
    await bench.compare(
      bench("stepFrame: 65 particles (portfolio config)", () => {
        enginePortfolio.stepFrame(1);
      }),
      bench("stepFrame: 500 particles (uniform fast-path + spatial links)", () => {
        engine500Uniform.stepFrame(1);
      }),
      bench("setColors: live dark/light theme switch (65 particles)", () => {
        toggleFlag = !toggleFlag;
        const palette = getParticleThemePalette("slate-indigo", toggleFlag);
        enginePortfolio.setColors(
          palette.particleColors,
          palette.lineColor,
          palette.particleOpacity,
          palette.lineOpacity,
          palette.grabOpacity,
        );
      }),
    );
  });
});

describe("Core helper microbenchmarks", () => {
  it("compares hex parsing and polygon vertex cache lookup", async ({ bench }) => {
    const parseHex = hexToRgb;
    const getPoly = getPolygonUnitVertices;
    await bench.compare(
      bench("hexToRgb", () => {
        parseHex("#4338ca");
        parseHex("#fff");
      }),
      bench("getPolygonUnitVertices (cached)", () => {
        getPoly(5, 2);
      }),
    );
  });
});
