import { describe, expect, it } from "vitest";

import {
  extractErrorDetail,
  normalizeKenyanPhone,
  sanitizeDiagnosticText,
} from "@/lib/manual-mpesa.functions";

describe("manual M-Pesa diagnostic helpers", () => {
  it("extracts Supabase gateway message and code fields", () => {
    expect(extractErrorDetail({ code: 401, message: "Invalid JWT" })).toBe(
      "Invalid JWT · code: 401",
    );
    expect(
      extractErrorDetail({ code: "NOT_FOUND", message: "Requested function was not found" }),
    ).toBe("Requested function was not found · code: NOT_FOUND");
  });

  it("extracts Edge Function error, code, step, details, and hint", () => {
    expect(
      extractErrorDetail({
        error: "Manual payment database object is missing.",
        code: "PGRST205",
        step: "load-settings",
        hint: "Reload schema cache",
      }),
    ).toBe(
      "Manual payment database object is missing. · code: PGRST205 · step: load-settings · hint: Reload schema cache",
    );
  });

  it("redacts Bearer tokens, JWTs, secret keys, and apikey query values", () => {
    const raw =
      "Failed with Bearer supersecrettoken123 and sb_secret_abc123XYZ and apikey=mykeyvalue and eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.signature123";
    const cleaned = sanitizeDiagnosticText(raw);
    expect(cleaned).not.toContain("supersecrettoken123");
    expect(cleaned).not.toContain("sb_secret_abc123XYZ");
    expect(cleaned).not.toContain("mykeyvalue");
    expect(cleaned).not.toContain("signature123");
    expect(cleaned).toContain("Bearer [redacted]");
    expect(cleaned).toContain("[redacted-key]");
    expect(cleaned).toContain("apikey=[redacted]");
    expect(cleaned).toContain("[redacted-jwt]");
  });

  it("returns null for non-object or empty payloads", () => {
    expect(extractErrorDetail(null)).toBeNull();
    expect(extractErrorDetail("plain text")).toBeNull();
    expect(extractErrorDetail({})).toBeNull();
  });

  it("normalizes Kenyan M-Pesa phone numbers cleanly", () => {
    expect(normalizeKenyanPhone("0712 345 678")).toBe("0712345678");
    expect(normalizeKenyanPhone("+254 712-345-678")).toBe("254712345678");
    expect(normalizeKenyanPhone("0118083813")).toBe("0118083813");
    expect(normalizeKenyanPhone("12345")).toBeUndefined();
    expect(normalizeKenyanPhone("254812345678")).toBeUndefined();
  });
});
