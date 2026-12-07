import { withBase } from "../../i18n/base.ts";
import { extractExcalidrawFromNote } from "./excalidraw.ts";
import {
  estimateReadingMinutes,
  extractNoteDescription,
  extractNoteTitle,
  parseRawMarkdownNote,
  toNoteSlug,
} from "./frontmatter.ts";
import { renderNoteMarkdown, type NoteLookupEntry, type VaultIndex } from "./render.ts";
import type {
  NoteDocument,
  NoteFolderGroup,
  NotesGraph,
  NoteSummary,
  RawVaultInput,
} from "./types.ts";
import { isExcludedAssetPath, isExcludedNotePath } from "./exclusions.ts";
import { loadNotesVaultFromDisk } from "./vault.ts";

function formatFolderLabel(folder: string): string {
  if (folder === "root") return "General";
  return folder.replace(/[-_]+/g, " ");
}

function parseDateIso(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const parsed = new Date(value.trim());
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

function toSummary(doc: NoteDocument): NoteSummary {
  return {
    slug: doc.slug,
    href: doc.href,
    sourcePath: doc.sourcePath,
    title: doc.title,
    description: doc.description,
    folder: doc.folder,
    folderLabel: doc.folderLabel,
    tags: doc.tags,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    lang: doc.lang,
    published: doc.published,
    readingMinutes: doc.readingMinutes,
    outgoingSlugs: doc.outgoingSlugs,
    backlinkSlugs: doc.backlinkSlugs,
  };
}

/** Build the complete connected notes graph from raw vault notes and assets. */
export function buildNotesGraph(input: RawVaultInput): NotesGraph {
  const usedSlugs = new Set<string>();

  const allocateSlug = (relativePath: string): string => {
    const base = toNoteSlug(relativePath);
    let candidate = base;
    let suffix = 2;
    while (usedSlugs.has(candidate)) {
      candidate = `${base}-${suffix++}`;
    }
    usedSlugs.add(candidate);
    return candidate;
  };

  interface ParsedDraft {
    slug: string;
    href: string;
    sourcePath: string;
    title: string;
    description: string;
    folder: string;
    folderLabel: string;
    tags: string[];
    createdAt?: string;
    updatedAt?: string;
    lang: string;
    published: boolean;
    readingMinutes: number;
    rawBody: string;
    diagramHtml: string;
  }

  const drafts: ParsedDraft[] = [];
  const byPath = new Map<string, NoteLookupEntry>();
  const byBasename = new Map<string, NoteLookupEntry[]>();

  for (const item of input.notes) {
    if (isExcludedNotePath(item.relativePath)) continue;
    const { frontmatter: fm, body } = parseRawMarkdownNote(item.raw);
    if (fm.published === false || fm.draft === true) continue;

    const slug = allocateSlug(item.relativePath);
    const href = withBase(`/notes/${slug}`);
    const title = extractNoteTitle(fm.title, body, item.relativePath);
    const excalidraw = extractExcalidrawFromNote(body, fm, title, slug);
    const fallbackDesc = excalidraw.textSummary
      ? excalidraw.textSummary.length > 155
        ? `${excalidraw.textSummary.slice(0, 152).trimEnd()}...`
        : excalidraw.textSummary
      : `${title} — technical note.`;
    const description = extractNoteDescription(
      fm.description,
      excalidraw.cleanedMarkdown,
      fallbackDesc,
    );
    const parts = item.relativePath.split("/");
    const folder = parts.length > 1 ? parts[0] : "root";
    const tags = Array.isArray(fm.tags)
      ? fm.tags.filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      : [];
    const createdAt = parseDateIso(fm["Date Created"] ?? fm.date ?? fm.created);
    const updatedAt = parseDateIso(fm.updated ?? fm.updatedDate) ?? createdAt;

    drafts.push({
      slug,
      href,
      sourcePath: item.relativePath,
      title,
      description,
      folder,
      folderLabel: formatFolderLabel(folder),
      tags,
      createdAt,
      updatedAt,
      lang: typeof fm.lang === "string" && fm.lang.trim() ? fm.lang.trim() : "en",
      published: fm.published !== false,
      readingMinutes: estimateReadingMinutes(
        excalidraw.cleanedMarkdown || excalidraw.textSummary || title,
      ),
      rawBody: excalidraw.cleanedMarkdown,
      diagramHtml: excalidraw.diagramHtml,
    });

    const lookup: NoteLookupEntry = {
      slug,
      href,
      title,
      sourcePath: item.relativePath,
      excerpt: description,
      diagramHtml: excalidraw.diagramHtml || undefined,
    };

    const lowerPath = item.relativePath.toLowerCase();
    byPath.set(lowerPath, lookup);
    byPath.set(lowerPath.replace(/\.md$/i, ""), lookup);

    const base = (parts.pop() ?? item.relativePath).toLowerCase();
    const baseNoExt = base.replace(/\.md$/i, "");
    const baseNoExcalidraw = base.replace(/\.excalidraw\.md$/i, "");
    for (const key of new Set([base, baseNoExt, baseNoExcalidraw])) {
      const list = byBasename.get(key) ?? [];
      list.push(lookup);
      byBasename.set(key, list);
    }
  }

  const safeAssets = input.assets.filter((asset) => !isExcludedAssetPath(asset.relativePath));
  const assetsByPath = new Map<string, (typeof input.assets)[number]>();
  const assetsByBasename = new Map<string, Array<(typeof input.assets)[number]>>();
  for (const asset of safeAssets) {
    assetsByPath.set(asset.relativePath.toLowerCase(), asset);
    const base = (asset.relativePath.split("/").pop() ?? asset.relativePath).toLowerCase();
    const list = assetsByBasename.get(base) ?? [];
    list.push(asset);
    assetsByBasename.set(base, list);
  }

  const vaultIndex: VaultIndex = {
    byPath,
    byBasename,
    assetsByPath,
    assetsByBasename,
  };

  const docs: NoteDocument[] = drafts.map((draft) => {
    const rendered = renderNoteMarkdown(
      draft.rawBody,
      draft.sourcePath,
      vaultIndex,
      draft.title,
      draft.diagramHtml,
    );
    return {
      ...draft,
      html: rendered.html,
      toc: rendered.toc,
      outgoingSlugs: rendered.outgoingSlugs.filter((s) => s !== draft.slug),
      backlinkSlugs: [],
      outgoingNotes: [],
      backlinks: [],
      relatedNotes: [],
    };
  });

  const bySlug = new Map<string, NoteDocument>(docs.map((doc) => [doc.slug, doc]));

  for (const doc of docs) {
    for (const targetSlug of doc.outgoingSlugs) {
      const target = bySlug.get(targetSlug);
      if (target && !target.backlinkSlugs.includes(doc.slug)) {
        target.backlinkSlugs.push(doc.slug);
      }
    }
  }

  const summaries = new Map<string, NoteSummary>(docs.map((doc) => [doc.slug, toSummary(doc)]));

  for (const doc of docs) {
    doc.outgoingNotes = doc.outgoingSlugs
      .map((s) => summaries.get(s))
      .filter((s): s is NoteSummary => Boolean(s));
    doc.backlinks = doc.backlinkSlugs
      .map((s) => summaries.get(s))
      .filter((s): s is NoteSummary => Boolean(s));
  }

  const folderMap = new Map<string, NoteDocument[]>();
  for (const doc of docs) {
    const group = folderMap.get(doc.folder) ?? [];
    group.push(doc);
    folderMap.set(doc.folder, group);
  }

  for (const doc of docs) {
    const siblings = (folderMap.get(doc.folder) ?? [])
      .filter((other) => other.slug !== doc.slug)
      .slice(0, 6)
      .map((other) => summaries.get(other.slug))
      .filter((s): s is NoteSummary => Boolean(s));
    doc.relatedNotes = siblings;
  }

  const folderGroups: NoteFolderGroup[] = Array.from(folderMap.entries())
    .map(([folder, items]) => ({
      folder,
      label: formatFolderLabel(folder),
      count: items.length,
      notes: items
        .map((d) => summaries.get(d.slug))
        .filter((s): s is NoteSummary => Boolean(s))
        .sort((a, b) => a.title.localeCompare(b.title)),
    }))
    .sort((a, b) => {
      if (a.folder === "root") return -1;
      if (b.folder === "root") return 1;
      return b.count - a.count || a.label.localeCompare(b.label);
    });

  const totalConnections = docs.reduce((sum, doc) => sum + doc.outgoingSlugs.length, 0);
  const entryDoc =
    docs.find((d) => d.slug === "sumit-kumar") ?? docs.find((d) => d.folder === "root") ?? docs[0];

  return {
    notes: docs,
    bySlug,
    folderGroups,
    assets: [...safeAssets],
    totalConnections,
    entrySlug: entryDoc?.slug,
  };
}

let cachedGraph: NotesGraph | null = null;

/** Get the cached connected notes graph loaded from `src/content/notes/`. */
export function getNotesGraph(): NotesGraph {
  if (!cachedGraph) {
    cachedGraph = buildNotesGraph(loadNotesVaultFromDisk());
  }
  return cachedGraph;
}
