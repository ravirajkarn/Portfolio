import fs from "node:fs";
import path from "node:path";
import type { APIRoute } from "astro";
import { isExcludedAssetPath } from "../../features/notes/exclusions";
import { getNotesGraph } from "../../features/notes/repository";

export const prerender = true;

const MIME_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml; charset=utf-8",
  ".pdf": "application/pdf",
  ".mp4": "video/mp4",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".cc": "text/plain; charset=utf-8",
  ".cpp": "text/plain; charset=utf-8",
  ".c": "text/plain; charset=utf-8",
  ".h": "text/plain; charset=utf-8",
  ".hpp": "text/plain; charset=utf-8",
  ".cmake": "text/plain; charset=utf-8",
  ".ui": "application/xml; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".tar": "application/x-tar",
  ".7z": "application/x-7z-compressed",
  ".canvas": "application/json; charset=utf-8",
  ".base": "text/plain; charset=utf-8",
};

export function getStaticPaths() {
  const graph = getNotesGraph();
  return graph.assets.map((asset) => ({
    params: { asset: asset.relativePath },
    props: { relativePath: asset.relativePath, ext: asset.ext },
  }));
}

export const GET: APIRoute = ({ props }) => {
  const relativePath = String(props.relativePath);
  if (isExcludedAssetPath(relativePath)) {
    return new Response("Not found", { status: 404 });
  }
  const vaultRoot = path.resolve(process.cwd(), "src/content/notes");
  const targetPath = path.resolve(vaultRoot, relativePath);

  if (!targetPath.startsWith(`${vaultRoot}${path.sep}`) || !fs.existsSync(targetPath)) {
    return new Response("Not found", { status: 404 });
  }

  const buffer = fs.readFileSync(targetPath);
  const contentType = MIME_TYPES[String(props.ext).toLowerCase()] ?? "application/octet-stream";

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
};
