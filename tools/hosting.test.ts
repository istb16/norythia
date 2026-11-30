import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

interface Header {
  key: string;
  value: string;
}

interface HostingConfig {
  hosting: {
    public: string;
    rewrites: { source: string; destination: string }[];
    headers: { source: string; headers: Header[] }[];
  };
}

function readRootFile(name: string): string {
  return readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
}

const CSP_DIRECTIVES = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'none'",
];

const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Strict-Transport-Security": "max-age=31536000",
};

describe("hosting", () => {
  it("firebase.json", () => {
    const config = JSON.parse(readRootFile("firebase.json")) as HostingConfig;
    const { hosting } = config;

    expect(hosting.public).toBe("dist");
    expect(hosting.rewrites).toContainEqual({ source: "**", destination: "/index.html" });

    expect(hosting.headers).toHaveLength(2);
    const [all, assets] = hosting.headers;

    expect(all?.source).toBe("**");
    const allHeaders = new Map(all?.headers.map((h) => [h.key, h.value]));
    const csp = allHeaders.get("Content-Security-Policy") ?? "";
    const directives = csp.split(";").map((d) => d.trim());
    for (const directive of CSP_DIRECTIVES) {
      expect(directives).toContain(directive);
    }
    expect(csp).not.toContain("unsafe-inline");
    for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
      expect(allHeaders.get(key)).toBe(value);
    }
    expect(allHeaders.get("Cache-Control")).toBe("no-cache");

    expect(assets?.source).toBe("/assets/**");
    expect(assets?.headers).toEqual([
      { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
    ]);
  });

  it("index.html", () => {
    const html = readRootFile("index.html");

    const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
    expect(scripts.length).toBeGreaterThan(0);
    for (const [, attrs, body] of scripts) {
      expect(attrs).toMatch(/\ssrc=/);
      expect(body?.trim()).toBe("");
    }

    expect(html).not.toMatch(/<[^>]*\sstyle\s*=/i);
  });
});
