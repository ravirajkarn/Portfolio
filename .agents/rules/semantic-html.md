---
trigger: glob
globs: "src/**/*.astro"
description: "Strict semantic HTML5 landmark, navigation, and interactive element rules enforced whenever editing Astro components and pages."
---

# Semantic HTML5 Landmarks (Strict)

Follow these rules whenever creating or editing `.astro` files. Do not fall back to generic Tailwind/DaisyUI `<div>` navigation patterns.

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
      <li><a href="/about">About</a></li>
      <li><a href="/contact">Contact</a></li>
    </ul>
  </nav>
</header>
```

## 2. Page Landmark & Document Structure Rules

- Every page **MUST** contain:
  - One `<header>` for top-level site navigation.
  - One `<main id="main-content">` (linked from a keyboard-accessible skip link) holding primary page content.
  - One `<footer>` for site-wide footer metadata and links.
- Wrap self-contained entries (blog posts, notes, project cards) in `<article>`, thematic groups in `<section>` (with a heading), sidebars/TOCs in `<aside>` or `<details>`, media captions in `<figure>`/`<figcaption>`, and dates in `<time datetime="...">`.
- Maintain **exactly one `<h1>`** per page and strictly sequential heading levels (`h1` -> `h2` -> `h3`; never skip levels for visual sizing).

## 3. Interactive Element Rules

- Use `<a href="...">` strictly for navigation and `<button type="button">` (or `type="submit"` inside `<form>`) strictly for actions (theme toggle, theme switcher, mobile menu toggle).
- **NEVER** attach click handlers or `role="button"` to `<div>` or `<span>` elements.
- Every non-decorative `<img>` / `<Picture />` **MUST** include descriptive `alt` text; mark purely decorative icons with `aria-hidden="true"`.
