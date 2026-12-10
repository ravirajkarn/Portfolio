// @ts-check
import fs from "node:fs";
import path from "node:path";
import { satteri } from "@astrojs/markdown-satteri";
import mdx from "@astrojs/mdx";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";
import { CUSTOM_BLOG_POSTS } from "./src/features/blog/custom-posts.ts";
import {
  satteriBlogHeadingsPlugin,
  satteriBlogMarkupPlugin,
} from "./src/features/blog/markdown.ts";

/** @param {string} raw */
function normalizeSlugForSitemap(raw) {
  return raw
    .replace(/\.(md|mdx)$/i, "")
    .replace(/^\/+|\/+$/g, "")
    .split("/")
    .map((seg) =>
      seg
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, ""),
    )
    .filter(Boolean)
    .join("/");
}

/** @returns {Set<string>} */
function collectNoindexBlogPaths() {
  /** @type {Set<string>} */
  const paths = new Set();
  for (const custom of CUSTOM_BLOG_POSTS) {
    if (custom.noindex || custom.draft) {
      const slug = normalizeSlugForSitemap(custom.slug);
      paths.add(custom.lang === "hi" ? `/Portfolio/hi/blog/${slug}` : `/Portfolio/blog/${slug}`);
    }
  }

  const blogDir = path.resolve("./src/content/blog");
  if (!fs.existsSync(blogDir)) return paths;

  /** @param {string} dir @param {string} relDir */
  const walk = (dir, relDir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith(".") || entry.name === "_drafts") continue;
      const fullPath = path.join(dir, entry.name);
      const nextRel = relDir ? `${relDir}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(fullPath, nextRel);
        continue;
      }
      if (!/\.(md|mdx)$/i.test(entry.name) || entry.name.toLowerCase() === "readme.md") continue;
      const raw = fs.readFileSync(fullPath, "utf8");
      const fmMatch = /^---\r?\n([\s\S]*?)\r?\n---/.exec(raw);
      if (!fmMatch) continue;
      const fm = fmMatch[1];
      if (!/^\s*noindex\s*:\s*true\b/m.test(fm)) continue;
      const slugMatch = /^\s*slug\s*:\s*(.+)$/m.exec(fm);
      const langMatch = /^\s*lang\s*:\s*["']?(hi|en)["']?/m.exec(fm);
      const slug = normalizeSlugForSitemap(
        slugMatch ? slugMatch[1].replace(/^["']|["']$/g, "").trim() : nextRel,
      );
      const lang = langMatch?.[1] === "hi" ? "hi" : "en";
      paths.add(lang === "hi" ? `/Portfolio/hi/blog/${slug}` : `/Portfolio/blog/${slug}`);
    }
  };
  walk(blogDir, "");
  return paths;
}

const noindexBlogPaths = collectNoindexBlogPaths();

// https://astro.build/config
export default defineConfig({
  site: "https://ravirajkarn.github.io",
  base: "/Portfolio",
  trailingSlash: "ignore",
  i18n: {
    locales: ["en", "hi"],
    defaultLocale: "en",
    routing: {
      prefixDefaultLocale: false,
    },
  },
  markdown: {
    shikiConfig: {
      theme: "css-variables",
    },
    processor: satteri({
      mdastPlugins: [satteriBlogHeadingsPlugin()],
      hastPlugins: [satteriBlogMarkupPlugin()],
    }),
  },
  integrations: [
    react(),
    mdx(),
    sitemap({
      i18n: {
        defaultLocale: "en",
        locales: {
          en: "en-US",
          hi: "hi-IN",
        },
      },
      filter: (page) => {
        const pathname = new URL(page).pathname.replace(/\/+$/, "");
        if (
          pathname === "/Portfolio/pagefind" ||
          pathname.startsWith("/Portfolio/pagefind/") ||
          pathname === "/Portfolio/particles" ||
          pathname.startsWith("/Portfolio/particles/") ||
          pathname.startsWith("/Portfolio/notes-assets/") ||
          /\.json$/i.test(pathname)
        ) {
          return false;
        }
        if (/\/(404|500)$/.test(pathname) || pathname.endsWith("/rss.xml")) return false;
        if (noindexBlogPaths.has(pathname)) return false;
        return true;
      },
    }),
  ],
  vite: {
    plugins: [
      tailwindcss(),
      {
        name: "serve-dev-pagefind",
        configureServer(server) {
          const pagefindDir = path.resolve("./dist/pagefind");
          /** @type {Record<string, string>} */
          const mimeTypes = {
            ".js": "application/javascript; charset=utf-8",
            ".css": "text/css; charset=utf-8",
            ".json": "application/json; charset=utf-8",
            ".wasm": "application/wasm",
            ".pagefind": "application/octet-stream",
            ".pf_meta": "application/octet-stream",
            ".pf_index": "application/octet-stream",
            ".pf_fragment": "application/octet-stream",
          };
          server.middlewares.use("/Portfolio/pagefind", (req, res, next) => {
            if (!req.url || (req.method !== "GET" && req.method !== "HEAD")) {
              next();
              return;
            }
            const rawRel = decodeURIComponent(req.url.split("?")[0]).replace(/^\/+/, "");
            if (!rawRel) {
              next();
              return;
            }
            const resolved = path.resolve(pagefindDir, rawRel);
            if (!resolved.startsWith(`${pagefindDir}${path.sep}`)) {
              next();
              return;
            }
            if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
              next();
              return;
            }
            const ext = path.extname(resolved).toLowerCase();
            res.setHeader("Content-Type", mimeTypes[ext] ?? "application/octet-stream");
            res.setHeader("Cache-Control", "no-cache");
            if (req.method === "HEAD") {
              res.end();
              return;
            }
            fs.createReadStream(resolved).pipe(res);
          });
        },
      },
    ],
  },
});
