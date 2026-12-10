---
title: "Working with AGS: Migrating Hyprland from Quickshell to Velo"
description: "Why I replaced a 300 MB Quickshell desktop environment on Hyprland with a custom lightweight AGS (Aylur's Gtk Shell) and TypeScript shell named velo."
pubDate: 2026-11-15T11:45:53+05:30
Author: Sumit Kumar
Email: ravirajkarn21@gmail.com
lang: en
draft: false
slug: working-with-ags
articleType: TechArticle
tags:
  - Js
  - ts
  - Linux
---

# Why we are here?

Building your own desktop environment on **Hyprland** is a rite of passage. Recently, I stumbled upon [angelobdev’s dotfiles](https://github.com/angelobdev/dotfiles). Even though it's vibe-coded, the visual execution is awesome, and I immediately wanted that level of cohesion in my own setup.

Then I opened my system monitor.

The setup relies on **Quickshell** to power everything—the bar, control center, settings, and desktop widgets. Sitting completely idle, the shell was hogging **nearly 300 MB of RAM**.

For me, that’s a hard pass. On my Arch setup, 300 MB is roughly the footprint of the Linux kernel itself. Comparing a Qt/QML shell to the kernel might not be completely fair, but my engineering brain refuses to ignore it. To me, good engineering is about constraint: how much performance and beauty can you extract from as few resources as possible?

So, that’s why we are here. I’m taking the visual inspiration I loved and re-engineering the entire desktop experience using **AGS (Aylur's Gtk Shell)**—chasing the same sleek workflow, without the heavyweight RAM tax.

# Journey to migrate to AGS

## Initial setup

- my project name will be **velo**

dependency:

- install AGS in your system.
  ags dependency:

```bash
sudo pacman -Syu \
    npm meson ninja go gobject-introspection \
    gtk3 gtk-layer-shell \
    gtk4 gtk4-layer-shell
```

build from source:

```zsh
git clone https://github.com/aylur/ags.git
cd ags
npm install
meson setup build
meson install -C build
```

- install **Astal**

```zsh
git clone https://github.com/aylur/astal.git
cd astal
cd lib/astal/io
meson setup build
meson install -C build
cd ../
cd gtk3
meson setup build
meson install -C build
cd ../
cd gtk4
meson setup build
meson install -C build
```

- In initiated **pnpm**:

```zsh
pnpm init
```

remove "devEngines" : In simple terms it is not require. it strictly enforce runtime requirements before running command or install. allowed package npm or pnpm.

- create necessary types:

```zsh
  ags types -d .
```

- Install **Gnim**

```zsh
sudo pacman -Syu gjs gtk4
pnpm install gnim
pnpm install  @girs/gtk-4.0 @girs/gjs -D
```

- I am using **ESBuild**, **sass** and **typescrip**.

```zsh
pnpm install -D esbuild sass typescript
pnpm approve-builds
pnpm tsc --init
```

- installing **gjs**

```zsh
pnpm install -g @ts-for-gir/cli
```

generate necessary types

```zsh
ts-for-gir generate Gtk-4.0                          # generate types for a single module
ts-for-gir generate Gtk-4.0 --reporter               # with diagnostics
ts-for-gir analyze -f ./ts-for-gir-report.json       # inspect the report
ts-for-gir --help
```

- add **ags** in package.json file. the package.json file will look like this.

```json
{
  "name": "velo",
  "version": "1.0.0",
  "description": "",
  "main": "index.js",
  "type": "module",
  "author": "",
  "license": "ISC",
  "scripts": {
    "test": "echo \"Error: no test specified\" && exit 1"
  },
  "devDependencies": {
    "@girs/gjs": "^5.6.0",
    "@girs/gtk-4.0": "^5.6.0",
    "esbuild": "^0.28.2",
    "sass": "^1.108.2",
    "typescript": "^7.0.2"
  },
  "dependencies": {
    "ags": "link:/usr/share/ags/js",
    "gnim": "^1.9.1"
  },
  "packageManager": "pnpm@12.21.0"
}
```

- remove react/jsx-runtime. tsconfig.json will look like this

```json
{
  "compilerOptions": {
    "declaration": true,
    "declarationMap": true,
    "isolatedModules": true,
    "jsx": "react-jsx",
    "jsxImportSource": "ags/gtk4",
    "module": "ES2022",
    "moduleDetection": "force",
    "moduleResolution": "Bundler",
    "outDir": "./dist",
    "rootDir": "./src",
    "skipLibCheck": true,
    "sourceMap": true,
    "strict": true,
    "target": "ES2020",
    "lib": ["ES2023"]
  }
}
```

- create build scrip.
  scripts/build.sh

```bash
./node_modules/.bin/sass src/style.scss dist/style.css
./node_modules/.bin/esbuild --bundle src/app.ts \
--outdir=dist \
--external:gi://* \
--external:resource://* \
--external:system \
--external:gettext \
--external:console \
--external:cairo \
--format=esm \
--sourcemap=inline
```

add script in package.json

```json
"scripts": {
	"build": "bash scripts/build.sh && gjs -m dist/app.js",
},
```

- for starting point.
  src/widget/Bar.jsx

```tsx
import app from "ags/gtk4/app";
import { Astal, Gtk, Gdk } from "ags/gtk4";
import { execAsync } from "ags/process";
import { createPoll } from "ags/time";

export default function Bar(gdkmonitor: Gdk.Monitor) {
  const time = createPoll("", 1000, "date");
  const { TOP, LEFT, RIGHT } = Astal.WindowAnchor;

  return (
    <window
      visible
      name="bar"
      class="Bar"
      gdkmonitor={gdkmonitor}
      exclusivity={Astal.Exclusivity.EXCLUSIVE}
      anchor={TOP | LEFT | RIGHT}
      application={app}
    >
      <centerbox cssName="centerbox">
        <button
          $type="start"
          onClicked={() => execAsync("echo hello").then(console.log)}
          hexpand
          halign={Gtk.Align.CENTER}
        >
          <label label="Welcome to AGS!" />
        </button>
        <box $type="center" />
        <menubutton $type="end" hexpand halign={Gtk.Align.CENTER}>
          <label label={time} />
          <popover>
            <Gtk.Calendar />
          </popover>
        </menubutton>
      </centerbox>
    </window>
  );
}
```

src/app.ts

```ts
import app from "ags/gtk4/app";
import Bar from "./widget/Bar";

app.start({
  css: "dist/style.css",

  main() {
    app.get_monitors().map(Bar);
  },
});
```

src/env.d.ts

```ts
declare const SRC: string;

declare module "inline:*" {
  const content: string;
  export default content;
}

declare module "*.scss" {
  const content: string;
  export default content;
}

declare module "*.blp" {
  const content: string;
  export default content;
}

declare module "*.css" {
  const content: string;
  export default content;
}
```

src/stye.scss

```scss
// https://gitlab.gnome.org/GNOME/gtk/-/blob/gtk-3-24/gtk/theme/Adwaita/_colors-public.scss
$fg-color: #{"@theme_fg_color"};
$bg-color: #{"@theme_bg_color"};

window.Bar {
  background: transparent;
  color: $fg-color;
  font-weight: bold;
  > centerbox {
    background: $bg-color;
    border-radius: 10px;
    margin: 8px;
  }

  button {
    border-radius: 8px;
    margin: 2px;
  }
}
```
