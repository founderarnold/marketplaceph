// "Message the seller" showed "This page couldn't load" (owner, 23 Dec 2026). Cause: the chat page (a server component)
// imported plain values (the column lists) from a "use client" file. On the server such a value is only a reference to
// browser code, so the database read failed and the whole page crashed. This test finds any server file that imports a
// value that is not a component from a "use client" file. Components (Capitalised names) and types are fine.
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "..");
const SKIP = new Set(["node_modules", ".next", ".git", "tests", "public", "supabase", "scripts"]);
const files: string[] = [];
(function walk(dir: string) {
  for (const f of readdirSync(dir)) {
    if (SKIP.has(f)) continue;
    const p = path.join(dir, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(tsx?|jsx?)$/.test(f)) files.push(p);
  }
})(ROOT);

const isClient = (p: string) => /^(\s*(\/\/[^\n]*\n|\/\*[\s\S]*?\*\/))*\s*["']use client["']/.test(readFileSync(p, "utf8"));
function resolve(spec: string, from: string): string | null {
  const base = spec.startsWith("@/") ? path.join(ROOT, spec.slice(2)) : spec.startsWith(".") ? path.resolve(path.dirname(from), spec) : null;
  if (!base) return null;
  for (const ext of ["", ".ts", ".tsx", ".js", "/index.ts", "/index.tsx"]) if (existsSync(base + ext) && statSync(base + ext).isFile()) return base + ext;
  return null;
}

/** "SERVER_FILE <- client module: names" for every plain value a server file takes from a client file. */
export function clientValueImports(): string[] {
  const out: string[] = [];
  for (const f of files) {
    if (isClient(f)) continue;
    const src = readFileSync(f, "utf8");
    for (const m of src.matchAll(/import\s+(?!type\b)\{([^}]+)\}\s+from\s+["']([^"']+)["']/g)) {
      const target = resolve(m[2], f);
      if (!target || !isClient(target)) continue;
      const names = m[1].split(",").map((s) => s.trim()).filter((s) => s && !s.startsWith("type ")).map((s) => s.split(/\s+as\s+/)[0]);
      // Components and hooks used inside other client components start with a capital or "use"; a plain value does not.
      const values = names.filter((n) => /^[A-Z0-9_]+$/.test(n) || (/^[a-z]/.test(n) && !/^use[A-Z]/.test(n)));
      if (values.length) out.push(`${path.relative(ROOT, f)} <- ${m[2]}: ${values.join(", ")}`);
    }
  }
  return out;
}

describe("server pages never read plain values from browser-only files", () => {
  it("has none", () => {
    expect(clientValueImports()).toEqual([]);
  });
  it("the chat page reads its columns from the plain module", () => {
    const page = readFileSync(path.join(ROOT, "app/messages/[id]/page.tsx"), "utf8");
    expect(page).toMatch(/from "@\/lib\/chat-columns"/);
    expect(page).not.toMatch(/CHAT_COLS[^;]*from "@\/components\/chat\/chat-thread"/);
  });
});
