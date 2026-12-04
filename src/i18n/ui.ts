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
    };
    blog: {
      title: string;
      description: string;
      heading: string;
      body: string;
    };
    notes: {
      title: string;
      description: string;
      heading: string;
      body: string;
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
      empty: "No matching pages found.",
      badgePage: "Page",
      badgeSection: "Section",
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
      },
      blog: {
        title: "Blogs — Sumit Kumar",
        description: "Articles and essays by Sumit Kumar.",
        heading: "Blogs",
        body: "Long-form articles on web engineering, performance optimization, and developer experience.",
      },
      notes: {
        title: "Notes — Sumit Kumar",
        description: "Technical notes and reference snippets by Sumit Kumar.",
        heading: "Notes",
        body: "Short technical notes, architecture memos, and quick reference guides.",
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
      empty: "कोई मिलता-जुलता पृष्ठ नहीं मिला।",
      badgePage: "पृष्ठ",
      badgeSection: "अनुभाग",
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
      },
      blog: {
        title: "ब्लॉग्स — सुमित कुमार",
        description: "सुमित कुमार के तकनीकी लेख और निबंध।",
        heading: "ब्लॉग्स",
        body: "वेब इंजीनियरिंग, प्रदर्शन अनुकूलन और डेवलपर अनुभव पर विस्तृत लेख।",
      },
      notes: {
        title: "नोट्स — सुमित कुमार",
        description: "सुमित कुमार के संक्षिप्त तकनीकी नोट्स और संदर्भ सामग्री।",
        heading: "नोट्स",
        body: "संक्षिप्त तकनीकी नोट्स, आर्किटेक्चर मेमो और त्वरित संदर्भ मार्गदर्शिकाएँ।",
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
