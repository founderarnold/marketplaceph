import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

describe("ecosystem SSO v2 contract", () => {
  it("uses browser binding and immutable subject links without email auto-merge", () => {
    const helper = readFileSync("lib/flame-identity.ts", "utf8");
    const sso = readFileSync("lib/flame-sso.ts", "utf8");
    const migration = readFileSync("supabase/migrations/20261207000001_ecosystem_sso_v2.sql", "utf8");
    const callback = readFileSync("app/auth/flame/route.ts", "utf8");
    expect(migration).toMatch(/primary key \(issuer, subject\)/);
    expect(migration).toMatch(/ecosystem_identity_conflicts/);
    expect(helper).toMatch(/email_collision_without_authenticated_link/);
    expect(sso).not.toMatch(/signInByEmail/);
    expect(callback).toMatch(/linkOrSignInBySubject/);
    expect(callback).toMatch(/checkState/);
    expect(callback).toMatch(/nonceMatches/);
  });
});
