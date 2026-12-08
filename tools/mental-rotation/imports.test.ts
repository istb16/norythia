import { readdirSync, readFileSync } from "node:fs";
import { posix } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The reuse rule of the mental rotation task (#13): a symmetry span module may
 * be imported only if neither it nor anything it imports reads
 * `tools/symmetry-span/rule.ts`, each name comes from the module that defines
 * it, and the app code stays free of `tools/` and Node modules.
 */

const ROOT = new URL("../../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, ROOT), "utf8");

/** Every specifier a file imports or re-exports, type-only imports included. */
function specifiers(source: string): string[] {
  const out: string[] = [];
  for (const m of source.matchAll(/\b(?:import|export)\b[^;"]*?\bfrom\s+"([^"]+)"|\bimport\s+"([^"]+)"/g)) {
    out.push((m[1] ?? m[2]) as string);
  }
  return out;
}

/** The repository paths and outside modules a file reaches through its imports, itself included. */
function reach(path: string): { files: Set<string>; outside: Set<string> } {
  const files = new Set<string>();
  const outside = new Set<string>();
  const visit = (p: string) => {
    if (files.has(p)) return;
    files.add(p);
    for (const s of specifiers(read(p))) {
      if (s.startsWith(".")) visit(posix.normalize(posix.join(posix.dirname(p), s)));
      else outside.add(s);
    }
  };
  visit(path);
  return { files, outside };
}

function filesUnder(dir: string): string[] {
  return readdirSync(new URL(dir, ROOT), { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith(".ts"))
    .map((d) => `${dir}${d.name}`)
    .sort();
}

const TOOLS = filesUnder("tools/mental-rotation/");
const CORE = filesUnder("src/core/mental-rotation/");
/** This file is left out: its sample text below holds import lines that are not its own (it imports only Node and vitest). */
const OURS = [...TOOLS, ...CORE].filter((f) => f !== "tools/mental-rotation/imports.test.ts");
const SPAN_RULE = "tools/symmetry-span/rule.ts";

/** The reuse table of the plan: name → the module that defines it. */
const REUSE: Readonly<Record<string, string>> = {
  categoryProbs: "src/core/symmetry-span/gpcm.ts",
  logNormalizer: "src/core/symmetry-span/gpcm.ts",
  makeGrid: "src/core/symmetry-span/gpcm.ts",
  makeTotalsEap: "src/core/symmetry-span/eap.ts",
  posteriorFromTotals: "src/core/symmetry-span/eap.ts",
  eapFromTotals: "src/core/symmetry-span/eap.ts",
  roundAcceptance: "src/core/symmetry-span/acceptance.ts",
  rngFor: "src/core/irt/rng.ts",
  correctEstimate: "src/core/irt/correction.ts",
  fitMarginal: "tools/norms/latent.ts",
  markdownSection: "tools/markdown-section.ts",
  gitReader: "tools/symmetry-span/prereg-check.ts",
};

describe("the reuse rule", () => {
  it("finds the task's files", () => {
    expect(TOOLS).toContain("tools/mental-rotation/extract.ts");
    expect(CORE).toContain("src/core/mental-rotation/acceptance.ts");
  });

  it("each reused name is defined by the module the table names", () => {
    for (const [name, module] of Object.entries(REUSE)) {
      expect(read(module), `${name} in ${module}`).toMatch(new RegExp(`export (?:async )?(?:function|const) ${name}\\b`));
    }
  });

  it("each reused module reaches neither the symmetry span's rule.ts nor a module that does", () => {
    for (const module of new Set(Object.values(REUSE))) {
      expect([...reach(module).files], module).not.toContain(SPAN_RULE);
    }
    // eap.ts reaches gpcm.ts, and gpcm.ts imports nothing.
    expect([...reach("src/core/symmetry-span/eap.ts").files]).toContain("src/core/symmetry-span/gpcm.ts");
    expect(specifiers(read("src/core/symmetry-span/gpcm.ts"))).toEqual([]);
  });

  it("no file of this task reaches tools/symmetry-span/rule.ts", () => {
    for (const file of OURS) expect([...reach(file).files], file).not.toContain(SPAN_RULE);
  });

  it("an imported name of the reuse table comes from its defining module", () => {
    for (const file of OURS) {
      const source = read(file);
      for (const m of source.matchAll(/\bimport\s*(?:type\s*)?\{([^}]*)\}\s*from\s+"(\.[^"]+)"/g)) {
        const from = posix.normalize(posix.join(posix.dirname(file), m[2] as string));
        for (const raw of (m[1] as string).split(",")) {
          const name = raw.trim().replace(/^type\s+/, "").split(/\s+as\s+/)[0] as string;
          if (name in REUSE) expect(from, `${name} in ${file}`).toBe(REUSE[name]);
        }
      }
    }
  });

  it("no file of this task imports sittingTotals, eapFromScores or modelCategory", () => {
    for (const file of OURS) {
      const imports = [...read(file).matchAll(/\bimport\s*(?:type\s*)?\{([^}]*)\}/g)].map((m) => m[1] as string).join(",");
      expect(imports, file).not.toMatch(/\b(?:sittingTotals|eapFromScores|modelCategory)\b/);
    }
  });

  it("no file under src/core/mental-rotation/ reaches tools/ or a node: module", () => {
    for (const file of CORE.filter((f) => !f.endsWith(".test.ts"))) {
      const { files, outside } = reach(file);
      expect([...files].filter((f) => f.startsWith("tools/")), file).toEqual([]);
      expect([...outside].filter((s) => s.startsWith("node:")), file).toEqual([]);
    }
  });

  it("only tools/mental-rotation/prereg-check.ts of this task imports the symmetry span's prereg-check.ts", () => {
    for (const file of OURS) {
      if (file === "tools/mental-rotation/prereg-check.ts") continue;
      const direct = specifiers(read(file))
        .filter((s) => s.startsWith("."))
        .map((s) => posix.normalize(posix.join(posix.dirname(file), s)));
      expect(direct, file).not.toContain("tools/symmetry-span/prereg-check.ts");
    }
  });

  it("the import scan sees multi-line, type-only and re-exporting imports", () => {
    expect(specifiers('import {\n  a,\n  b,\n} from "./x.ts";\nimport type { C } from "./y.ts";\nexport { d } from "../z.ts";\nimport "./w.ts";')).toEqual([
      "./x.ts",
      "./y.ts",
      "../z.ts",
      "./w.ts",
    ]);
  });
});
