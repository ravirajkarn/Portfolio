import type { Web3FormsPayload } from "./helpers.ts";

export const WEB3FORMS_SUBMIT_URL = "https://api.web3forms.com/submit";

export type ConnectTransportResult =
  | { ok: true; message?: string }
  | { ok: false; code: "not_configured" | "rejected" | "network_error"; message?: string };

export interface SubmitContactOptions {
  accessKey?: string;
  endpoint?: string;
  fetchFn?: typeof fetch;
}

/**
 * Backend-agnostic contact submission adapter.
 * Currently submits JSON to Web3Forms and returns typed status outcomes so swapping
 * backends (e.g. Cloudflare Worker + Resend) stays isolated to this module.
 */
export async function submitContactMessage(
  payload: Web3FormsPayload,
  options: SubmitContactOptions = {},
): Promise<ConnectTransportResult> {
  const accessKey = (
    options.accessKey ??
    payload.access_key ??
    import.meta.env?.PUBLIC_WEB3FORMS_KEY ??
    ""
  ).trim();

  if (!accessKey) {
    return { ok: false, code: "not_configured" };
  }

  const fetchImpl = options.fetchFn ?? globalThis.fetch;
  if (typeof fetchImpl !== "function") {
    return { ok: false, code: "network_error" };
  }

  try {
    const response = await fetchImpl(options.endpoint ?? WEB3FORMS_SUBMIT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        ...payload,
        access_key: accessKey,
      }),
    });

    let body: { success?: boolean; message?: string } | null = null;
    try {
      body = (await response.json()) as { success?: boolean; message?: string };
    } catch {
      body = null;
    }

    if (response.ok && body?.success !== false) {
      return { ok: true, message: body?.message };
    }

    return {
      ok: false,
      code: "rejected",
      message: body?.message,
    };
  } catch {
    return { ok: false, code: "network_error" };
  }
}
