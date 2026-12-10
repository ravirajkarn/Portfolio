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
      intro: string;
      ctaProjects: string;
      ctaAbout: string;
      cardAboutDesc: string;
      cardWhyMeDesc: string;
      cardProjectsDesc: string;
      cardBlogDesc: string;
      cardNotesDesc: string;
    };
    about: {
      title: string;
      description: string;
      heading: string;
      body: string;
    };
    whyMe: {
      title: string;
      description: string;
      heading: string;
      body: string;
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
  };
}

export const ui = {
  en: {
    siteTitle: "Sumit Kumar — Developer Portfolio",
    siteDescription:
      "Personal developer portfolio featuring About Me, Why Me, Projects, Blogs, and Notes.",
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
    instagram: {
      heading: "Beyond the Code",
      description:
        "Recent photography, travel moments, and weekend snapshots synced at build time.",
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
        title: "Sumit Kumar — Developer Portfolio",
        description:
          "Personal developer portfolio featuring About Me, Why Me, Projects, Blogs, and Notes.",
        badge: "Software Engineer & Builder",
        heading: "Building fast, resilient, and human-centered software.",
        intro:
          "Welcome to my portfolio. Explore my background, engineering approach, featured case studies, articles, and working notes using the navigation bar above.",
        ctaProjects: "View Projects",
        ctaAbout: "About Me",
        cardAboutDesc: "Background, core principles, and technical focus areas.",
        cardWhyMeDesc: "How I approach architecture, trade-offs, and product delivery.",
        cardProjectsDesc: "Deep engineering case studies with real-world outcomes.",
        cardBlogDesc: "Long-form essays on systems design, web performance, and tooling.",
        cardNotesDesc: "Concise technical snippets, reference patterns, and learnings.",
      },
      about: {
        title: "About Me — Sumit Kumar",
        description: "About Sumit Kumar — background, experience, and engineering focus.",
        heading: "About Me",
        body: "I am Sumit Kumar, a developer focused on clean web architecture, fast user interfaces, and reliable developer tooling.",
      },
      whyMe: {
        title: "Why Me — Sumit Kumar",
        description: "Why work with Sumit Kumar — engineering principles, ownership, and impact.",
        heading: "Why Me",
        body: "I combine strong systems fundamentals, accessible mobile-first execution, and pragmatic product judgment to ship maintainable software without unnecessary complexity.",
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
    },
  },
  hi: {
    siteTitle: "सुमित कुमार — डेवलपर पोर्टफोलियो",
    siteDescription: "मेरे बारे में, मैं ही क्यों, प्रोजेक्ट्स, ब्लॉग्स और नोट्स के साथ व्यक्तिगत डेवलपर पोर्टफोलियो।",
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
    instagram: {
      heading: "कोड से परे — फ़ोटोग्राफ़ी",
      description: "बिल्ड टाइम पर सिंक किए गए हाल के पल, यात्रा फ़ोटोग्राफ़ी और सप्ताहांत की झलकियाँ।",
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
        title: "सुमित कुमार — डेवलपर पोर्टफोलियो",
        description: "मेरे बारे में, मैं ही क्यों, प्रोजेक्ट्स, ब्लॉग्स और नोट्स के साथ व्यक्तिगत डेवलपर पोर्टफोलियो।",
        badge: "सॉफ़्टवेयर इंजीनियर और बिल्डर",
        heading: "तेज़, विश्वसनीय और उपयोगकर्ता-केंद्रित सॉफ़्टवेयर का निर्माण।",
        intro:
          "मेरे पोर्टफोलियो में आपका स्वागत है। ऊपर दिए गए नेविगेशन बार के माध्यम से मेरा परिचय, कार्यशैली, प्रोजेक्ट्स, लेख और तकनीकी नोट्स देखें।",
        ctaProjects: "प्रोजेक्ट्स देखें",
        ctaAbout: "मेरे बारे में",
        cardAboutDesc: "पृष्ठभूमि, मुख्य सिद्धांत और तकनीकी विशेषज्ञता क्षेत्र।",
        cardWhyMeDesc: "आर्किटेक्चर, ट्रेड-ऑफ़ और उत्पाद डिलीवरी के प्रति मेरा दृष्टिकोण।",
        cardProjectsDesc: "वास्तविक परिणामों के साथ विस्तृत इंजीनियरिंग केस स्टडी।",
        cardBlogDesc: "सिस्टम डिज़ाइन, वेब प्रदर्शन और टूलिंग पर विस्तृत लेख।",
        cardNotesDesc: "संक्षिप्त तकनीकी नोट्स, संदर्भ पैटर्न और सीख।",
      },
      about: {
        title: "मेरे बारे में — सुमित कुमार",
        description: "सुमित कुमार के बारे में — पृष्ठभूमि, अनुभव और इंजीनियरिंग फोकस।",
        heading: "मेरे बारे में",
        body: "मैं सुमित कुमार हूँ, एक डेवलपर जो स्वच्छ वेब आर्किटेक्चर, तेज़ यूज़र इंटरफ़ेस और विश्वसनीय डेवलपर टूलिंग बनाने पर केंद्रित है।",
      },
      whyMe: {
        title: "मैं ही क्यों — सुमित कुमार",
        description: "सुमित कुमार के साथ क्यों काम करें — इंजीनियरिंग सिद्धांत, स्वामित्व और प्रभाव।",
        heading: "मैं ही क्यों",
        body: "मैं मज़बूत सिस्टम फ़ंडामेंटल्स, मोबाइल-फ़र्स्ट निष्पादन और व्यावहारिक प्रोडक्ट निर्णय को जोड़कर बिना अनावश्यक जटिलता के टिकाऊ सॉफ़्टवेयर तैयार करता हूँ।",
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
    },
  },
} as const satisfies Record<Locale, UiDictionary>;

export function useTranslations(locale: Locale = DEFAULT_LOCALE): UiDictionary {
  return ui[locale] ?? ui[DEFAULT_LOCALE];
}
