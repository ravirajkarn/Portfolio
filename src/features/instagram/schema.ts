import { z } from "astro/zod";

/** Strict HTTPS-only URL validator rejecting http:, data:, javascript:, and malformed URLs. */
export const httpsUrlSchema = z
  .string()
  .trim()
  .url()
  .refine((value) => {
    try {
      return new URL(value).protocol === "https:";
    } catch {
      return false;
    }
  }, "URL must use the https: protocol");

/** Safe identifier for downloaded media filenames (numeric IG IDs or safe test IDs). */
export const safeMediaIdSchema = z
  .string()
  .min(1)
  .regex(/^[a-zA-Z0-9_-]+$/, "Media ID contains unsafe path characters");

/** Safe relative local path within `src/assets/instagram/` (never an external URL or traversal). */
export const safeLocalMediaPathSchema = z
  .string()
  .min(1)
  .refine(
    (value) => !value.includes("://") && !value.startsWith("//") && !value.includes(".."),
    "localMediaPath must be a safe local asset path",
  );

export const instagramMediaTypeSchema = z.enum(["IMAGE", "VIDEO", "CAROUSEL_ALBUM"]);
export const instagramChildMediaTypeSchema = z.enum(["IMAGE", "VIDEO"]);

export const instagramRawChildSchema = z.object({
  id: safeMediaIdSchema,
  media_type: instagramChildMediaTypeSchema,
  media_url: httpsUrlSchema.optional(),
  thumbnail_url: httpsUrlSchema.optional(),
});

export const instagramRawMediaSchema = z.object({
  id: safeMediaIdSchema,
  caption: z.string().optional(),
  media_type: instagramMediaTypeSchema,
  media_url: httpsUrlSchema.optional(),
  thumbnail_url: httpsUrlSchema.optional(),
  permalink: httpsUrlSchema,
  timestamp: z.string().min(1),
  children: z
    .object({
      data: z.array(instagramRawChildSchema),
    })
    .optional(),
});

export const instagramApiResponseSchema = z.object({
  data: z.array(instagramRawMediaSchema),
  paging: z
    .object({
      cursors: z
        .object({
          before: z.string().optional(),
          after: z.string().optional(),
        })
        .optional(),
      next: httpsUrlSchema.optional(),
    })
    .optional(),
});

export const instagramManifestChildSchema = z.object({
  id: safeMediaIdSchema,
  mediaType: instagramChildMediaTypeSchema,
  localMediaPath: safeLocalMediaPathSchema,
});

/**
 * Normalized manifest item persisted at `src/assets/instagram/manifest.json`.
 * Intentionally excludes expiring CDN `media_url` / `thumbnail_url` links.
 */
export const instagramManifestItemSchema = z.object({
  id: safeMediaIdSchema,
  mediaType: instagramMediaTypeSchema,
  caption: z.string().optional(),
  permalink: httpsUrlSchema,
  timestamp: z.string().min(1),
  localMediaPath: safeLocalMediaPathSchema,
  children: z.array(instagramManifestChildSchema).optional(),
});

export const instagramManifestSchema = z.array(instagramManifestItemSchema);

export type InstagramMediaType = z.infer<typeof instagramMediaTypeSchema>;
export type InstagramChildMediaType = z.infer<typeof instagramChildMediaTypeSchema>;
export type InstagramRawChild = z.infer<typeof instagramRawChildSchema>;
export type InstagramRawMedia = z.infer<typeof instagramRawMediaSchema>;
export type InstagramApiResponse = z.infer<typeof instagramApiResponseSchema>;
export type InstagramManifestChild = z.infer<typeof instagramManifestChildSchema>;
export type InstagramManifestItem = z.infer<typeof instagramManifestItemSchema>;
