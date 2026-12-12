import { getLocaleConfig, type Locale } from "../../i18n/locales.ts";
import { CONNECT_PROFILE } from "./channels.ts";

export interface RawConnectInput {
  name?: string;
  email?: string;
  subject?: string;
  message?: string;
}

export interface SanitizedConnectInput {
  name: string;
  email: string;
  subject: string;
  message: string;
}

export type ConnectValidationErrorCode =
  | "invalid_name"
  | "invalid_email"
  | "disposable_email"
  | "invalid_subject"
  | "message_too_short"
  | "message_too_long";

export type ConnectValidationResult =
  | { ok: true; data: SanitizedConnectInput }
  | { ok: false; code: ConnectValidationErrorCode };

export interface Web3FormsPayload {
  access_key: string;
  subject: string;
  from_name: string;
  email: string;
  message: string;
  botcheck: boolean;
  redirect?: string;
}

const DISPOSABLE_EMAIL_DOMAINS = new Set<string>([
  "10minutemail.com",
  "dispostable.com",
  "getnada.com",
  "guerrillamail.com",
  "mailinator.com",
  "sharklasers.com",
  "temp-mail.org",
  "tempmail.com",
  "throwawaymail.com",
  "trashmail.com",
  "yopmail.com",
]);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Strips CR/LF control characters to prevent header injection in single-line fields. */
export function sanitizeHeaderField(raw: string | undefined): string {
  return (raw ?? "")
    .replace(/[\r\n\0]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Validates and normalizes contact form fields with length bounds and disposable domain checks. */
export function validateConnectPayload(input: RawConnectInput): ConnectValidationResult {
  const name = sanitizeHeaderField(input.name);
  if (name.length === 0 || name.length > 80) {
    return { ok: false, code: "invalid_name" };
  }

  const email = sanitizeHeaderField(input.email);
  if (email.length === 0 || email.length > 120 || !EMAIL_PATTERN.test(email)) {
    return { ok: false, code: "invalid_email" };
  }

  const domain = email.split("@").pop()?.toLowerCase() ?? "";
  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) {
    return { ok: false, code: "disposable_email" };
  }

  const subject = sanitizeHeaderField(input.subject);
  if (subject.length === 0 || subject.length > 100) {
    return { ok: false, code: "invalid_subject" };
  }

  const message = (input.message ?? "").replace(/\0/g, "").trim();
  if (message.length < 10) {
    return { ok: false, code: "message_too_short" };
  }
  if (message.length > 2000) {
    return { ok: false, code: "message_too_long" };
  }

  return {
    ok: true,
    data: { name, email, subject, message },
  };
}

/** Checks minimum human interaction dwell time before form submission to filter fast bots. */
export function isDwellTimeSatisfied(
  mountedAtMs: number,
  submittedAtMs: number,
  minMs = 2500,
): boolean {
  if (!Number.isFinite(mountedAtMs) || !Number.isFinite(submittedAtMs)) {
    return false;
  }
  return submittedAtMs - mountedAtMs >= minMs;
}

/** Builds a Web3Forms JSON payload with `[Portfolio]` subject prefix and honeypot field. */
export function buildWeb3FormsPayload(
  input: SanitizedConnectInput,
  options: {
    accessKey: string;
    redirectUrl?: string;
    botcheck?: boolean;
  },
): Web3FormsPayload {
  const cleanName = sanitizeHeaderField(input.name);
  const cleanEmail = sanitizeHeaderField(input.email);
  const cleanSubject = sanitizeHeaderField(input.subject);
  const formattedSubject = /^\[Portfolio\]/i.test(cleanSubject)
    ? cleanSubject
    : `[Portfolio] ${cleanSubject}`;

  return {
    access_key: options.accessKey.trim(),
    subject: formattedSubject,
    from_name: cleanName,
    email: cleanEmail,
    message: input.message.trim(),
    botcheck: Boolean(options.botcheck),
    ...(options.redirectUrl ? { redirect: options.redirectUrl } : {}),
  };
}

/** Builds structured `ContactPage` + `BreadcrumbList` JSON-LD for `/connect` routes. */
export function buildConnectJsonLd(options: {
  pageUrl: string;
  homeUrl: string;
  homeLabel: string;
  connectLabel: string;
  locale: Locale;
  title: string;
  description: string;
}) {
  const { bcp47 } = getLocaleConfig(options.locale);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ContactPage",
        "@id": `${options.pageUrl}#contactpage`,
        name: options.title,
        description: options.description,
        url: options.pageUrl,
        inLanguage: bcp47,
        mainEntity: {
          "@type": "Person",
          name: CONNECT_PROFILE.name,
          email: `mailto:${CONNECT_PROFILE.email}`,
          sameAs: [
            CONNECT_PROFILE.githubUrl,
            CONNECT_PROFILE.linkedinUrl,
            CONNECT_PROFILE.instagramUrl,
            CONNECT_PROFILE.kofiUrl,
          ],
          homeLocation: {
            "@type": "Place",
            name: options.locale === "hi" ? CONNECT_PROFILE.locationHi : CONNECT_PROFILE.locationEn,
          },
        },
      },
      {
        "@type": "BreadcrumbList",
        inLanguage: bcp47,
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: options.homeLabel,
            item: options.homeUrl,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: options.connectLabel,
            item: options.pageUrl,
          },
        ],
      },
    ],
  };
}
