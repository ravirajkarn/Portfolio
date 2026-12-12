import { describe, expect, it } from "vite-plus/test";
import { buildDirectChannels, CONNECT_PROFILE } from "../../src/features/connect/channels.ts";
import {
  buildConnectJsonLd,
  buildWeb3FormsPayload,
  isDwellTimeSatisfied,
  validateConnectPayload,
} from "../../src/features/connect/helpers.ts";
import { submitContactMessage } from "../../src/features/connect/transport.ts";

describe("Connect feature helpers & transport", () => {
  it("validates payload bounds, strips CR/LF from headers, and blocks disposable domains", () => {
    const valid = validateConnectPayload({
      name: "  Alice\r\nSmith ",
      email: " alice@example.com\n",
      subject: " Collaboration\r\nOpportunity ",
      message: "  Hello Sumit, I would love to discuss an engineering role with our team.  ",
    });

    expect(valid).toEqual({
      ok: true,
      data: {
        name: "Alice Smith",
        email: "alice@example.com",
        subject: "Collaboration Opportunity",
        message: "Hello Sumit, I would love to discuss an engineering role with our team.",
      },
    });

    expect(
      validateConnectPayload({
        name: "",
        email: "alice@example.com",
        subject: "Hi",
        message: "Valid message body text.",
      }),
    ).toEqual({ ok: false, code: "invalid_name" });

    expect(
      validateConnectPayload({
        name: "A".repeat(81),
        email: "alice@example.com",
        subject: "Hi",
        message: "Valid message body text.",
      }),
    ).toEqual({ ok: false, code: "invalid_name" });

    expect(
      validateConnectPayload({
        name: "Alice",
        email: "not-an-email",
        subject: "Hi",
        message: "Valid message body text.",
      }),
    ).toEqual({ ok: false, code: "invalid_email" });

    expect(
      validateConnectPayload({
        name: "Alice",
        email: "bot@mailinator.com",
        subject: "Hi",
        message: "Valid message body text.",
      }),
    ).toEqual({ ok: false, code: "disposable_email" });

    expect(
      validateConnectPayload({
        name: "Alice",
        email: "alice@example.com",
        subject: "S".repeat(101),
        message: "Valid message body text.",
      }),
    ).toEqual({ ok: false, code: "invalid_subject" });

    expect(
      validateConnectPayload({
        name: "Alice",
        email: "alice@example.com",
        subject: "Project",
        message: "Too short",
      }),
    ).toEqual({ ok: false, code: "message_too_short" });

    expect(
      validateConnectPayload({
        name: "Alice",
        email: "alice@example.com",
        subject: "Project",
        message: "M".repeat(2001),
      }),
    ).toEqual({ ok: false, code: "message_too_long" });
  });

  it("enforces human dwell time thresholds cleanly", () => {
    expect(isDwellTimeSatisfied(1000, 3000, 2500)).toBe(false);
    expect(isDwellTimeSatisfied(1000, 3500, 2500)).toBe(true);
    expect(isDwellTimeSatisfied(Number.NaN, 5000, 2500)).toBe(false);
  });

  it("constructs Web3Forms payloads with [Portfolio] subject prefix and honeypot", () => {
    const payload = buildWeb3FormsPayload(
      {
        name: "Alice",
        email: "alice@example.com",
        subject: "Backend Role",
        message: "Interested in chatting about systems engineering.",
      },
      {
        accessKey: "key-123",
        redirectUrl: "https://ravirajkarn.github.io/Portfolio/connect?status=sent",
      },
    );

    expect(payload).toEqual({
      access_key: "key-123",
      subject: "[Portfolio] Backend Role",
      from_name: "Alice",
      email: "alice@example.com",
      message: "Interested in chatting about systems engineering.",
      botcheck: false,
      redirect: "https://ravirajkarn.github.io/Portfolio/connect?status=sent",
    });

    const prePrefixed = buildWeb3FormsPayload(
      {
        name: "Alice",
        email: "alice@example.com",
        subject: "[Portfolio] Already prefixed",
        message: "Long enough message.",
      },
      { accessKey: "key-123" },
    );
    expect(prePrefixed.subject).toBe("[Portfolio] Already prefixed");
  });

  it("builds valid ContactPage + BreadcrumbList JSON-LD and channel config", () => {
    const ld = buildConnectJsonLd({
      pageUrl: "https://ravirajkarn.github.io/Portfolio/connect",
      homeUrl: "https://ravirajkarn.github.io/Portfolio/",
      homeLabel: "Home",
      connectLabel: "Connect",
      locale: "en",
      title: "Connect — Sumit Kumar",
      description: "Get in touch.",
    });

    const contactNode = ld["@graph"][0] as {
      "@type": string;
      mainEntity: { email: string };
    };
    const breadcrumbNode = ld["@graph"][1] as {
      "@type": string;
      itemListElement: unknown[];
    };
    expect(contactNode["@type"]).toBe("ContactPage");
    expect(contactNode.mainEntity.email).toBe(`mailto:${CONNECT_PROFILE.email}`);
    expect(breadcrumbNode["@type"]).toBe("BreadcrumbList");
    expect(breadcrumbNode.itemListElement).toHaveLength(2);

    const withResume = buildDirectChannels(true);
    const withoutResume = buildDirectChannels(false);
    expect(withResume.find((c) => c.id === "resume")?.available).toBe(true);
    expect(withoutResume.find((c) => c.id === "resume")?.available).toBe(false);
  });

  it("handles transport unconfigured fallback, success, rejection, and network errors", async () => {
    const basePayload = buildWeb3FormsPayload(
      {
        name: "Alice",
        email: "alice@example.com",
        subject: "Test",
        message: "Testing transport outcomes cleanly.",
      },
      { accessKey: "" },
    );

    let fetchCalls = 0;
    const missingKeyRes = await submitContactMessage(basePayload, {
      accessKey: "",
      fetchFn: async () => {
        fetchCalls++;
        return new Response("{}", { status: 200 });
      },
    });
    expect(missingKeyRes).toEqual({ ok: false, code: "not_configured" });
    expect(fetchCalls).toBe(0);

    const okRes = await submitContactMessage(basePayload, {
      accessKey: "public-test-key",
      fetchFn: async () =>
        new Response(JSON.stringify({ success: true, message: "Email sent" }), { status: 200 }),
    });
    expect(okRes).toEqual({ ok: true, message: "Email sent" });

    const rejectedRes = await submitContactMessage(basePayload, {
      accessKey: "public-test-key",
      fetchFn: async () =>
        new Response(JSON.stringify({ success: false, message: "Invalid key" }), { status: 400 }),
    });
    expect(rejectedRes).toEqual({ ok: false, code: "rejected", message: "Invalid key" });

    const networkErrRes = await submitContactMessage(basePayload, {
      accessKey: "public-test-key",
      fetchFn: async () => {
        throw new Error("network offline");
      },
    });
    expect(networkErrRes).toEqual({ ok: false, code: "network_error" });
  });
});
