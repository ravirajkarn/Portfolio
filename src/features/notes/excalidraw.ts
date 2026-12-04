import LZString from "lz-string";

interface ExcalidrawElement {
  id: string;
  type: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  angle?: number;
  strokeColor?: string;
  backgroundColor?: string;
  fillStyle?: string;
  strokeWidth?: number;
  strokeStyle?: string;
  opacity?: number;
  roundness?: { type: number; value?: number } | null;
  points?: Array<[number, number]>;
  startArrowhead?: string | null;
  endArrowhead?: string | null;
  text?: string;
  fontSize?: number;
  fontFamily?: number;
  textAlign?: string;
  verticalAlign?: string;
  lineHeight?: number;
  link?: string | null;
  isDeleted?: boolean;
}

interface ExcalidrawScene {
  type?: string;
  elements?: ExcalidrawElement[];
}

interface CanvasNode {
  id: string;
  type?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  text?: string;
  file?: string;
  label?: string;
  url?: string;
  color?: string;
}

interface CanvasEdge {
  id: string;
  fromNode: string;
  toNode: string;
  fromSide?: "top" | "right" | "bottom" | "left";
  toSide?: "top" | "right" | "bottom" | "left";
  label?: string;
  color?: string;
}

interface CanvasScene {
  nodes?: CanvasNode[];
  edges?: CanvasEdge[];
}

export interface ExtractedExcalidraw {
  hasExcalidraw: boolean;
  diagramHtml: string;
  cleanedMarkdown: string;
  textSummary: string;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeColor(color: string | undefined, fallback: string): string {
  if (!color || color === "transparent") return color ?? fallback;
  if (/^#[0-9a-fA-F]{3,8}$/.test(color)) return color;
  if (/^(rgb|hsl)a?\([0-9.,%\s]+\)$/i.test(color)) return color;
  return fallback;
}

function resolveCanvasColor(code: string | undefined): string {
  switch (code) {
    case "1":
      return "#ef4444";
    case "2":
      return "#f97316";
    case "3":
      return "#eab308";
    case "4":
      return "#22c55e";
    case "5":
      return "#06b6d4";
    case "6":
      return "#a855f7";
    default:
      return "#6366f1";
  }
}

function fontStackForFamily(fontFamily: number | undefined): string {
  if (fontFamily === 3) {
    return "var(--font-family-mono, ui-monospace, monospace)";
  }
  return "var(--font-family-sans, system-ui, -apple-system, sans-serif)";
}

function strokeDashAttr(strokeStyle: string | undefined, strokeWidth: number): string {
  if (strokeStyle === "dashed") {
    return ` stroke-dasharray="${strokeWidth * 4} ${strokeWidth * 3}"`;
  }
  if (strokeStyle === "dotted") {
    return ` stroke-dasharray="${strokeWidth} ${strokeWidth * 2.5}"`;
  }
  return "";
}

function getElementBounds(el: ExcalidrawElement): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
} {
  if (Array.isArray(el.points) && el.points.length > 0) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const [px, py] of el.points) {
      const wx = el.x + px;
      const wy = el.y + py;
      if (wx < minX) minX = wx;
      if (wy < minY) minY = wy;
      if (wx > maxX) maxX = wx;
      if (wy > maxY) maxY = wy;
    }
    return { minX, minY, maxX, maxY };
  }
  const w = el.width ?? 0;
  const h = el.height ?? 0;
  return {
    minX: Math.min(el.x, el.x + w),
    minY: Math.min(el.y, el.y + h),
    maxX: Math.max(el.x, el.x + w),
    maxY: Math.max(el.y, el.y + h),
  };
}

function buildLinePath(
  x: number,
  y: number,
  points: Array<[number, number]>,
  curved: boolean,
): string {
  if (points.length === 0) return "";
  const abs = points.map(([px, py]) => [x + px, y + py] as const);
  if (!curved || abs.length < 3) {
    return abs
      .map(([px, py], i) => `${i === 0 ? "M" : "L"} ${px.toFixed(1)} ${py.toFixed(1)}`)
      .join(" ");
  }

  let d = `M ${abs[0][0].toFixed(1)} ${abs[0][1].toFixed(1)}`;
  for (let i = 1; i < abs.length - 1; i++) {
    const midX = (abs[i][0] + abs[i + 1][0]) * 0.5;
    const midY = (abs[i][1] + abs[i + 1][1]) * 0.5;
    d += ` Q ${abs[i][0].toFixed(1)} ${abs[i][1].toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = abs[abs.length - 1];
  d += ` L ${last[0].toFixed(1)} ${last[1].toFixed(1)}`;
  return d;
}

function renderExcalidrawSceneToSvg(
  scene: ExcalidrawScene,
  title: string,
  diagramId: string,
): { svgHtml: string; textSummary: string } {
  const elements = (scene.elements ?? []).filter((el) => !el.isDeleted);
  if (elements.length === 0) {
    return { svgHtml: "", textSummary: "" };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const textParts: string[] = [];
  const markerColors = new Map<string, string>();

  const registerMarkerColor = (color: string): string => {
    let id = markerColors.get(color);
    if (!id) {
      id = `ex-arrow-${diagramId}-${markerColors.size}`;
      markerColors.set(color, id);
    }
    return id;
  };

  for (const el of elements) {
    const b = getElementBounds(el);
    if (b.minX < minX) minX = b.minX;
    if (b.minY < minY) minY = b.minY;
    if (b.maxX > maxX) maxX = b.maxX;
    if (b.maxY > maxY) maxY = b.maxY;

    if (el.type === "text" && el.text?.trim()) {
      textParts.push(el.text.trim());
    }
  }

  const pad = 28;
  const vbX = minX - pad;
  const vbY = minY - pad;
  const vbW = Math.max(120, maxX - minX + pad * 2);
  const vbH = Math.max(80, maxY - minY + pad * 2);

  const shapes: string[] = [];

  for (const el of elements) {
    const stroke = sanitizeColor(el.strokeColor, "#1e1e1e");
    const bg = sanitizeColor(el.backgroundColor, "transparent");
    const strokeWidth = el.strokeWidth ?? 2;
    const opacity = typeof el.opacity === "number" ? Math.max(0, Math.min(1, el.opacity / 100)) : 1;
    const w = el.width ?? 0;
    const h = el.height ?? 0;
    const cx = el.x + w / 2;
    const cy = el.y + h / 2;
    const rotateAttr =
      el.angle && Math.abs(el.angle) > 0.001
        ? ` transform="rotate(${((el.angle * 180) / Math.PI).toFixed(2)} ${cx.toFixed(1)} ${cy.toFixed(1)})"`
        : "";
    const opacityAttr = opacity < 0.99 ? ` opacity="${opacity.toFixed(2)}"` : "";
    const dashAttr = strokeDashAttr(el.strokeStyle, strokeWidth);
    const fillAttr =
      bg === "transparent"
        ? `fill="none"`
        : el.fillStyle === "hachure" || el.fillStyle === "cross-hatch"
          ? `fill="${escapeXml(bg)}" fill-opacity="0.55"`
          : `fill="${escapeXml(bg)}"`;

    if (el.type === "rectangle") {
      const rx = el.roundness ? Math.min(12, Math.min(w, h) * 0.16) : 0;
      shapes.push(
        `<rect x="${el.x.toFixed(1)}" y="${el.y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${rx.toFixed(1)}" ${fillAttr} stroke="${escapeXml(stroke)}" stroke-width="${strokeWidth}"${dashAttr}${opacityAttr}${rotateAttr} />`,
      );
    } else if (el.type === "diamond") {
      const pts = [
        `${cx.toFixed(1)},${el.y.toFixed(1)}`,
        `${(el.x + w).toFixed(1)},${cy.toFixed(1)}`,
        `${cx.toFixed(1)},${(el.y + h).toFixed(1)}`,
        `${el.x.toFixed(1)},${cy.toFixed(1)}`,
      ].join(" ");
      shapes.push(
        `<polygon points="${pts}" ${fillAttr} stroke="${escapeXml(stroke)}" stroke-width="${strokeWidth}" stroke-linejoin="round"${dashAttr}${opacityAttr}${rotateAttr} />`,
      );
    } else if (el.type === "ellipse") {
      shapes.push(
        `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${(w / 2).toFixed(1)}" ry="${(h / 2).toFixed(1)}" ${fillAttr} stroke="${escapeXml(stroke)}" stroke-width="${strokeWidth}"${dashAttr}${opacityAttr}${rotateAttr} />`,
      );
    } else if (el.type === "line" || el.type === "arrow" || el.type === "freedraw") {
      const pts = el.points ?? [];
      if (pts.length === 0) continue;
      const d = buildLinePath(el.x, el.y, pts, el.type !== "freedraw" && Boolean(el.roundness));
      let markerAttrs = "";
      if (el.type === "arrow") {
        const markerId = registerMarkerColor(stroke);
        if (el.endArrowhead !== null) {
          markerAttrs += ` marker-end="url(#${markerId})"`;
        }
        if (el.startArrowhead) {
          markerAttrs += ` marker-start="url(#${markerId})"`;
        }
      }
      shapes.push(
        `<path d="${d}" fill="none" stroke="${escapeXml(stroke)}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round"${dashAttr}${markerAttrs}${opacityAttr}${rotateAttr} />`,
      );
    } else if (el.type === "embeddable") {
      const label = el.link ? el.link.replace(/^\[\[|\]\]$/g, "") : "Embedded Note";
      shapes.push(
        `<g${opacityAttr}${rotateAttr}><rect x="${el.x.toFixed(1)}" y="${el.y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="8" fill="#f8fafc" stroke="${escapeXml(stroke)}" stroke-width="1.5" stroke-dasharray="6 4" /><text x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" fill="${escapeXml(stroke)}" font-size="13" font-weight="600" text-anchor="middle" dominant-baseline="middle" font-family="${fontStackForFamily(5)}">${escapeXml(label)}</text></g>`,
      );
    } else if (el.type === "text" && el.text) {
      const fontSize = el.fontSize ?? 16;
      const lineHeight = (el.lineHeight ?? 1.25) * fontSize;
      const lines = el.text.split(/\r?\n/);
      const textAnchor =
        el.textAlign === "center" ? "middle" : el.textAlign === "right" ? "end" : "start";
      const anchorX =
        el.textAlign === "center" ? el.x + w / 2 : el.textAlign === "right" ? el.x + w : el.x;
      const startY = el.y + fontSize * 0.88;
      const tspans = lines
        .map(
          (line, idx) =>
            `<tspan x="${anchorX.toFixed(1)}" y="${(startY + idx * lineHeight).toFixed(1)}">${escapeXml(line || " ")}</tspan>`,
        )
        .join("");

      shapes.push(
        `<text fill="${escapeXml(stroke)}" font-size="${fontSize.toFixed(1)}" font-family="${fontStackForFamily(el.fontFamily)}" text-anchor="${textAnchor}"${opacityAttr}${rotateAttr}>${tspans}</text>`,
      );
    }
  }

  const defs =
    markerColors.size > 0
      ? `<defs>${Array.from(markerColors.entries())
          .map(
            ([color, id]) =>
              `<marker id="${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 1 2 L 9 5 L 1 8 z" fill="${escapeXml(color)}" /></marker>`,
          )
          .join("")}</defs>`
      : "";

  const svg = `<svg viewBox="${vbX.toFixed(1)} ${vbY.toFixed(1)} ${vbW.toFixed(1)} ${vbH.toFixed(1)}" class="excalidraw-svg" role="img" aria-label="${escapeXml(title)} Excalidraw diagram">${defs}${shapes.join("")}</svg>`;
  return {
    svgHtml: `<figure class="excalidraw-figure" translate="no">${svg}<figcaption class="excalidraw-caption">${escapeXml(title)} — Excalidraw</figcaption></figure>`,
    textSummary: textParts.join(" · "),
  };
}

/** Parse and render Excalidraw data embedded inside an Obsidian markdown note. */
export function extractExcalidrawFromNote(
  rawBody: string,
  frontmatter: Record<string, unknown>,
  title: string,
  diagramId: string,
): ExtractedExcalidraw {
  const isExcalidraw =
    Boolean(frontmatter["excalidraw-plugin"]) ||
    /```compressed-json\r?\n/.test(rawBody) ||
    /^# Excalidraw Data\b/m.test(rawBody);

  if (!isExcalidraw) {
    return {
      hasExcalidraw: false,
      diagramHtml: "",
      cleanedMarkdown: rawBody,
      textSummary: "",
    };
  }

  let diagramHtml = "";
  let textSummary = "";

  const compressedMatch = /```compressed-json\r?\n([\s\S]*?)```/.exec(rawBody);
  if (compressedMatch?.[1]) {
    try {
      const normalized = compressedMatch[1].replace(/\s+/g, "");
      const jsonStr = LZString.decompressFromBase64(normalized);
      if (jsonStr) {
        const scene = JSON.parse(jsonStr) as ExcalidrawScene;
        const rendered = renderExcalidrawSceneToSvg(scene, title, diagramId);
        diagramHtml = rendered.svgHtml;
        textSummary = rendered.textSummary;
      }
    } catch {
      diagramHtml = "";
    }
  }

  // Strip Obsidian Excalidraw plugin banner and raw `# Excalidraw Data` / `## Drawing` blocks.
  let cleaned = rawBody
    .replace(/^==⚠\s*Switch to EXCALIDRAW VIEW[\s\S]*?(?:\r?\n|$)/gim, "")
    .replace(/# Excalidraw Data[\s\S]*$/m, "")
    .replace(/## Drawing\s*```compressed-json[\s\S]*?```(?:\s*%%)?/gm, "")
    .replace(/^%%\s*$/gm, "")
    .trim();

  if (!diagramHtml && !cleaned) {
    cleaned = "";
  }

  return {
    hasExcalidraw: true,
    diagramHtml,
    cleanedMarkdown: cleaned,
    textSummary,
  };
}

function getCanvasAnchor(
  node: CanvasNode,
  side: CanvasEdge["fromSide"] | undefined,
  fallbackSide: "right" | "left",
): [number, number] {
  const resolved = side ?? fallbackSide;
  switch (resolved) {
    case "top":
      return [node.x + node.width / 2, node.y];
    case "bottom":
      return [node.x + node.width / 2, node.y + node.height];
    case "left":
      return [node.x, node.y + node.height / 2];
    case "right":
    default:
      return [node.x + node.width, node.y + node.height / 2];
  }
}

/** Render an Obsidian `.canvas` JSON document to a clean responsive SVG figure. */
export function renderObsidianCanvasToSvg(
  rawJson: string,
  title: string,
  diagramId: string,
): string {
  try {
    const scene = JSON.parse(rawJson) as CanvasScene;
    const nodes = scene.nodes ?? [];
    const edges = scene.edges ?? [];
    if (nodes.length === 0) return "";

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const nodeMap = new Map<string, CanvasNode>();

    for (const node of nodes) {
      nodeMap.set(node.id, node);
      if (node.x < minX) minX = node.x;
      if (node.y < minY) minY = node.y;
      if (node.x + node.width > maxX) maxX = node.x + node.width;
      if (node.y + node.height > maxY) maxY = node.y + node.height;
    }

    const pad = 28;
    const vbX = minX - pad;
    const vbY = minY - pad;
    const vbW = Math.max(200, maxX - minX + pad * 2);
    const vbH = Math.max(120, maxY - minY + pad * 2);

    const edgeSvg = edges
      .map((edge) => {
        const from = nodeMap.get(edge.fromNode);
        const to = nodeMap.get(edge.toNode);
        if (!from || !to) return "";
        const [x1, y1] = getCanvasAnchor(from, edge.fromSide, "right");
        const [x2, y2] = getCanvasAnchor(to, edge.toSide, "left");
        const color = resolveCanvasColor(edge.color);
        return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="2" marker-end="url(#canvas-arrow-${diagramId})" />`;
      })
      .join("");

    const nodeSvg = nodes
      .map((node) => {
        const rawLabel =
          node.label ||
          node.text ||
          (node.file ? node.file.split("/").pop()?.replace(/\.md$/i, "") : undefined) ||
          node.url ||
          "";
        const label = rawLabel.trim();
        const border = resolveCanvasColor(node.color);
        const lines = label ? label.split(/\r?\n/).slice(0, 5) : [];
        const textHtml = lines
          .map(
            (line, i) =>
              `<tspan x="${node.x + 14}" y="${node.y + 28 + i * 20}">${escapeXml(line.slice(0, 44))}</tspan>`,
          )
          .join("");
        return `<g><rect x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" rx="12" fill="#f8fafc" stroke="${border}" stroke-width="2" />${
          textHtml
            ? `<text fill="#1e293b" font-size="14" font-weight="500" font-family="${fontStackForFamily(5)}">${textHtml}</text>`
            : ""
        }</g>`;
      })
      .join("");

    const defs =
      edges.length > 0
        ? `<defs><marker id="canvas-arrow-${diagramId}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 1 2 L 9 5 L 1 8 z" fill="#6366f1" /></marker></defs>`
        : "";

    return `<figure class="excalidraw-figure" translate="no"><svg viewBox="${vbX} ${vbY} ${vbW} ${vbH}" class="excalidraw-svg" role="img" aria-label="${escapeXml(title)} Canvas diagram">${defs}${edgeSvg}${nodeSvg}</svg><figcaption class="excalidraw-caption">${escapeXml(title)} — Canvas</figcaption></figure>`;
  } catch {
    return "";
  }
}
