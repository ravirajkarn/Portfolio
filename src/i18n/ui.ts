import type { ThemeId } from "../features/theme/themes";
import { DEFAULT_LOCALE, type Locale } from "./locales";

export interface UiDictionary {
  siteTitle: string;
  siteDescription: string;
  skipToContent: string;
  nav: {
    ariaPrimary: string;
    ariaMobile: string;
    home: string;
    about: string;
    whyMe: string;
    projects: string;
    blog: string;
    notes: string;
    connect: string;
    menuToggle: string;
  };
  search: {
    label: string;
    placeholder: string;
    empty: string;
    badgePage: string;
    badgeSection: string;
    buttonLabel: string;
    modalLabel: string;
    close: string;
    clear: string;
    shortcutHint: string;
    initialHint: string;
    loading: string;
    resultsSingular: string;
    resultsPlural: string;
    devUnavailable: string;
    errorMessage: string;
    keyboardHint: string;
    filterGroupLabel: string;
    filters: {
      all: string;
      pages: string;
      projects: string;
      blog: string;
      notes: string;
    };
  };
  language: {
    label: string;
    switchTo: string;
  };
  theme: {
    toggleLabel: string;
    switchToLight: string;
    switchToDark: string;
  };
  preferences: {
    buttonLabel: string;
    menuLabel: string;
    modeHeading: string;
    lightMode: string;
    darkMode: string;
    themeHeading: string;
    languageHeading: string;
    themes: Record<ThemeId, string>;
  };
  instagram: {
    heading: string;
    description: string;
    emptyState: string;
    viewOnInstagram: string;
    fallbackAlt: string;
    carouselBadge: string;
    videoBadge: string;
    openPostAria: string;
  };
  particles: {
    portraitAlt: string;
    portraitCaption: string;
    replayLabel: string;
    replayButton: string;
    modalClose: string;
    modalOpenLink: string;
    modalAriaLabel: string;
    modalLoading: string;
    interactiveBadge: string;
    domains: {
      notes: string;
      social: string;
      projects: string;
      blog: string;
      pages: string;
      achievements: string;
      identity: string;
    };
    entries: {
      identityTitle: string;
      identitySummary: string;
      projectTitle: string;
      projectSummary: string;
      blogTitle: string;
      blogSummary: string;
      noteTitle: string;
      noteSummary: string;
      achievementTitle: string;
      achievementSummary: string;
      socialTitle: string;
      socialSummary: string;
    };
  };
  footer: {
    tagline: string;
    navLabel: string;
  };
  pages: {
    home: {
      title: string;
      description: string;
      badge: string;
      heading: string;
      roleSubtitle: string;
      intro: string;
      ctaProjects: string;
      ctaWhyMe: string;
      ctaConnect: string;
      proofHeading: string;
      proofItems: readonly { title: string; summary: string }[];
      selectedHeading: string;
      selectedCtaAll: string;
      selectedItems: readonly {
        title: string;
        tag: string;
        summary: string;
        slugMatch?: string;
        fallbackPath: string;
      }[];
      exploreHeading: string;
      cardAboutDesc: string;
      cardWhyMeDesc: string;
      cardProjectsDesc: string;
      cardBlogDesc: string;
      cardNotesDesc: string;
      conversionHeading: string;
      conversionBody: string;
    };
    about: {
      title: string;
      description: string;
      heading: string;
      body: string;
      storyHeading: string;
      storyParagraphs: readonly string[];
      toolsHeading: string;
      toolsIntro: string;
      toolsList: readonly { category: string; items: string }[];
      notebookPrefix: string;
      notebookNotesLink: string;
      notebookMiddle: string;
      notebookBlogLink: string;
      notebookSuffix: string;
      beyondHeading: string;
      beyondItems: readonly { title: string; detail: string }[];
      closingHeading: string;
      closingBody: string;
      closingConnectCta: string;
      closingProjectsCta: string;
    };
    whyMe: {
      title: string;
      description: string;
      heading: string;
      body: string;
      pillarsHeading: string;
      pillars: readonly { title: string; detail: string }[];
      valueHeading: string;
      valueAreas: readonly { role: string; stack: string }[];
      weekOneHeading: string;
      weekOneItems: readonly string[];
      bottomHeading: string;
      bottomBody: string;
      bottomCta: string;
    };
    projects: {
      title: string;
      description: string;
      heading: string;
      body: string;
      featuredBadge: string;
      visitSite: string;
      viewSource: string;
      readCaseStudy: string;
      backToProjects: string;
      highlightsHeading: string;
      readmeHeading: string;
      readmeEmpty: string;
      tocHeading: string;
      starsLabel: string;
      forksLabel: string;
      updatedLabel: string;
      emptyState: string;
    };
    blog: {
      title: string;
      description: string;
      heading: string;
      body: string;
      backToBlog: string;
      allTags: string;
      clearTag: string;
      readingMinutes: string;
      publishedLabel: string;
      updatedLabel: string;
      tocHeading: string;
      relatedHeading: string;
      prevPost: string;
      nextPost: string;
      interactiveBadge: string;
      rssFeedLabel: string;
      canonicalEnBadge: string;
      emptyState: string;
      noMatches: string;
    };
    notes: {
      title: string;
      description: string;
      heading: string;
      body: string;
      statsNotes: string;
      statsTopics: string;
      statsLinks: string;
      startHere: string;
      openVaultIndex: string;
      allTopics: string;
      filterLabel: string;
      filterPlaceholder: string;
      filterEmpty: string;
      clearFilter: string;
      backToNotes: string;
      tocHeading: string;
      outgoingLinks: string;
      backlinks: string;
      relatedInTopic: string;
      readingMinutes: string;
      createdLabel: string;
      canonicalEnBadge: string;
      canonicalNotice: string;
      emptyState: string;
      navPanelHeading: string;
      navPanelToggle: string;
      navFilterPlaceholder: string;
      searchLoading: string;
      searchResultsSingular: string;
      searchResultsPlural: string;
      searchLoadMore: string;
      searchDevUnavailable: string;
      searchError: string;
    };
    notFound: {
      title: string;
      description: string;
      heading: string;
      body: string;
      ctaHome: string;
    };
    connect: {
      title: string;
      description: string;
      heading: string;
      body: string;
      channelsHeading: string;
      availabilityLabel: string;
      availabilityText: string;
      locationLabel: string;
      timezoneLabel: string;
      emailLabel: string;
      emailAction: string;
      copyEmailLabel: string;
      copyEmailButton: string;
      copyEmailSuccess: string;
      copyEmailError: string;
      githubLabel: string;
      linkedinLabel: string;
      resumeLabel: string;
      resumeDownload: string;
      resumeOnRequest: string;
      instagramLabel: string;
      kofiLabel: string;
      formHeading: string;
      formIntro: string;
      nameLabel: string;
      namePlaceholder: string;
      emailFieldLabel: string;
      emailPlaceholder: string;
      subjectLabel: string;
      subjectPlaceholder: string;
      messageLabel: string;
      messagePlaceholder: string;
      submitButton: string;
      submittingButton: string;
      statusSending: string;
      statusSent: string;
      statusRedirectSent: string;
      statusNotConfigured: string;
      statusError: string;
      fallbackHint: string;
      errors: {
        invalid_name: string;
        invalid_email: string;
        disposable_email: string;
        invalid_subject: string;
        message_too_short: string;
        message_too_long: string;
        dwell_too_fast: string;
      };
    };
  };
}

export const ui = {
  en: {
    siteTitle: "Sumit Kumar — Systems, C++, & Automation Engineer",
    siteDescription:
      "Sumit Kumar — Systems, Modern C++ (C++20–26), Linux utilities, and Python/PostgreSQL automation engineering portfolio.",
    skipToContent: "Skip to main content",
    nav: {
      ariaPrimary: "Primary navigation",
      ariaMobile: "Mobile navigation",
      home: "Home",
      about: "About Me",
      whyMe: "Why Me",
      projects: "Projects",
      blog: "Blogs",
      notes: "Notes",
      connect: "Connect",
      menuToggle: "Toggle navigation menu",
    },
    search: {
      label: "Search portfolio",
      placeholder: "Search...",
      empty: "No matching results found.",
      badgePage: "Page",
      badgeSection: "Section",
      buttonLabel: "Open site search",
      modalLabel: "Site-wide search",
      close: "Close search",
      clear: "Clear query",
      shortcutHint: "Ctrl K",
      initialHint: "Type to search notes, blog posts, projects, and pages.",
      loading: "Searching...",
      resultsSingular: "result",
      resultsPlural: "results",
      devUnavailable:
        "Search index is generated during production build. Run vp run build once to enable full-text search in dev mode.",
      errorMessage: "Search could not be loaded right now. Please try again.",
      keyboardHint: "↑↓ Navigate · ↵ Open · Esc Close",
      filterGroupLabel: "Filter results by section",
      filters: {
        all: "All",
        pages: "Pages",
        projects: "Projects",
        blog: "Blogs",
        notes: "Notes",
      },
    },
    language: {
      label: "Language",
      switchTo: "Select language",
    },
    theme: {
      toggleLabel: "Toggle color mode",
      switchToLight: "Switch to light mode",
      switchToDark: "Switch to dark mode",
    },
    preferences: {
      buttonLabel: "Preferences",
      menuLabel: "Display and language preferences",
      modeHeading: "Mode",
      lightMode: "Light",
      darkMode: "Dark",
      themeHeading: "Theme",
      languageHeading: "Language",
      themes: {
        frosted: "Frosted",
        glacier: "Glacier",
        "catppuccin-mocha": "Catppuccin Mocha",
        "catppuccin-macchiato": "Catppuccin Macchiato",
        "catppuccin-frappe": "Catppuccin Frappé",
        "tokyo-night": "Tokyo Night",
        "tokyo-night-storm": "Tokyo Night Storm",
      },
    },
    instagram: {
      heading: "Snapshots Outside the Editor",
      description:
        "A few frames from places I've explored, historical architecture, and life away from the keyboard.",
      emptyState:
        "No Instagram posts synced yet. Run vp run sync:instagram with API credentials to populate the gallery.",
      viewOnInstagram: "View on Instagram",
      fallbackAlt: "Instagram photograph shared by Sumit Kumar",
      carouselBadge: "Album",
      videoBadge: "Reel",
      openPostAria: "Open Instagram post in a new tab",
    },
    particles: {
      portraitAlt: "Portrait of Sumit Kumar, software engineer and builder",
      portraitCaption: "Interactive particle portrait — dissolves into the live background field",
      replayLabel: "Restore portrait and replay particle disintegration",
      replayButton: "Replay Portrait",
      modalClose: "Close details",
      modalOpenLink: "Explore section",
      modalAriaLabel: "Particle story details",
      modalLoading: "Loading details...",
      interactiveBadge: "Interactive particle",
      domains: {
        notes: "Notes",
        social: "Social",
        projects: "Projects",
        blog: "Blog",
        pages: "Pages",
        achievements: "Milestones",
        identity: "Identity",
      },
      entries: {
        identityTitle: "Sumit Kumar — Systems & Web Engineer",
        identitySummary:
          "Crafting resilient, zero-bloat web software with Astro, TypeScript, and WebAssembly.",
        projectTitle: "WebAssembly Spatial Particle Engine",
        projectSummary:
          "Freestanding C++20 SoA physics kernel driving 60 FPS spatial-grid links and interactive particles.",
        blogTitle: "Shipping Zero-FOUC Themes & Multilingual SSG",
        blogSummary:
          "How static generation, OKLCH tokens, and pre-paint scripts keep Core Web Vitals fast.",
        noteTitle: "Working Notes & Engineering Memos",
        noteSummary:
          "Concise architecture patterns, profiling tricks, and reusable system checklists.",
        achievementTitle: "Performance-First Portfolio Architecture",
        achievementSummary:
          "100% static delivery with 360px mobile ergonomics, WCAG 2AA contrast, and Wasm acceleration.",
        socialTitle: "Beyond the Keyboard — Travel & Field Photography",
        socialSummary:
          "Snapshots from mountains, coffee shops, and weekend builds curated into static assets.",
      },
    },
    footer: {
      tagline: "Built with Astro, Tailwind CSS v4, and a WebAssembly particle engine.",
      navLabel: "Footer navigation",
    },
    pages: {
      home: {
        title: "Sumit Kumar — Systems, Modern C++, & Automation Engineer",
        description:
          "Systems, Modern C++ (C++20–26), Linux daemons, upstream Conan recipes, and Python/PostgreSQL automation pipelines by Sumit Kumar.",
        badge: "B.Tech IT · Kolkata, India · Open to Systems, C++ & Backend Internships",
        heading: "Sumit Kumar",
        roleSubtitle: "Systems, Modern C++, & Automation Engineer.",
        intro:
          "I build fast native software in modern C++ (C++20–26), Linux system utilities, and resilient Python/PostgreSQL data pipelines. I prefer understanding how things work underneath—compilers, build graphs, and OS interfaces—over stacking fragile abstractions.",
        ctaProjects: "View Projects",
        ctaWhyMe: "Why Work With Me",
        ctaConnect: "Connect",
        proofHeading: "Engineering Proof Points",
        proofItems: [
          {
            title: "Open-Source Contributor",
            summary:
              "Maintain and fix C++ package recipes on conan-center-index (drogon, gtkmm, elfutils, taglib).",
          },
          {
            title: "Systems & Native Tooling",
            summary:
              "Linux daemons (inotify, sysfs, systemd), terminal apps (FTXUI, miniaudio), and C++26 STL/Ranges.",
          },
          {
            title: "Tested Automation",
            summary:
              "Playwright + PostgreSQL extraction pipelines and automated test suites (GoogleTest, pytest, Playwright).",
          },
        ],
        selectedHeading: "Selected Work Highlights",
        selectedCtaAll: "All Projects",
        selectedItems: [
          {
            title: "Linux Hardware State Daemon",
            tag: "C++20 · Linux sysfs / inotify",
            summary:
              "Event-driven native background daemon monitoring battery, thermal, and hardware events via inotify and sysfs without polling bloat.",
            slugMatch: "dotfiles",
            fallbackPath: "projects",
          },
          {
            title: "bridge Terminal Music Player",
            tag: "C++ · FTXUI · miniaudio",
            summary:
              "Keyboard-driven low-footprint terminal audio player engineered with FTXUI and miniaudio for responsive playback.",
            fallbackPath: "projects",
          },
          {
            title: "GeM Tender & PDF Pipeline",
            tag: "Python · Playwright · PostgreSQL",
            summary:
              "Bilingual tender extraction and PDF parsing workflow migrated from SQLite to PostgreSQL with automated pytest verification.",
            fallbackPath: "projects",
          },
          {
            title: "Conan Center Index PR #29276",
            tag: "Conan 2 · CMake · Open Source",
            summary:
              "Fixed CMake module propagation and drogon_ctl virtual environment paths for drogon alongside gtkmm, pangomm, elfutils, cairo, and taglib.",
            fallbackPath: "notes",
          },
        ],
        exploreHeading: "Explore the Portfolio",
        cardAboutDesc:
          "Background in Kolkata, daily Linux/Neovim toolchain, and engineering notes.",
        cardWhyMeDesc: "Evidence-backed C++, upstream open-source PRs, and Week One impact.",
        cardProjectsDesc: "Curated repositories, architecture decisions, and documented builds.",
        cardBlogDesc: "Long-form writeups on AGS, Wayland migration, systems, and tooling.",
        cardNotesDesc: "Obsidian engineering notebook covering C++, CMake, Conan, DSA, and Linux.",
        conversionHeading: "Looking for a systems, C++, or backend intern?",
        conversionBody:
          "Review my engineering track record or reach out directly via email or the contact form.",
      },
      about: {
        title: "About Me — Sumit Kumar",
        description:
          "Undergraduate B.Tech IT student in Kolkata building systems software, upstream Conan C++ recipes, and resilient Linux/PostgreSQL automation.",
        heading: "About Me",
        body: "I'm Sumit Kumar (ravirajkarn), an undergraduate B.Tech Information Technology student at Netaji Subhash Engineering College in Kolkata, India. I build systems software, open-source C++ packages, and practical automation tools.",
        storyHeading: "How I Got Here",
        storyParagraphs: [
          "I started with C++ terminal games in ncurses to understand memory ownership, game loops, and POSIX terminal control before moving into Linux hardware daemons powered by inotify, sysfs, and systemd.",
          "Along the way, packaging native dependencies pushed me into CMake internals and upstream Conan 2 recipes on conan-center-index—alongside shipping real-world Python, Playwright, and PostgreSQL document extraction pipelines.",
        ],
        toolsHeading: "Tools I Use",
        toolsIntro:
          "I prefer lean, native, keyboard-driven tooling that stays fast under load and stays transparent when something breaks.",
        toolsList: [
          {
            category: "Languages",
            items: "C++ (C++17 / 20 / 23 / 26), Python, C, SQL, Lua, Bash / Zsh",
          },
          {
            category: "Compilers & Build",
            items: "GCC, Clang, CMake, Ninja, Meson, Autotools, Conan 2",
          },
          {
            category: "Testing & CI",
            items: "GoogleTest (gtest), CTest, pytest, Playwright, GitHub Actions",
          },
          {
            category: "Databases & Data",
            items: "PostgreSQL, MariaDB, DBeaver, pdfplumber, pypdfium2",
          },
          {
            category: "OS & Desktop",
            items:
              "Arch Linux, Hyprland (Wayland), Waybar / AGS, systemd, tlp, native builds from source",
          },
          {
            category: "Editor & Terminal",
            items:
              "Neovim (LazyVim), Tmux, Kitty, VS Code (CodeLLDB), Catppuccin Mocha, Nerd Fonts (JetBrains Mono / Fira Code)",
          },
          {
            category: "CLI & Sync",
            items: "ripgrep, fd, batcat, rsync (incremental USB backups), Syncthing, Git",
          },
        ],
        notebookPrefix: "I document patterns, build fixes, and deep dives in my working ",
        notebookNotesLink: "Notes vault",
        notebookMiddle: " and ",
        notebookBlogLink: "engineering blog",
        notebookSuffix: ".",
        beyondHeading: "Beyond the Terminal",
        beyondItems: [
          {
            title: "Hackathons & Problem-Solving",
            detail:
              "Internal Smart India Hackathon Hub-and-Spoke supply chain logistics & vehicle routing, plus competitive engineering events including IIT Kharagpur Kshitij.",
          },
          {
            title: "Interdisciplinary Curiosity",
            detail:
              "Studying Fire & Safety engineering standards, reliability protocols, and fail-safe planning principles outside software.",
          },
          {
            title: "Offline Routine",
            detail:
              "Consistent bodyweight strength training, inter-college carom & school chess semi-finalist, and visiting historical forts, museums, and architectural landmarks.",
          },
        ],
        closingHeading: "Let's Build Something Solid",
        closingBody:
          "If you're hiring for systems, C++, or backend roles—or want to trade notes on Linux tooling—I'd love to hear from you.",
        closingConnectCta: "Connect With Me",
        closingProjectsCta: "Browse Projects",
      },
      whyMe: {
        title: "Why Work With Me — Sumit Kumar",
        description:
          "Why work with Sumit Kumar — modern C++20–26, Linux interfaces, upstream Conan Center Index PRs, PostgreSQL pipelines, and automated testing.",
        heading: "Why Work With Me",
        body: "Most student portfolios showcase frameworks followed from a weekend tutorial. I spend my time inside modern C++, Linux system interfaces, open-source build pipelines, and automated tests—solving problems where performance, correctness, and maintainability actually matter.",
        pillarsHeading: "Evidence-Backed Engineering Pillars",
        pillars: [
          {
            title: "I work comfortably beneath the abstraction layer",
            detail:
              "Event-driven C++ daemons against Linux inotify and sysfs/procfs, porting Range-v3 into pure C++26 STL (std::chrono + custom std::views adaptors), and compiling a custom C++ WebAssembly engine to keep this portfolio lightweight.",
          },
          {
            title: "I have shipped into real, reviewed open-source codebases",
            detail:
              "Upstream Conan Center Index contributions—including PR #29276 fixing CMake module propagation and drogon_ctl virtual environment paths for drogon, plus recipes for gtkmm, pangomm, elfutils, cairo, and taglib—passing strict cross-platform CI and maintainer reviews.",
          },
          {
            title: "I treat testing and architecture changes as part of the job",
            detail:
              "Parameterized GoogleTest suites for C++23 algorithms, pytest suites for Python automation, E2E + accessibility verification, and cleanly migrating a bilingual GeM tender scraping pipeline from SQLite to PostgreSQL when storage requirements outgrew SQLite.",
          },
          {
            title: "I care about resource efficiency and boring, durable tooling",
            detail:
              "Minimizing idle RAM in custom Wayland bars, zero-bloat terminal audio tooling, and reliable systemd + incremental rsync automation.",
          },
        ],
        valueHeading: "Where I Add Value Immediately",
        valueAreas: [
          {
            role: "C++ & Systems Engineering",
            stack:
              "Modern C++ (17/20/23/26), STL/Ranges, multithreading, GCC/Clang, CMake, Ninja, Meson, Autotools, Conan 2, Linux (inotify, sysfs, systemd).",
          },
          {
            role: "Backend & Data Automation",
            stack:
              "Python, Playwright, PDF/document parsing (pdfplumber, pypdfium2), PostgreSQL, SQL, pytest, structured scraping pipelines.",
          },
          {
            role: "Developer Tooling & QA",
            stack:
              "Build-system packaging, CLI tools (CLI11, fmt, RapidXML), GitHub Actions CI/CD, GoogleTest, Playwright E2E automation.",
          },
        ],
        weekOneHeading: "What You Can Expect in Week One",
        weekOneItems: [
          "Fast onboarding across Linux environments, Git workflows, compilers, debuggers, and existing build graphs.",
          "Clear root-cause diagnostics and well-scoped pull requests communicating constraints honestly.",
          "Full ownership past the happy path—writing unit/E2E tests, fixing edge cases, and documenting decisions.",
        ],
        bottomHeading: "Ready to talk about an internship or role?",
        bottomBody:
          "Reach out directly for quick replies, repository walkthroughs, or a copy of my Resume PDF.",
        bottomCta: "Go to Connect",
      },
      projects: {
        title: "Projects — Sumit Kumar",
        description: "Engineering projects and case studies by Sumit Kumar.",
        heading: "Projects",
        body: "Engineering case studies covering architecture decisions, trade-offs, and measurable results.",
        featuredBadge: "Featured",
        visitSite: "Visit Site",
        viewSource: "GitHub Repo",
        readCaseStudy: "Project Details",
        backToProjects: "All Projects",
        highlightsHeading: "Key Engineering Takeaways",
        readmeHeading: "Documentation & README",
        readmeEmpty: "README documentation will appear after syncing GitHub project metadata.",
        tocHeading: "On this page",
        starsLabel: "Stars",
        forksLabel: "Forks",
        updatedLabel: "Updated",
        emptyState: "No curated projects configured yet.",
      },
      blog: {
        title: "Blogs — Sumit Kumar",
        description: "Articles and essays by Sumit Kumar.",
        heading: "Blogs",
        body: "Long-form articles on web engineering, performance optimization, systems architecture, and interactive web builds.",
        backToBlog: "All Posts",
        allTags: "All",
        clearTag: "Show all posts",
        readingMinutes: "min read",
        publishedLabel: "Published",
        updatedLabel: "Updated",
        tocHeading: "On this page",
        relatedHeading: "Related Articles",
        prevPost: "Previous",
        nextPost: "Next",
        interactiveBadge: "Interactive",
        rssFeedLabel: "RSS Feed",
        canonicalEnBadge: "EN",
        emptyState: "No published blog posts yet. Check back soon!",
        noMatches: "No blog posts match the selected tag.",
      },
      notes: {
        title: "Notes — Sumit Kumar",
        description:
          "Connected technical notes, architecture memos, and study vault by Sumit Kumar.",
        heading: "Notes",
        body: "Connected technical notes, study logs, and reference guides synced directly from my GitHub Notes repository.",
        statsNotes: "Notes",
        statsTopics: "Topics",
        statsLinks: "Connections",
        startHere: "Vault Entry",
        openVaultIndex: "Open Master Index",
        allTopics: "All Topics",
        filterLabel: "Search all notes by content, title, or tag",
        filterPlaceholder: "Search notes (e.g. C++, CMake, Git, scoped_lock)...",
        filterEmpty: "No notes match your search.",
        clearFilter: "Clear",
        searchLoading: "Searching notes...",
        searchResultsSingular: "note found",
        searchResultsPlural: "notes found",
        searchLoadMore: "Load more notes",
        searchDevUnavailable:
          "Full-text notes search is generated during production build. Run vp run build once to enable it in dev mode.",
        searchError: "Could not load notes search right now. Please try again.",
        backToNotes: "All Notes",
        tocHeading: "On this page",
        outgoingLinks: "Linked in this note",
        backlinks: "Referenced by",
        relatedInTopic: "More in this topic",
        readingMinutes: "min read",
        createdLabel: "Created",
        canonicalEnBadge: "EN",
        canonicalNotice: "Canonical note in English",
        emptyState: "No notes synced yet. Run vp run sync:notes to pull notes.",
        navPanelHeading: "Notes Explorer",
        navPanelToggle: "Browse all notes",
        navFilterPlaceholder: "Find a note...",
      },
      notFound: {
        title: "Page Not Found — Sumit Kumar",
        description: "The requested page could not be found.",
        heading: "404 — Page Not Found",
        body: "The page you are looking for does not exist or has moved.",
        ctaHome: "Back to Home",
      },
      connect: {
        title: "Connect — Sumit Kumar",
        description:
          "Get in touch with Sumit Kumar via email, GitHub, LinkedIn, or the contact form.",
        heading: "Connect",
        body: "Reach out directly through any channel below or send a message using the form. I typically reply within 1–2 business days.",
        channelsHeading: "Direct Channels",
        availabilityLabel: "Availability & Timezone",
        availabilityText: "Open to full-time software engineering roles and select collaborations.",
        locationLabel: "Location",
        timezoneLabel: "Timezone",
        emailLabel: "Email",
        emailAction: "Send email",
        copyEmailLabel: "Copy email address",
        copyEmailButton: "Copy",
        copyEmailSuccess: "Copied email address!",
        copyEmailError: "Could not copy automatically. Please use the email link directly.",
        githubLabel: "GitHub",
        linkedinLabel: "LinkedIn",
        resumeLabel: "Resume PDF",
        resumeDownload: "Download Resume (PDF)",
        resumeOnRequest: "Available on request via email",
        instagramLabel: "Instagram",
        kofiLabel: "Ko-fi",
        formHeading: "Send a Message",
        formIntro: "Direct inquiries go straight to my inbox without third-party trackers.",
        nameLabel: "Name",
        namePlaceholder: "Your name",
        emailFieldLabel: "Email",
        emailPlaceholder: "you@example.com",
        subjectLabel: "Subject",
        subjectPlaceholder: "What would you like to discuss?",
        messageLabel: "Message",
        messagePlaceholder: "Share a brief overview of your project, role, or question...",
        submitButton: "Send Message",
        submittingButton: "Sending...",
        statusSending: "Sending your message...",
        statusSent: "Thanks for reaching out — your message has been sent.",
        statusRedirectSent: "Thanks for reaching out — your message was received.",
        statusNotConfigured:
          "The inline contact form is not configured in this environment. Please copy my email address directly.",
        statusError: "Unable to send your message right now. Please try copying my email instead.",
        fallbackHint: "Fallback: ravirajkarn21@gmail.com",
        errors: {
          invalid_name: "Please enter your name (1 to 80 characters).",
          invalid_email: "Please enter a valid email address (up to 120 characters).",
          disposable_email: "Please use a non-disposable email address so I can reply.",
          invalid_subject: "Please enter a subject (1 to 100 characters).",
          message_too_short: "Please write at least 10 characters in your message.",
          message_too_long: "Please keep your message under 2,000 characters.",
          dwell_too_fast: "Please take a moment to review your message before sending.",
        },
      },
    },
  },
  hi: {
    siteTitle: "सुमित कुमार — सिस्टम, C++ और ऑटोमेशन इंजीनियर",
    siteDescription:
      "सुमित कुमार — आधुनिक C++ (C++20–26), Linux सिस्टम यूटिलिटीज़ और Python/PostgreSQL डेटा पाइपलाइन पोर्टफोलियो।",
    skipToContent: "मुख्य सामग्री पर जाएं",
    nav: {
      ariaPrimary: "मुख्य नेविगेशन",
      ariaMobile: "मोबाइल नेविगेशन",
      home: "होम",
      about: "मेरे बारे में",
      whyMe: "मैं ही क्यों",
      projects: "प्रोजेक्ट्स",
      blog: "ब्लॉग्स",
      notes: "नोट्स",
      connect: "संपर्क",
      menuToggle: "नेविगेशन मेनू खोलें या बंद करें",
    },
    search: {
      label: "पोर्टफोलियो में खोजें",
      placeholder: "खोजें...",
      empty: "कोई मिलता-जुलता परिणाम नहीं मिला।",
      badgePage: "पृष्ठ",
      badgeSection: "अनुभाग",
      buttonLabel: "साइट खोज खोलें",
      modalLabel: "पोर्टफोलियो खोज",
      close: "खोज बंद करें",
      clear: "खोज साफ़ करें",
      shortcutHint: "Ctrl K",
      initialHint: "नोट्स, ब्लॉग, प्रोजेक्ट्स और पृष्ठों में खोजने के लिए टाइप करें।",
      loading: "खोजा जा रहा है...",
      resultsSingular: "परिणाम",
      resultsPlural: "परिणाम",
      devUnavailable:
        "सर्च इंडेक्स प्रोडक्शन बिल्ड के दौरान बनता है। देव मोड में पूर्ण-पाठ खोज के लिए एक बार vp run build चलाएं।",
      errorMessage: "खोज अभी लोड नहीं हो सकी। कृपया पुनः प्रयास करें।",
      keyboardHint: "↑↓ नेविगेट · ↵ खोलें · Esc बंद करें",
      filterGroupLabel: "अनुभाग के अनुसार परिणाम फ़िल्टर करें",
      filters: {
        all: "सभी",
        pages: "पृष्ठ",
        projects: "प्रोजेक्ट्स",
        blog: "ब्लॉग्स",
        notes: "नोट्स",
      },
    },
    language: {
      label: "भाषा",
      switchTo: "भाषा चुनें",
    },
    theme: {
      toggleLabel: "रंग मोड बदलें",
      switchToLight: "लाइट मोड पर स्विच करें",
      switchToDark: "डार्क मोड पर स्विच करें",
    },
    preferences: {
      buttonLabel: "प्राथमिकताएँ",
      menuLabel: "डिस्प्ले और भाषा प्राथमिकताएँ",
      modeHeading: "मोड",
      lightMode: "लाइट",
      darkMode: "डार्क",
      themeHeading: "थीम",
      languageHeading: "भाषा",
      themes: {
        frosted: "फ़्रॉस्टेड",
        glacier: "ग्लेशियर",
        "catppuccin-mocha": "कैटपुचिन मोका",
        "catppuccin-macchiato": "कैटपुचिन मैकियाटो",
        "catppuccin-frappe": "कैटपुचिन फ़्रापे",
        "tokyo-night": "टोक्यो नाइट",
        "tokyo-night-storm": "टोक्यो नाइट स्टॉर्म",
      },
    },
    instagram: {
      heading: "एडिटर से परे — झलकियाँ",
      description: "खोजी गई जगहों, ऐतिहासिक वास्तुकला और कीबोर्ड से दूर जीवन की कुछ तस्वीरें।",
      emptyState:
        "अभी कोई Instagram पोस्ट सिंक नहीं है। गैलरी भरने के लिए API क्रेडेंशियल के साथ vp run sync:instagram चलाएं।",
      viewOnInstagram: "Instagram पर देखें",
      fallbackAlt: "सुमित कुमार द्वारा साझा की गई Instagram तस्वीर",
      carouselBadge: "एल्बम",
      videoBadge: "रील",
      openPostAria: "Instagram पोस्ट नए टैब में खोलें",
    },
    particles: {
      portraitAlt: "सुमित कुमार का पोर्ट्रेट, सॉफ़्टवेयर इंजीनियर और बिल्डर",
      portraitCaption: "इंटरैक्टिव कण पोर्ट्रेट — पृष्ठभूमि क्षेत्र में विलीन होता हुआ",
      replayLabel: "पोर्ट्रेट पुनर्स्थापित करें और कण प्रभाव पुनः चलाएं",
      replayButton: "पोर्ट्रेट पुनः चलाएं",
      modalClose: "विवरण बंद करें",
      modalOpenLink: "अनुभाग खोलें",
      modalAriaLabel: "कण विवरण",
      modalLoading: "विवरण लोड हो रहा है...",
      interactiveBadge: "इंटरैक्टिव कण",
      domains: {
        notes: "नोट्स",
        social: "सोशल",
        projects: "प्रोजेक्ट्स",
        blog: "ब्लॉग",
        pages: "पृष्ठ",
        achievements: "उपलब्धियाँ",
        identity: "परिचय",
      },
      entries: {
        identityTitle: "सुमित कुमार — सिस्टम और वेब इंजीनियर",
        identitySummary: "Astro, TypeScript और WebAssembly के साथ तेज़ और टिकाऊ वेब सॉफ़्टवेयर का निर्माण।",
        projectTitle: "WebAssembly स्थानिक कण इंजन",
        projectSummary: "60 FPS स्थानिक-ग्रिड लिंक और इंटरैक्टिव कणों को चलाने वाला C++20 SoA भौतिकी कर्नेल।",
        blogTitle: "जीरो-FOUC थीम और बहुभाषी SSG आर्किटेक्चर",
        blogSummary: "स्टैटिक जनरेशन, OKLCH टोकन और प्री-पेंट स्क्रिप्ट वेब प्रदर्शन को कैसे तेज़ रखते हैं।",
        noteTitle: "कार्यशील नोट्स और इंजीनियरिंग मेमो",
        noteSummary: "संक्षिप्त आर्किटेक्चर पैटर्न, प्रोफ़ाइलिंग तकनीक और पुन: प्रयोज्य चेकलिस्ट।",
        achievementTitle: "प्रदर्शन-प्रथम पोर्टफोलियो आर्किटेक्चर",
        achievementSummary:
          "360px मोबाइल एर्गोनॉमिक्स, WCAG 2AA कंट्रास्ट और Wasm त्वरण के साथ 100% स्टैटिक डिलीवरी।",
        socialTitle: "कोड से परे — यात्रा और फ़ोटोग्राफ़ी",
        socialSummary: "पहाड़ों, कॉफ़ी शॉप और सप्ताहांत प्रोजेक्ट्स की झलकियाँ, स्टैटिक एसेट्स के रूप में।",
      },
    },
    footer: {
      tagline: "Astro, Tailwind CSS v4 और WebAssembly कण इंजन के साथ निर्मित।",
      navLabel: "फ़ुटर नेविगेशन",
    },
    pages: {
      home: {
        title: "सुमित कुमार — सिस्टम, आधुनिक C++ और ऑटोमेशन इंजीनियर",
        description:
          "सुमित कुमार द्वारा निर्मित आधुनिक C++ (C++20–26), Linux डेमन, अपस्ट्रीम Conan रेसिपी और Python/PostgreSQL ऑटोमेशन पाइपलाइन पोर्टफोलियो।",
        badge: "B.Tech IT · कोलकाता, भारत · Systems, C++ और Backend इंटर्नशिप के लिए उपलब्ध",
        heading: "सुमित कुमार",
        roleSubtitle: "सिस्टम, आधुनिक C++ और ऑटोमेशन इंजीनियर।",
        intro:
          "मैं आधुनिक C++ (C++20–26) में तेज़ नेटिव सॉफ़्टवेयर, Linux सिस्टम यूटिलिटीज़ और विश्वसनीय Python/PostgreSQL डेटा पाइपलाइन बनाता हूँ। मैं नाज़ुक एब्स्ट्रैक्शन जोड़ने के बजाय कंपाइलर, बिल्ड ग्राफ़ और OS इंटरफ़ेस की गहराई को समझना पसंद करता हूँ।",
        ctaProjects: "प्रोजेक्ट्स देखें",
        ctaWhyMe: "मेरे साथ काम क्यों करें",
        ctaConnect: "संपर्क करें",
        proofHeading: "इंजीनियरिंग प्रमाण बिंदु",
        proofItems: [
          {
            title: "ओपन-सोर्स योगदानकर्ता",
            summary:
              "conan-center-index (drogon, gtkmm, elfutils, taglib) पर C++ पैकेज रेसिपी का रखरखाव और सुधार।",
          },
          {
            title: "सिस्टम और नेटिव टूलिंग",
            summary:
              "Linux डेमन (inotify, sysfs, systemd), टर्मिनल ऐप्स (FTXUI, miniaudio) और C++26 STL/Ranges।",
          },
          {
            title: "परीक्षित ऑटोमेशन",
            summary:
              "Playwright + PostgreSQL डेटा निष्कर्षण पाइपलाइन और स्वचालित टेस्ट सूट (GoogleTest, pytest, Playwright)।",
          },
        ],
        selectedHeading: "चयनित प्रमुख कार्य",
        selectedCtaAll: "सभी प्रोजेक्ट्स",
        selectedItems: [
          {
            title: "Linux हार्डवेयर स्टेट डेमन",
            tag: "C++20 · Linux sysfs / inotify",
            summary:
              "पोलिंग ओवरहेड के बिना inotify और sysfs के ज़रिए बैटरी, थर्मल और हार्डवेयर इवेंट्स ट्रैक करने वाला इवेंट-संचालित नेटिव बैकग्राउंड डेमन।",
            slugMatch: "dotfiles",
            fallbackPath: "projects",
          },
          {
            title: "bridge टर्मिनल म्यूज़िक प्लेयर",
            tag: "C++ · FTXUI · miniaudio",
            summary:
              "तेज़ कीबोर्ड नियंत्रण और न्यूनतम संसाधन उपयोग के लिए FTXUI व miniaudio से बना टर्मिनल ऑडियो प्लेयर।",
            fallbackPath: "projects",
          },
          {
            title: "GeM टेंडर और PDF पाइपलाइन",
            tag: "Python · Playwright · PostgreSQL",
            summary:
              "SQLite से PostgreSQL पर माइग्रेट की गई द्विभाषी टेंडर निष्कर्षण व pdfplumber/pypdfium2 पाइपलाइन, pytest सत्यापन के साथ।",
            fallbackPath: "projects",
          },
          {
            title: "Conan Center Index PR #29276",
            tag: "Conan 2 · CMake · ओपन सोर्स",
            summary:
              "drogon के लिए CMake मॉड्यूल प्रोपेगेशन और drogon_ctl वर्चुअल एनवायरनमेंट पथ ठीक किए, साथ ही gtkmm, pangomm, elfutils, cairo और taglib रेसिपीज़ पर कार्य।",
            fallbackPath: "notes",
          },
        ],
        exploreHeading: "पोर्टफोलियो देखें",
        cardAboutDesc: "कोलकाता में पृष्ठभूमि, दैनिक Linux/Neovim टूलचेन और कार्यशील नोट्स।",
        cardWhyMeDesc: "प्रमाण-आधारित C++ कार्य, अपस्ट्रीम PR और पहले सप्ताह का योगदान।",
        cardProjectsDesc: "चयनित रिपॉज़िटरी, आर्किटेक्चर निर्णय और प्रलेखित बिल्ड।",
        cardBlogDesc: "AGS, Wayland माइग्रेशन, सिस्टम और टूलिंग पर विस्तृत लेख।",
        cardNotesDesc: "C++, CMake, Conan, DSA और Linux पर Obsidian इंजीनियरिंग नोटबुक।",
        conversionHeading: "क्या आप Systems, C++ या Backend इंटर्न की तलाश कर रहे हैं?",
        conversionBody: "मेरा इंजीनियरिंग ट्रैक रिकॉर्ड देखें या सीधे ईमेल व संपर्क फ़ॉर्म के माध्यम से जुड़ें।",
      },
      about: {
        title: "मेरे बारे में — सुमित कुमार",
        description:
          "नेताजी सुभाष इंजीनियरिंग कॉलेज, कोलकाता में B.Tech IT छात्र — सिस्टम सॉफ़्टवेयर, Conan C++ रेसिपी और Linux/PostgreSQL ऑटोमेशन।",
        heading: "मेरे बारे में",
        body: "मैं सुमित कुमार (ravirajkarn) हूँ, नेताजी सुभाष इंजीनियरिंग कॉलेज, कोलकाता (भारत) में B.Tech सूचना प्रौद्योगिकी का स्नातक छात्र। मैं सिस्टम सॉफ़्टवेयर, ओपन-सोर्स C++ पैकेज और व्यावहारिक ऑटोमेशन उपकरण बनाता हूँ।",
        storyHeading: "मेरी शुरुआत और सफ़र",
        storyParagraphs: [
          "मैंने मेमोरी ओनरशिप, गेम लूप और POSIX टर्मिनल नियंत्रण समझने के लिए ncurses में C++ टर्मिनल गेम्स से शुरुआत की और फिर inotify, sysfs व systemd आधारित Linux हार्डवेयर डेमन तक पहुँचा।",
          "नेटिव निर्भरताओं की पैकेजिंग ने मुझे CMake की गहराई और conan-center-index पर अपस्ट्रीम Conan 2 रेसिपीज़ तक पहुंचाया—साथ ही वास्तविक Python, Playwright और PostgreSQL दस्तावेज़ निष्कर्षण पाइपलाइन तैयार करने में मदद की।",
        ],
        toolsHeading: "मैं जो उपकरण उपयोग करता हूँ",
        toolsIntro:
          "मैं हल्के, नेटिव और कीबोर्ड-केंद्रित टूल पसंद करता हूँ जो भारी लोड में भी तेज़ रहें और खराबी आने पर पारदर्शी रहें।",
        toolsList: [
          {
            category: "भाषाएँ",
            items: "C++ (C++17 / 20 / 23 / 26), Python, C, SQL, Lua, Bash / Zsh",
          },
          {
            category: "कंपाइलर और बिल्ड",
            items: "GCC, Clang, CMake, Ninja, Meson, Autotools, Conan 2",
          },
          {
            category: "टेस्टिंग और CI",
            items: "GoogleTest (gtest), CTest, pytest, Playwright, GitHub Actions",
          },
          {
            category: "डेटाबेस और डेटा",
            items: "PostgreSQL, MariaDB, DBeaver, pdfplumber, pypdfium2",
          },
          {
            category: "OS और डेस्कटॉप",
            items: "Arch Linux, Hyprland (Wayland), Waybar / AGS, systemd, tlp, स्रोत से नेटिव बिल्ड",
          },
          {
            category: "एडिटर और टर्मिनल",
            items:
              "Neovim (LazyVim), Tmux, Kitty, VS Code (CodeLLDB), Catppuccin Mocha, Nerd Fonts (JetBrains Mono / Fira Code)",
          },
          {
            category: "CLI और सिंक",
            items: "ripgrep, fd, batcat, rsync (इंक्रीमेंटल USB बैकअप), Syncthing, Git",
          },
        ],
        notebookPrefix: "मैं पैटर्न, बिल्ड सुधार और गहन तकनीकी विश्लेषण अपनी ",
        notebookNotesLink: "नोट्स वॉल्ट",
        notebookMiddle: " और ",
        notebookBlogLink: "इंजीनियरिंग ब्लॉग",
        notebookSuffix: " में प्रलेखित करता हूँ।",
        beyondHeading: "टर्मिनल से परे",
        beyondItems: [
          {
            title: "हैकाथॉन और समस्या समाधान",
            detail:
              "आंतरिक Smart India Hackathon में Hub-and-Spoke सप्लाई चेन लॉजिस्टिक्स व वाहन रूटिंग समाधान, तथा IIT खड़गपुर Kshitij जैसे आयोजनों में सहभागिता।",
          },
          {
            title: "अंतर-विषयक जिज्ञासा",
            detail:
              "सॉफ़्टवेयर से परे Fire & Safety इंजीनियरिंग मानकों, विश्वसनीयता प्रोटोकॉल और फ़ेल-सेफ़ योजना का अध्ययन।",
          },
          {
            title: "ऑफ़लाइन दिनचर्या",
            detail:
              "नियमित बॉडीवेट स्ट्रेंथ ट्रेनिंग, अंतर-कॉलेज कैरम व स्कूल शतरंज सेमी-फ़ाइनलिस्ट, और ऐतिहासिक किलों, संग्रहालयों व वास्तुकला की यात्रा।",
          },
        ],
        closingHeading: "आइए साथ मिलकर कुछ मज़बूत बनाएँ",
        closingBody:
          "यदि आप Systems, C++ या Backend भूमिकाओं के लिए चयन कर रहे हैं—या Linux टूलिंग पर चर्चा करना चाहते हैं—तो बेझिझक संपर्क करें।",
        closingConnectCta: "संपर्क करें",
        closingProjectsCta: "प्रोजेक्ट्स देखें",
      },
      whyMe: {
        title: "मेरे साथ काम क्यों करें — सुमित कुमार",
        description:
          "सुमित कुमार के साथ काम क्यों करें — आधुनिक C++20–26, Linux इंटरफ़ेस, अपस्ट्रीम Conan Center Index PR, PostgreSQL पाइपलाइन और स्वचालित परीक्षण।",
        heading: "मेरे साथ काम क्यों करें",
        body: "अधिकांश छात्र पोर्टफोलियो सप्ताहांत ट्यूटोरियल से बने फ़्रेमवर्क दिखाते हैं। मैं अपना समय आधुनिक C++, Linux सिस्टम इंटरफ़ेस, ओपन-सोर्स बिल्ड पाइपलाइन और स्वचालित परीक्षणों में लगाता हूँ—जहाँ प्रदर्शन, शुद्धता और दीर्घकालिक रखरखाव वास्तव में मायने रखते हैं।",
        pillarsHeading: "प्रमाण-आधारित इंजीनियरिंग स्तंभ",
        pillars: [
          {
            title: "मैं एब्स्ट्रैक्शन परत के नीचे सहजता से काम करता हूँ",
            detail:
              "Linux inotify और sysfs/procfs पर इवेंट-संचालित C++ डेमन, Range-v3 को शुद्ध C++26 STL (std::chrono + कस्टम std::views अडैप्टर) में पोर्ट करना, और इस पोर्टफोलियो को हल्का रखने के लिए कस्टम C++ WebAssembly इंजन संकलित करना।",
          },
          {
            title: "मैंने वास्तविक, समीक्षित ओपन-सोर्स कोडबेस में योगदान दिया है",
            detail:
              "Conan Center Index में अपस्ट्रीम योगदान—जिसमें drogon के लिए CMake मॉड्यूल प्रोपेगेशन और drogon_ctl वर्चुअल एनवायरनमेंट पथ ठीक करने वाला PR #29276, तथा gtkmm, pangomm, elfutils, cairo और taglib रेसिपीज़ शामिल हैं—जिन्होंने कड़े क्रॉस-प्लेटफ़ॉर्म CI पास किए हैं।",
          },
          {
            title: "मैं परीक्षण और आर्किटेक्चर बदलावों को काम का हिस्सा मानता हूँ",
            detail:
              "C++23 एल्गोरिद्म के लिए पैरामीटराइज़्ड GoogleTest सूट, Python ऑटोमेशन के लिए pytest सूट, E2E + एक्सेसिबिलिटी सत्यापन, और डेटा बढ़ने पर द्विभाषी GeM टेंडर पाइपलाइन को SQLite से PostgreSQL में स्वच्छता से माइग्रेट करना।",
          },
          {
            title: "मैं संसाधन दक्षता और टिकाऊ टूलिंग को महत्व देता हूँ",
            detail:
              "कस्टम Wayland बार में आइडल RAM कम रखना, बिना अतिरिक्त बोझ के टर्मिनल ऑडियो टूलिंग और विश्वसनीय systemd + इंक्रीमेंटल rsync ऑटोमेशन।",
          },
        ],
        valueHeading: "मैं तुरंत कहाँ मूल्य जोड़ता हूँ",
        valueAreas: [
          {
            role: "C++ और सिस्टम इंजीनियरिंग",
            stack:
              "आधुनिक C++ (17/20/23/26), STL/Ranges, मल्टीथ्रेडिंग, GCC/Clang, CMake, Ninja, Meson, Autotools, Conan 2, Linux (inotify, sysfs, systemd)।",
          },
          {
            role: "बैकएंड और डेटा ऑटोमेशन",
            stack:
              "Python, Playwright, PDF/दस्तावेज़ पार्सिंग (pdfplumber, pypdfium2), PostgreSQL, SQL, pytest, संरचित स्क्रैपिंग पाइपलाइन।",
          },
          {
            role: "डेवलपर टूलिंग और QA",
            stack:
              "बिल्ड-सिस्टम पैकेजिंग, CLI टूल (CLI11, fmt, RapidXML), GitHub Actions CI/CD, GoogleTest, Playwright E2E ऑटोमेशन।",
          },
        ],
        weekOneHeading: "पहले सप्ताह में आप क्या उम्मीद कर सकते हैं",
        weekOneItems: [
          "मौजूदा Linux वातावरण, Git वर्कफ़्लो, कंपाइलर, डिबगर और बिल्ड ग्राफ़ में बिना अतिरिक्त मार्गदर्शन के तेज़ ऑनबोर्डिंग।",
          "स्पष्ट मूल-कारण विश्लेषण और सीमित दायरे वाले साफ़ पुल-रिक्वेस्ट।",
          "हैपी-पाथ से आगे पूर्ण स्वामित्व—यूनिट/E2E टेस्ट लिखना, एज-केस सुधारना और निर्णय प्रलेखित करना।",
        ],
        bottomHeading: "क्या किसी इंटर्नशिप या भूमिका पर चर्चा करनी है?",
        bottomBody: "त्वरित उत्तर, रिपॉज़िटरी वॉकथ्रू या मेरे रिज़्यूमे PDF के लिए सीधे संपर्क करें।",
        bottomCta: "संपर्क पृष्ठ पर जाएँ",
      },
      projects: {
        title: "प्रोजेक्ट्स — सुमित कुमार",
        description: "सुमित कुमार के इंजीनियरिंग प्रोजेक्ट्स और केस स्टडी।",
        heading: "प्रोजेक्ट्स",
        body: "आर्किटेक्चर निर्णयों, ट्रेड-ऑफ़ और मापने योग्य परिणामों पर आधारित इंजीनियरिंग केस स्टडी।",
        featuredBadge: "विशेष",
        visitSite: "लाइव साइट देखें",
        viewSource: "GitHub रिपॉज़िटरी",
        readCaseStudy: "प्रोजेक्ट विवरण",
        backToProjects: "सभी प्रोजेक्ट्स",
        highlightsHeading: "मुख्य इंजीनियरिंग विशेषताएँ",
        readmeHeading: "दस्तावेज़ीकरण और README",
        readmeEmpty: "GitHub प्रोजेक्ट मेटाडेटा सिंक करने के बाद README दस्तावेज़ीकरण यहाँ दिखाई देगा।",
        tocHeading: "इस पृष्ठ पर",
        starsLabel: "स्टार्स",
        forksLabel: "फ़ोर्क्स",
        updatedLabel: "अपडेटेड",
        emptyState: "अभी कोई प्रोजेक्ट कॉन्फ़िगर नहीं है।",
      },
      blog: {
        title: "ब्लॉग्स — सुमित कुमार",
        description: "सुमित कुमार के तकनीकी लेख और निबंध।",
        heading: "ब्लॉग्स",
        body: "वेब इंजीनियरिंग, प्रदर्शन अनुकूलन, सिस्टम आर्किटेक्चर और इंटरैक्टिव वेब लेख।",
        backToBlog: "सभी लेख",
        allTags: "सभी",
        clearTag: "सभी लेख दिखाएं",
        readingMinutes: "मिनट पठन",
        publishedLabel: "प्रकाशित",
        updatedLabel: "अपडेटेड",
        tocHeading: "इस पृष्ठ पर",
        relatedHeading: "संबंधित लेख",
        prevPost: "पिछला लेख",
        nextPost: "अगला लेख",
        interactiveBadge: "इंटरैक्टिव",
        rssFeedLabel: "RSS फ़ीड",
        canonicalEnBadge: "EN",
        emptyState: "अभी कोई प्रकाशित ब्लॉग पोस्ट नहीं है।",
        noMatches: "चयनित टैग से मेल खाने वाला कोई लेख नहीं मिला।",
      },
      notes: {
        title: "नोट्स — सुमित कुमार",
        description: "सुमित कुमार के आपस में जुड़े तकनीकी नोट्स, आर्किटेक्चर मेमो और अध्ययन संदर्भ।",
        heading: "नोट्स",
        body: "मेरे GitHub नोट्स रिपॉज़िटरी से सिंक किए गए तकनीकी नोट्स और संदर्भ मार्गदर्शिकाएँ। प्रत्येक नोट अपने मूल अंग्रेज़ी पृष्ठ पर खुलता है।",
        statsNotes: "नोट्स",
        statsTopics: "विषय",
        statsLinks: "लिंक",
        startHere: "मुख्य सूचकांक",
        openVaultIndex: "मास्टर इंडेक्स खोलें",
        allTopics: "सभी विषय",
        filterLabel: "सामग्री, शीर्षक या टैग से सभी नोट्स खोजें",
        filterPlaceholder: "नोट्स खोजें (जैसे C++, CMake, Git, scoped_lock)...",
        filterEmpty: "आपकी खोज से मेल खाने वाला कोई नोट नहीं मिला।",
        clearFilter: "साफ़ करें",
        searchLoading: "नोट्स खोजे जा रहे हैं...",
        searchResultsSingular: "नोट मिला",
        searchResultsPlural: "नोट्स मिले",
        searchLoadMore: "और नोट्स दिखाएं",
        searchDevUnavailable:
          "पूर्ण-पाठ नोट्स खोज इंडेक्स प्रोडक्शन बिल्ड के दौरान बनता है। देव मोड में सक्षम करने के लिए एक बार vp run build चलाएं।",
        searchError: "नोट्स खोज अभी लोड नहीं हो सकी। कृपया पुनः प्रयास करें।",
        backToNotes: "सभी नोट्स",
        tocHeading: "इस पृष्ठ पर",
        outgoingLinks: "इस नोट में जुड़े लिंक",
        backlinks: "अन्य नोट्स से संदर्भ",
        relatedInTopic: "इस विषय के अन्य नोट्स",
        readingMinutes: "मिनट पठन",
        createdLabel: "निर्मित",
        canonicalEnBadge: "EN",
        canonicalNotice: "मूल अंग्रेज़ी नोट",
        emptyState: "अभी कोई नोट सिंक नहीं है।",
        navPanelHeading: "नोट्स नेविगेशन",
        navPanelToggle: "सभी नोट्स देखें",
        navFilterPlaceholder: "नोट खोजें...",
      },
      notFound: {
        title: "पृष्ठ नहीं मिला — सुमित कुमार",
        description: "अनुरोधित पृष्ठ नहीं मिल सका।",
        heading: "404 — पृष्ठ नहीं मिला",
        body: "आप जिस पृष्ठ की तलाश कर रहे हैं वह मौजूद नहीं है या स्थानांतरित हो गया है।",
        ctaHome: "होम पर लौटें",
      },
      connect: {
        title: "संपर्क करें — सुमित कुमार",
        description: "ईमेल, GitHub, LinkedIn या संपर्क फ़ॉर्म के माध्यम से सुमित कुमार से जुड़ें।",
        heading: "संपर्क करें",
        body: "नीचे दिए गए किसी भी माध्यम से सीधे संपर्क करें या फ़ॉर्म से संदेश भेजें। मैं आमतौर पर 1–2 कार्यदिवसों में उत्तर देता हूँ।",
        channelsHeading: "सीधे संपर्क माध्यम",
        availabilityLabel: "उपलब्धता और समय क्षेत्र",
        availabilityText: "फुल-टाइम सॉफ़्टवेयर इंजीनियरिंग भूमिकाओं और चुनिंदा सहयोगों के लिए उपलब्ध।",
        locationLabel: "स्थान",
        timezoneLabel: "समय क्षेत्र",
        emailLabel: "ईमेल",
        emailAction: "ईमेल भेजें",
        copyEmailLabel: "ईमेल पता कॉपी करें",
        copyEmailButton: "कॉपी",
        copyEmailSuccess: "ईमेल पता कॉपी हो गया!",
        copyEmailError: "स्वचालित कॉपी विफल रही। कृपया सीधे ईमेल लिंक का उपयोग करें।",
        githubLabel: "GitHub",
        linkedinLabel: "LinkedIn",
        resumeLabel: "रिज़्यूमे PDF",
        resumeDownload: "रिज़्यूमे डाउनलोड करें (PDF)",
        resumeOnRequest: "ईमेल द्वारा अनुरोध पर उपलब्ध",
        instagramLabel: "Instagram",
        kofiLabel: "Ko-fi",
        formHeading: "संदेश भेजें",
        formIntro: "सीधे संदेश बिना किसी ट्रैकर के मेरे इनबॉक्स में पहुँचते हैं।",
        nameLabel: "नाम",
        namePlaceholder: "आपका नाम",
        emailFieldLabel: "ईमेल",
        emailPlaceholder: "you@example.com",
        subjectLabel: "विषय",
        subjectPlaceholder: "आप किस बारे में बात करना चाहते हैं?",
        messageLabel: "संदेश",
        messagePlaceholder: "अपने प्रोजेक्ट, अवसर या प्रश्न का संक्षिप्त विवरण लिखें...",
        submitButton: "संदेश भेजें",
        submittingButton: "भेजा जा रहा है...",
        statusSending: "आपका संदेश भेजा जा रहा है...",
        statusSent: "संपर्क करने के लिए धन्यवाद — आपका संदेश भेज दिया गया है।",
        statusRedirectSent: "संपर्क करने के लिए धन्यवाद — आपका संदेश प्राप्त हो गया है।",
        statusNotConfigured: "इस परिवेश में ऑनलाइन फ़ॉर्म कॉन्फ़िगर नहीं है। कृपया सीधे मेरा ईमेल पता कॉपी करें।",
        statusError: "अभी संदेश भेजना संभव नहीं है। कृपया नीचे दिए गए ईमेल पते का उपयोग करें।",
        fallbackHint: "वैकल्पिक संपर्क: ravirajkarn21@gmail.com",
        errors: {
          invalid_name: "कृपया अपना नाम दर्ज करें (1 से 80 अक्षर)।",
          invalid_email: "कृपया एक मान्य ईमेल पता दर्ज करें (अधिकतम 120 अक्षर)।",
          disposable_email: "कृपया अस्थायी ईमेल के बजाय मान्य ईमेल पता उपयोग करें।",
          invalid_subject: "कृपया विषय दर्ज करें (1 से 100 अक्षर)।",
          message_too_short: "कृपया संदेश में कम से कम 10 अक्षर लिखें।",
          message_too_long: "कृपया संदेश को 2,000 अक्षरों के भीतर रखें।",
          dwell_too_fast: "कृपया भेजने से पहले अपने संदेश की जाँच करने के लिए थोड़ा समय लें।",
        },
      },
    },
  },
} as const satisfies Record<Locale, UiDictionary>;

export function useTranslations(locale: Locale = DEFAULT_LOCALE): UiDictionary {
  return ui[locale] ?? ui[DEFAULT_LOCALE];
}
