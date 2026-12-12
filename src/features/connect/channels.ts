import { withBase } from "../../i18n/base.ts";

export interface ConnectProfileConfig {
  readonly name: string;
  readonly email: string;
  readonly githubUrl: string;
  readonly linkedinUrl: string;
  readonly instagramUrl: string;
  readonly kofiUrl: string;
  readonly resumePath: string;
  readonly locationEn: string;
  readonly locationHi: string;
  readonly timezone: string;
}

export const CONNECT_PROFILE: ConnectProfileConfig = {
  name: "Sumit Kumar",
  email: "ravirajkarn21@gmail.com",
  githubUrl: "https://github.com/ravirajkarn",
  linkedinUrl: "https://www.linkedin.com/in/ravirajkarn",
  instagramUrl: "https://www.instagram.com/_mitsu2_/",
  kofiUrl: "https://ko-fi.com/ravirajkarn",
  resumePath: "/resume.pdf",
  locationEn: "Kolkata, India",
  locationHi: "कोलकाता, भारत",
  timezone: "IST (UTC+5:30)",
} as const;

export type DirectChannelId = "email" | "github" | "linkedin" | "resume" | "instagram" | "kofi";

export interface DirectChannelItem {
  id: DirectChannelId;
  href: string;
  displayValue: string;
  external: boolean;
  available: boolean;
}

/**
 * Builds the 6 actionable direct contact & profile channels (alongside Location & Timezone).
 * Marks the Resume PDF channel available only when `public/resume.pdf` exists at build time.
 */
export function buildDirectChannels(resumeAvailable: boolean): DirectChannelItem[] {
  return [
    {
      id: "email",
      href: `mailto:${CONNECT_PROFILE.email}`,
      displayValue: CONNECT_PROFILE.email,
      external: false,
      available: true,
    },
    {
      id: "github",
      href: CONNECT_PROFILE.githubUrl,
      displayValue: "github.com/ravirajkarn",
      external: true,
      available: true,
    },
    {
      id: "linkedin",
      href: CONNECT_PROFILE.linkedinUrl,
      displayValue: "linkedin.com/in/ravirajkarn",
      external: true,
      available: true,
    },
    {
      id: "resume",
      href: withBase(CONNECT_PROFILE.resumePath),
      displayValue: "resume.pdf",
      external: false,
      available: resumeAvailable,
    },
    {
      id: "instagram",
      href: CONNECT_PROFILE.instagramUrl,
      displayValue: "@_mitsu2_",
      external: true,
      available: true,
    },
    {
      id: "kofi",
      href: CONNECT_PROFILE.kofiUrl,
      displayValue: "ko-fi.com/ravirajkarn",
      external: true,
      available: true,
    },
  ];
}
