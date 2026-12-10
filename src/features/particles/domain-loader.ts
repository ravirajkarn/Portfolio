import { withBase } from "../../i18n/base.ts";
import { DEFAULT_LOCALE, isLocale, type Locale } from "../../i18n/locales.ts";
import { useTranslations } from "../../i18n/ui.ts";
import {
  PARTICLE_DECK_DOMAINS,
  PARTICLE_SHARD_SIZE,
  type ParticleDeckDomain,
  type ParticleDeckItem,
  type ParticleDeckMeta,
} from "./types.ts";
import type { ParticleRecord } from "./particle.ts";

export interface DomainLoaderOptions {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  randomFn?: () => number;
}

interface DomainRuntimeDeck {
  shards: number;
  fallbackHref: string;
  shardQueue: number[];
  itemDeck: ParticleDeckItem[];
  pendingDraw: Promise<ParticleDeckItem> | null;
}

interface LocaleRuntimeState {
  metaPromise: Promise<ParticleDeckMeta> | null;
  meta: ParticleDeckMeta | null;
  decks: Map<ParticleDeckDomain, DomainRuntimeDeck>;
}

export interface ParticleDomainLoader {
  fetchMeta: (locale: Locale) => Promise<ParticleDeckMeta>;
  drawNextItem: (locale: Locale, domain: ParticleDeckDomain) => Promise<ParticleDeckItem>;
  bindParticle: (record: ParticleRecord, locale: Locale) => Promise<ParticleDeckItem>;
  resetLocaleCache: (locale?: Locale) => void;
  unbindRecordsOnLocaleChange: (records: readonly ParticleRecord[], activeLocale: Locale) => void;
}

function shuffleInPlace<T>(items: T[], randomFn: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(randomFn() * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

function buildFallbackMeta(locale: Locale): ParticleDeckMeta {
  const prefix = locale === DEFAULT_LOCALE ? "" : `/${locale}`;
  return {
    locale,
    shardSize: PARTICLE_SHARD_SIZE,
    domains: {
      notes: { count: 0, shards: 0, fallbackHref: withBase(`${prefix}/notes`) },
      projects: { count: 0, shards: 0, fallbackHref: withBase(`${prefix}/projects`) },
      social: {
        count: 0,
        shards: 0,
        fallbackHref: `${withBase(`${prefix}/about`)}#instagram-gallery`,
      },
      blog: { count: 0, shards: 0, fallbackHref: withBase(`${prefix}/blog`) },
      pages: { count: 0, shards: 0, fallbackHref: withBase(prefix || "/") },
    },
  };
}

function createFallbackItem(
  locale: Locale,
  domain: ParticleDeckDomain,
  fallbackHref: string,
): ParticleDeckItem {
  const t = useTranslations(locale);
  const badgeMap: Record<ParticleDeckDomain, string> = {
    notes: t.particles.domains.notes,
    projects: t.particles.domains.projects,
    social: t.particles.domains.social,
    blog: t.particles.domains.blog,
    pages: t.search.badgePage,
  };
  const titleMap: Record<ParticleDeckDomain, string> = {
    notes: t.pages.notes.heading,
    projects: t.pages.projects.heading,
    social: t.instagram.heading,
    blog: t.pages.blog.heading,
    pages: t.nav.home,
  };
  const summaryMap: Record<ParticleDeckDomain, string> = {
    notes: t.pages.notes.description,
    projects: t.pages.projects.description,
    social: t.instagram.description,
    blog: t.pages.blog.description,
    pages: t.pages.home.description,
  };

  return {
    id: `fallback:${locale}:${domain}`,
    domain,
    title: titleMap[domain],
    summary: summaryMap[domain],
    href: fallbackHref,
    ctaLabel: t.particles.modalOpenLink,
    badge: badgeMap[domain],
  };
}

function normalizeParticlesBaseUrl(raw?: string): string {
  const candidate = (raw ?? withBase("/particles")).trim().replace(/\/+$/, "");
  return candidate || "/particles";
}

function normalizeLocaleCode(raw: string): Locale {
  return isLocale(raw) ? raw : DEFAULT_LOCALE;
}

/** Create a lazy, deduplicated sharded-deck fetcher with Fisher-Yates shuffling and bind-once records. */
export function createDomainLoader(options: DomainLoaderOptions = {}): ParticleDomainLoader {
  const randomFn = options.randomFn ?? Math.random;
  const resolveFetch = (): typeof fetch | null => {
    if (options.fetchImpl) return options.fetchImpl;
    if (typeof globalThis.fetch === "function") return globalThis.fetch.bind(globalThis);
    return null;
  };
  const getBaseUrl = () => normalizeParticlesBaseUrl(options.baseUrl);

  const localeStates = new Map<Locale, LocaleRuntimeState>();
  const bindingPromises = new WeakMap<
    ParticleRecord,
    { locale: Locale; promise: Promise<ParticleDeckItem> }
  >();

  const getLocaleState = (locale: Locale): LocaleRuntimeState => {
    let state = localeStates.get(locale);
    if (!state) {
      state = {
        metaPromise: null,
        meta: null,
        decks: new Map(),
      };
      localeStates.set(locale, state);
    }
    return state;
  };

  const fetchMeta = async (rawLocale: Locale): Promise<ParticleDeckMeta> => {
    const locale = normalizeLocaleCode(rawLocale);
    const state = getLocaleState(locale);
    if (state.meta) return state.meta;
    if (state.metaPromise) return state.metaPromise;

    const fetcher = resolveFetch();
    if (!fetcher) {
      const fallback = buildFallbackMeta(locale);
      state.meta = fallback;
      return fallback;
    }

    const url = `${getBaseUrl()}/${locale}/meta.json`;
    state.metaPromise = fetcher(url, { headers: { Accept: "application/json" } })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const parsed = (await res.json()) as ParticleDeckMeta;
        if (!parsed?.domains) throw new Error("Invalid particle meta payload");
        state.meta = parsed;
        return parsed;
      })
      .catch(() => {
        const fallback = buildFallbackMeta(locale);
        state.meta = fallback;
        return fallback;
      })
      .finally(() => {
        state.metaPromise = null;
      });

    return state.metaPromise;
  };

  const drawFromDeck = async (
    locale: Locale,
    domain: ParticleDeckDomain,
    state: LocaleRuntimeState,
    deck: DomainRuntimeDeck,
  ): Promise<ParticleDeckItem> => {
    if (deck.itemDeck.length > 0) {
      return deck.itemDeck.pop()!;
    }

    if (deck.shards <= 0) {
      return createFallbackItem(locale, domain, deck.fallbackHref);
    }

    if (deck.shardQueue.length === 0) {
      const indices = Array.from({ length: deck.shards }, (_, i) => i);
      shuffleInPlace(indices, randomFn);
      deck.shardQueue.push(...indices);
    }

    const nextShard = deck.shardQueue.pop()!;
    const fetcher = resolveFetch();
    if (!fetcher) {
      return createFallbackItem(locale, domain, deck.fallbackHref);
    }

    try {
      const url = `${getBaseUrl()}/${locale}/${domain}/${nextShard}.json`;
      const res = await fetcher(url, { headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const rawItems = (await res.json()) as unknown;
      if (!Array.isArray(rawItems) || rawItems.length === 0) {
        return createFallbackItem(locale, domain, deck.fallbackHref);
      }
      const items = (rawItems as ParticleDeckItem[]).slice();
      shuffleInPlace(items, randomFn);
      deck.itemDeck.push(...items);
      return deck.itemDeck.pop() ?? createFallbackItem(locale, domain, deck.fallbackHref);
    } catch {
      return createFallbackItem(locale, domain, deck.fallbackHref);
    }
  };

  const drawNextItem = async (
    rawLocale: Locale,
    domain: ParticleDeckDomain,
  ): Promise<ParticleDeckItem> => {
    const locale = normalizeLocaleCode(rawLocale);
    const meta = await fetchMeta(locale);
    const state = getLocaleState(locale);
    const info = meta.domains[domain];

    let deck = state.decks.get(domain);
    if (!deck) {
      deck = {
        shards: info?.shards ?? 0,
        fallbackHref: info?.fallbackHref ?? buildFallbackMeta(locale).domains[domain].fallbackHref,
        shardQueue: [],
        itemDeck: [],
        pendingDraw: null,
      };
      state.decks.set(domain, deck);
    }

    // Fast path: already populated deck pops synchronously without async queue wait
    if (deck.itemDeck.length > 0) {
      return deck.itemDeck.pop()!;
    }

    // Share one network fetch when multiple particles of the same domain trigger concurrently
    if (deck.pendingDraw) {
      await deck.pendingDraw.catch(() => {});
      if (deck.itemDeck.length > 0) {
        return deck.itemDeck.pop()!;
      }
    }

    const promise = drawFromDeck(locale, domain, state, deck).finally(() => {
      if (deck) deck.pendingDraw = null;
    });
    deck.pendingDraw = promise;
    return promise;
  };

  const bindParticle = async (
    record: ParticleRecord,
    rawLocale: Locale,
  ): Promise<ParticleDeckItem> => {
    const locale = normalizeLocaleCode(rawLocale);
    const domain: ParticleDeckDomain =
      record.domain && PARTICLE_DECK_DOMAINS.includes(record.domain) ? record.domain : "notes";

    if (record.payload && record.boundLocale === locale) {
      return record.payload as ParticleDeckItem;
    }

    const existing = bindingPromises.get(record);
    if (existing && existing.locale === locale) {
      return existing.promise;
    }

    const promise = drawNextItem(locale, domain)
      .then((item) => {
        // Bind once for this locale if not already superseded by a locale reset
        if (!record.payload || record.boundLocale !== locale) {
          record.payload = item;
          record.boundLocale = locale;
        }
        return record.payload as ParticleDeckItem;
      })
      .finally(() => {
        const current = bindingPromises.get(record);
        if (current && current.promise === promise) {
          bindingPromises.delete(record);
        }
      });

    bindingPromises.set(record, { locale, promise });
    return promise;
  };

  const resetLocaleCache = (locale?: Locale): void => {
    if (locale) {
      localeStates.delete(normalizeLocaleCode(locale));
    } else {
      localeStates.clear();
    }
  };

  const unbindRecordsOnLocaleChange = (
    records: readonly ParticleRecord[],
    activeLocale: Locale,
  ): void => {
    const locale = normalizeLocaleCode(activeLocale);
    for (let i = 0; i < records.length; i++) {
      const rec = records[i];
      if (!rec.domain) continue;
      if (rec.boundLocale && rec.boundLocale !== locale) {
        rec.payload = undefined;
        rec.boundLocale = undefined;
        bindingPromises.delete(rec);
      }
    }
  };

  return {
    fetchMeta,
    drawNextItem,
    bindParticle,
    resetLocaleCache,
    unbindRecordsOnLocaleChange,
  };
}

let sharedDomainLoader: ParticleDomainLoader | null = null;
let sharedBaseUrl = "";

/** Get or initialize the browser singleton `ParticleDomainLoader` bound to the runtime base path. */
export function getSharedDomainLoader(baseUrl?: string): ParticleDomainLoader {
  const normalized = normalizeParticlesBaseUrl(baseUrl);
  if (!sharedDomainLoader || (baseUrl && sharedBaseUrl !== normalized)) {
    sharedBaseUrl = normalized;
    sharedDomainLoader = createDomainLoader({ baseUrl: normalized });
  }
  return sharedDomainLoader;
}
