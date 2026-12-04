import { describe, expect, it } from "vite-plus/test";
import LZString from "lz-string";
import {
  extractNoteTitle,
  parseRawMarkdownNote,
  toNoteSlug,
} from "../../src/features/notes/frontmatter.ts";
import { buildNotesGraph } from "../../src/features/notes/repository.ts";
import { isExcludedNotePath } from "../../src/features/notes/vault.ts";

describe("notes frontmatter & slug helpers", () => {
  it("parses YAML-style frontmatter with spaces in keys and multiline tag arrays", () => {
    const raw = `---
Author: Sumit Kumar
Date Created: 2025-07-26T13:50:00
tags:
  - Cpp
  - Index
---
# C++ Index

Welcome to C++.`;
    const parsed = parseRawMarkdownNote(raw);
    expect(parsed.frontmatter.Author).toBe("Sumit Kumar");
    expect(parsed.frontmatter["Date Created"]).toBe("2025-07-26T13:50:00");
    expect(parsed.frontmatter.tags).toEqual(["Cpp", "Index"]);
    expect(extractNoteTitle(parsed.frontmatter.title, parsed.body, "Cpp/Cpp Index.md")).toBe(
      "C++ Index",
    );
    expect(
      extractNoteTitle(
        undefined,
        "# [**drogon**](https://drogon.org/)\nDrogon framework",
        "Cpp/Libraries/drogon.md",
      ),
    ).toBe("drogon");
    expect(extractNoteTitle(undefined, "```bash\n# comment\n```", "Linux/cron.md")).toBe("Cron");
  });

  it("converts Obsidian paths including C++ and parentheses into clean URL-safe slugs", () => {
    expect(toNoteSlug("Cpp/C++ Tool.md")).toBe("cpp/cpp-tool");
    expect(toNoteSlug("Cpp/Isalpha() and isdigit().md")).toBe("cpp/isalpha-and-isdigit");
    expect(toNoteSlug("Sumit Kumar.md")).toBe("sumit-kumar");
  });

  it("excludes vault templates, assets, drafts, and README files while keeping Excalidraw notes", () => {
    expect(isExcludedNotePath("README.md")).toBe(true);
    expect(isExcludedNotePath("Assets/Templates/Function.md")).toBe(true);
    expect(isExcludedNotePath("Excalidraw/Drawing.excalidraw.md")).toBe(false);
    expect(isExcludedNotePath("_drafts/idea.md")).toBe(true);
    expect(isExcludedNotePath("Cpp/RAII.md")).toBe(false);
  });
});

describe("notes graph, Obsidian syntax & security", () => {
  it("connects wikilinks, relative markdown links, embeds, callouts, and backlinks", () => {
    const graph = buildNotesGraph({
      notes: [
        {
          relativePath: "Sumit Kumar.md",
          raw: `---
Date Created: 2025-01-01T10:00:00
tags:
  - Index
---
# Master Index

Start with [[Cpp Index|C++ Guide]] or [Lambda](Lambda%20Function.md).

> ![[Project Index]]
`,
        },
        {
          relativePath: "Cpp/Cpp Index.md",
          raw: `---
tags: [Cpp]
---
# C++ Index

See [[Lambda Function#Capture List|Captures]].
`,
        },
        {
          relativePath: "Cpp/Lambda Function.md",
          raw: `---
tags: [Cpp]
---
# Lambda Function

## Capture List

\`\`\`cpp
auto add = [](int a, int b) { return a + b; };
\`\`\`

> [!warning] Lifetime Note
> Avoid dangling references in async callbacks.

![[diagram.png]]
![[buttons.cc]]

| Mode | Meaning |
| --- | --- |
| \`[=]\` | By value |

[Bad Link](javascript:alert(1))
`,
        },
        {
          relativePath: "Projects/Project Index.md",
          raw: `# Project Index

Featured builds and architecture studies.
`,
        },
      ],
      assets: [
        {
          relativePath: "Assets/diagram.png",
          assetUrl: "/notes-assets/Assets/diagram.png",
          ext: ".png",
        },
        {
          relativePath: "Assets/Gtk_Buttons/buttons.cc",
          assetUrl: "/notes-assets/Assets/Gtk_Buttons/buttons.cc",
          ext: ".cc",
          content: "int main() { return 0; }",
        },
      ],
    });

    expect(graph.notes).toHaveLength(4);
    expect(graph.entrySlug).toBe("sumit-kumar");

    const master = graph.bySlug.get("sumit-kumar");
    const cppIndex = graph.bySlug.get("cpp/cpp-index");
    const lambda = graph.bySlug.get("cpp/lambda-function");
    const projects = graph.bySlug.get("projects/project-index");

    expect(master?.outgoingSlugs).toEqual(
      expect.arrayContaining(["cpp/cpp-index", "cpp/lambda-function", "projects/project-index"]),
    );
    expect(cppIndex?.backlinkSlugs).toContain("sumit-kumar");
    expect(projects?.backlinkSlugs).toContain("sumit-kumar");
    expect(lambda?.backlinkSlugs).toEqual(expect.arrayContaining(["sumit-kumar", "cpp/cpp-index"]));

    // Code block lambda capture syntax was preserved, not parsed as a link
    expect(lambda?.html).toContain("auto add = [](int a, int b) { return a + b; };");
    expect(lambda?.html).toContain('<pre translate="no" class="notranslate"');
    // Embedded image & code file resolved cleanly
    expect(lambda?.html).toContain('src="/notes-assets/Assets/diagram.png"');
    expect(lambda?.html).toContain('alt="diagram"');
    expect(lambda?.html).toContain("// buttons.cc");
    // Callout transformed cleanly
    expect(lambda?.html).toContain('class="note-callout" data-callout="warning"');
    // Headings shifted so body contains <h2> (never duplicate <h1>) and TOC extracted
    expect(lambda?.html).not.toContain("<h1");
    expect(lambda?.toc).toEqual([{ depth: 3, id: "capture-list", text: "Capture List" }]);
    // Tables wrapped for 360px overflow safety
    expect(lambda?.html).toContain('<div class="note-table-wrap" tabindex="0"><table>');
    // Dangerous protocols stripped
    expect(lambda?.html).not.toContain("javascript:alert");
  });

  it("renders compressed Excalidraw drawings and Obsidian canvas embeds as SVG diagrams", () => {
    const scene = {
      type: "excalidraw",
      elements: [
        {
          id: "r1",
          type: "rectangle",
          x: 0,
          y: 0,
          width: 160,
          height: 80,
          strokeColor: "#1e1e1e",
          backgroundColor: "#a5d8ff",
          roundness: { type: 3 },
        },
        {
          id: "t1",
          type: "text",
          x: 20,
          y: 30,
          width: 120,
          height: 24,
          strokeColor: "#1e1e1e",
          text: "Worker Queue",
          fontSize: 16,
          textAlign: "center",
        },
        {
          id: "a1",
          type: "arrow",
          x: 160,
          y: 40,
          points: [
            [0, 0],
            [80, 0],
          ],
          strokeColor: "#1e1e1e",
          endArrowhead: "arrow",
        },
      ],
    };
    const compressed = LZString.compressToBase64(JSON.stringify(scene));

    const graph = buildNotesGraph({
      notes: [
        {
          relativePath: "Projects/Arch.excalidraw.md",
          raw: `---
excalidraw-plugin: parsed
tags: [excalidraw]
---
==⚠  Switch to EXCALIDRAW VIEW in the MORE OPTIONS menu of this document. ⚠==

# Overview
Real markdown stays visible.

# Excalidraw Data

## Text Elements
Worker Queue ^t1

%%
## Drawing
\`\`\`compressed-json
${compressed}
\`\`\`
%%
`,
        },
        {
          relativePath: "Conan/pangomm.md",
          raw: `# pangomm
![[Pangomm.canvas]]
`,
        },
      ],
      assets: [
        {
          relativePath: "Conan/Pangomm.canvas",
          assetUrl: "/notes-assets/Conan/Pangomm.canvas",
          ext: ".canvas",
          content: JSON.stringify({
            nodes: [
              {
                id: "n1",
                x: 0,
                y: 0,
                width: 200,
                height: 80,
                type: "text",
                text: "Download pangomm",
              },
              {
                id: "n2",
                x: 300,
                y: 0,
                width: 200,
                height: 80,
                type: "text",
                text: "Build glibmm",
              },
            ],
            edges: [{ id: "e1", fromNode: "n1", toNode: "n2" }],
          }),
        },
      ],
    });

    const arch = graph.bySlug.get("projects/arch-excalidraw");
    expect(arch?.html).toContain("<svg viewBox=");
    expect(arch?.html).toContain("Worker Queue");
    expect(arch?.html).toContain("Real markdown stays visible.");
    expect(arch?.html).not.toContain("Switch to EXCALIDRAW VIEW");
    expect(arch?.html).not.toContain(compressed);

    const pangomm = graph.bySlug.get("conan/pangomm");
    expect(pangomm?.html).toContain("<svg viewBox=");
    expect(pangomm?.html).toContain("Download pangomm");
  });
});
