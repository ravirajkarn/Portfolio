function stripQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function parseFrontmatterScalar(raw: string): unknown {
  const trimmed = raw.trim();
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    const inner = trimmed.slice(1, -1).trim();
    if (!inner) return [];
    return inner.split(",").map(stripQuotes).filter(Boolean);
  }
  return stripQuotes(trimmed);
}

/** Parse YAML-style frontmatter and markdown body from raw note text without compiling assets. */
export function parseRawMarkdownNote(raw: string): {
  frontmatter: Record<string, unknown>;
  body: string;
} {
  const normalized = raw.replace(/^\uFEFF/, "");
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(normalized);
  if (!match) {
    return { frontmatter: {}, body: normalized };
  }

  const frontmatter: Record<string, unknown> = {};
  const lines = match[1].split(/\r?\n/);
  let currentListKey: string | null = null;

  for (const line of lines) {
    const listItem = /^\s*-\s+(.+)$/.exec(line);
    if (listItem && currentListKey) {
      const existing = frontmatter[currentListKey];
      const list = Array.isArray(existing) ? existing : [];
      list.push(stripQuotes(listItem[1]));
      frontmatter[currentListKey] = list;
      continue;
    }

    const kv = /^([A-Za-z0-9 _-]+?)\s*:\s*(.*)$/.exec(line);
    if (!kv) {
      currentListKey = null;
      continue;
    }

    const key = kv[1].trim();
    const rest = kv[2];
    if (!rest.trim()) {
      frontmatter[key] = [];
      currentListKey = key;
    } else {
      frontmatter[key] = parseFrontmatterScalar(rest);
      currentListKey = null;
    }
  }

  return {
    frontmatter,
    body: normalized.slice(match[0].length),
  };
}

function stripInlineMarkdown(text: string): string {
  return text
    .replace(/\u00a0/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2")
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/\\([#*_<>[\]\\`~|])/g, "$1")
    .replace(/(\*\*|__|~~|==|`)/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Resolve a display title from frontmatter, first Markdown `# Heading`, or filename. */
export function extractNoteTitle(
  frontmatterTitle: unknown,
  body: string | undefined,
  relativePath: string,
): string {
  if (typeof frontmatterTitle === "string" && frontmatterTitle.trim()) {
    return stripInlineMarkdown(frontmatterTitle);
  }
  if (body) {
    const withoutCode = body.replace(/```[\s\S]*?```|~~~[\s\S]*?~~~/g, "");
    const headingMatch = /^\s*#\s+(.+)$/m.exec(withoutCode);
    if (headingMatch?.[1]) {
      const cleaned = stripInlineMarkdown(headingMatch[1]);
      if (cleaned && !/^Excalidraw Data$/i.test(cleaned)) return cleaned;
    }
  }
  const tail = relativePath.split("/").pop() ?? relativePath;
  return tail
    .replace(/\.excalidraw\.md$/i, "")
    .replace(/\.md$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function cleanPlainDescription(text: string): string {
  return text
    .replace(/^==⚠\s*Switch to EXCALIDRAW VIEW[\s\S]*?(?:\r?\n|$)/gim, " ")
    .replace(/# Excalidraw Data[\s\S]*$/m, " ")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[\[[^\]]+\]\]/g, " ")
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2")
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#.*$/gm, "")
    .replace(/^>\s*\[![^\]]+\].*$/gm, "")
    .replace(/\[[ xX]\]/g, " ")
    .replace(/\\([#*_<>[\]\\`~|])/g, "$1")
    .replace(/[*_`>#~|=\u00a0]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function clampMetaDescription(plain: string, maxLength = 160): string {
  if (plain.length <= maxLength) return plain;
  return `${plain.slice(0, maxLength - 3).trimEnd()}...`;
}

/** Build a short plain-text summary (<= 160 chars) from frontmatter description or note body. */
export function extractNoteDescription(
  frontmatterDescription: unknown,
  body: string,
  fallback: string,
): string {
  if (typeof frontmatterDescription === "string" && frontmatterDescription.trim()) {
    const cleaned = cleanPlainDescription(frontmatterDescription);
    if (cleaned) return clampMetaDescription(cleaned);
  }
  const plain = cleanPlainDescription(body);
  if (!plain) return clampMetaDescription(cleanPlainDescription(fallback) || fallback);
  return clampMetaDescription(plain, 155);
}

/** Convert an arbitrary path segment or heading into a lowercase URL-safe slug. */
export function slugifySegment(value: string): string {
  const normalized = value
    .replace(/C\+\+/gi, "cpp")
    .replace(/\+\+/g, "pp")
    .replace(/\+/g, " plus ")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return normalized || "note";
}

/** Convert a relative note path (e.g. `Cpp/C++ Tool.md`) into a clean route slug (`cpp/cpp-tool`). */
export function toNoteSlug(relativePath: string): string {
  const clean = relativePath
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .replace(/\.excalidraw\.md$/i, ".excalidraw")
    .replace(/\.md$/i, "");
  return clean
    .split("/")
    .filter(Boolean)
    .map((segment) => slugifySegment(segment))
    .join("/");
}

/** Estimate reading time in minutes (minimum 1 min). */
export function estimateReadingMinutes(body: string): number {
  const words = body.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}
