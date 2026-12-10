---
trigger: glob
globs: "src/**/*.astro"
description: "Strict semantic HTML5 landmark, navigation, native dialog, reading-zone, decorative canvas, and interactive element rules enforced whenever editing Astro components and pages."
---

# Semantic HTML5 Landmarks & Interactive Accessibility (Strict)

Follow these rules whenever creating or editing `.astro` files. Do not fall back to generic Tailwind/DaisyUI `<div>` navigation or custom `<div>` modal patterns.

## 1. Navigation Bar Rules

- **NEVER** use `<div class="navbar">`, generic `<div>` containers, or the non-standard `<navbar>` element for navigation bars.
- **ALWAYS** render primary navigation with `<header>`, `<nav aria-label="...">`, and a semantic `<ul>` / `<li>` / `<a>` link list (even if the component file is named `Navbar.astro`).
- Keep `ThemeToggle`, `ThemeSwitcher`, and `LanguageSwitcher` inside `<header>` (or a dedicated utility group inside `<nav>`) as native `<button type="button">` or `<a href>` controls with `>= 44×44px` tap targets.

### Canonical Structure

```html
<header>
  <nav aria-label="Primary">
    <a href="/">Brand</a>
    <ul>
      <li><a href="/projects">Projects</a></li>
      <li><a href="/blog">Blog</a></li>
      <li><a href="/notes">Notes</a></li>
      <li><a href="/why-me">Why Me</a></li>
      <li><a href="/about">About</a></li>
    </ul>
  </nav>
</header>
```

## 2. Page Landmark, Reading Zone & Document Structure Rules

- Every page **MUST** contain:
  - One `<header>` for top-level site navigation.
  - One `<main id="main-content">` (linked from a keyboard-accessible skip link) holding primary page content (`z-10+`).
  - One `<footer>` for site-wide footer metadata and links.
- Wrap self-contained entries (blog posts, notes, project cards) in `<article>`, thematic groups in `<section>` (with a heading), sidebars/TOCs in `<aside>` or `<details>`, media with captions or portrait containers (e.g., `LandingPortrait.astro`) in `<figure>`/`<figcaption>`, and dates in `<time datetime="...">`.
- Maintain **exactly one `<h1>`** per page and strictly sequential heading levels (`h1` -> `h2` -> `h3`; never skip levels for visual sizing).
- **Reading & Writing Zones (Particle Magnet Suppression):**
  - Always use semantic `<article>`, `.prose`, `<pre>`, `<code>`, or `[data-no-particle-magnet]` for readable text blocks and code so the particle engine's zone-level suppression (`INTERACTIVE_DOM_SELECTOR`) automatically releases magnetic hover and never interferes with reading or text selection.
  - Keep long-form reading routes (`notes`, `notes/*`, `blog`, `blog/*`, `projects/*`) on `particleInteraction="ambient-only"` in `BaseLayout.astro`, and pass `particleInteraction="ambient-only"` explicitly on any new reading-focused page.

## 3. Interactive Element Rules

- Use `<a href="...">` strictly for navigation and `<button type="button">` (or `type="submit"` inside `<form>`) strictly for actions (theme toggle, theme switcher, mobile menu toggle, portrait replay, modal close).
- **NEVER** attach click handlers or `role="button"` to `<div>` or `<span>` elements.
- Every interactive control (`<button>`, nav/CTA `<a>`, close/replay buttons) **MUST** meet `>= 44×44px` touch-target sizing.
- Every non-decorative `<img>` / `<Picture />` **MUST** include descriptive localized `alt` text; mark purely decorative icons with `aria-hidden="true"`.

## 4. Native Modals (`<dialog>`), Decorative Canvas & No-JS Parity

- **Native `<dialog>` Only (`ParticleContentModal.astro`):**
  - **ALWAYS** use the native HTML5 `<dialog>` element opened via `showModal()` (built-in top-layer focus trapping, `Escape` dismissal, and `::backdrop`) with a `>= 44×44px` native `<button type="button">` close control and semantic content (`<time>`, `withBase()`-validated `<a href>`).
  - **NEVER** build custom `<div role="dialog">` modals or embed inline `<script type="application/json">` content manifests in `.astro` templates—pass only lightweight `data-*` config attributes (`data-locale`, `data-particle-interaction`, `data-particles-base-url`) on the `<dialog>` element.
- **Decorative Background & Hover Hints:**
  - Keep `#particles-bg` (`transition:persist="particles-bg"`) outside `<main>` with `aria-hidden="true"` and `pointer-events-none` so keyboard focus and screen readers skip it cleanly.
  - Keep floating visual hover pills (`#particle-hover-pill`) `pointer-events-none` and `aria-hidden="true"` so transient hover previews never trap focus or spam assistive tech.
- **Portrait & Replay Semantics (`LandingPortrait.astro`):**
  - Wrap the hero portrait `<Picture />` in `<figure>` with localized `alt` and a native `<button type="button">` (`>= 44×44px`) for Replay.
  - Under `javaScriptEnabled: false` or `prefers-reduced-motion: reduce`, the static portrait `<Picture />` **MUST** remain cleanly visible without disintegration.
- **Keyboard, Screen Reader & No-JS Parity:**
  - Because `#particles-bg` is decorative (`aria-hidden="true"`), every item discoverable through interactive particles (Notes, Projects, Social, Blog, Site Pages) **MUST** also be reachable via normal semantic HTML links and landmarks with zero JavaScript.
