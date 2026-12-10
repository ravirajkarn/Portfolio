import type { SatteriProcessorOptions } from "@astrojs/markdown-satteri";

type SatteriMdastPlugin = NonNullable<SatteriProcessorOptions["mdastPlugins"]>[number];
type SatteriHastPlugin = NonNullable<SatteriProcessorOptions["hastPlugins"]>[number];

function containsDepth1Heading(node: {
  type: string;
  depth?: number;
  children?: unknown[];
}): boolean {
  if (node.type === "heading" && node.depth === 1) return true;
  if (!Array.isArray(node.children)) return false;
  for (const child of node.children) {
    if (
      typeof child === "object" &&
      child !== null &&
      containsDepth1Heading(child as { type: string; depth?: number; children?: unknown[] })
    ) {
      return true;
    }
  }
  return false;
}

function isUnsafeUrlValue(raw: unknown): boolean {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim().toLowerCase();
  return (
    trimmed.startsWith("javascript:") ||
    trimmed.startsWith("vbscript:") ||
    trimmed.startsWith("data:text/html")
  );
}

function normalizeClassList(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.filter((v): v is string => typeof v === "string");
  }
  if (typeof raw === "string") {
    return raw.split(/\s+/).filter(Boolean);
  }
  return [];
}

/**
 * Sätteri MDAST plugin preserving single-`<h1>` document structure:
 * when a Markdown/MDX post includes `# Heading`, shifts all headings down by 1 (clamped at `<h6>`)
 * so both the extracted Astro TOC and rendered HTML share identical heading levels.
 */
export function satteriBlogHeadingsPlugin(): SatteriMdastPlugin {
  return {
    name: "blog-headings",
    before(root, ctx) {
      ctx.data.shiftHeadings = containsDepth1Heading(root);
    },
    heading(node, ctx) {
      if (!ctx.data.shiftHeadings || typeof node.depth !== "number") return;
      ctx.setField(
        node,
        "depth",
        Math.min(6, Math.max(2, node.depth + 1)) as 1 | 2 | 3 | 4 | 5 | 6,
      );
    },
  };
}

/**
 * Sätteri HAST plugin enforcing `translate="no"` on code blocks/inline code,
 * overflow-safe `360px` table wrappers, and unsafe URL/element hygiene.
 */
export function satteriBlogMarkupPlugin(): SatteriHastPlugin {
  return {
    name: "blog-markup",
    element: [
      {
        filter: ["pre", "code"],
        visit(node, ctx) {
          ctx.setProperty(node, "translate", "no");
          const classes = normalizeClassList(node.properties?.className);
          if (!classes.includes("notranslate")) {
            ctx.setProperty(node, "className", [...classes, "notranslate"]);
          }
        },
      },
      {
        filter: ["table"],
        visit(node, ctx) {
          const classes = normalizeClassList(node.properties?.className);
          if (classes.includes("blog-table-wrapped")) return;
          ctx.setProperty(node, "className", [...classes, "blog-table-wrapped"]);
          ctx.wrapNode(node, {
            type: "element",
            tagName: "div",
            properties: { className: ["my-6", "w-full", "overflow-x-auto"] },
            children: [],
          });
        },
      },
      {
        filter: ["a", "img"],
        visit(node, ctx) {
          if (isUnsafeUrlValue(node.properties?.href)) {
            ctx.setProperty(node, "href", null);
          }
          if (isUnsafeUrlValue(node.properties?.src)) {
            ctx.setProperty(node, "src", null);
          }
        },
      },
      {
        filter: ["script", "iframe", "object", "embed"],
        visit(node, ctx) {
          ctx.removeNode(node);
        },
      },
    ],
  };
}
