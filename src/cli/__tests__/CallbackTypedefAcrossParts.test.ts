import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import Transpiler from "../Transpiler";
import NodeFileSystem from "../../cnx/PARSE/1-Discover/NodeFileSystem";
import type ITranspilerResult from "../types/ITranspilerResult";

/**
 * #2275 (ADR-016, ADR-029): a callback type named in a local has its typedef
 * in the C. The C that holds a declaration writes the typedefs it names, and
 * a C written from several parts of a scope holds each once. Through a real
 * run, so the declaration 2.2 found is the one the C holds.
 */
describe("a callback typedef named in more than one part of a scope (#2275)", () => {
  const TYPEDEF = "typedef uint32_t (*Reel__tally_fp)(const uint32_t);";
  const HOME = [
    "scope Reel {",
    "    public u32 tally(u32 n) {",
    "        return n + 1;",
    "    }",
    "}",
  ];
  const LATER_PART = [
    "scope Reel {",
    "    public u32 wind() {",
    "        tally handler <- tally;",
    "        return handler(2);",
    "    }",
    "}",
  ];
  const OWN_FUNCTION = [
    "u32 crankFromFile() {",
    "    Reel.tally handler <- Reel.tally;",
    "    return handler(3);",
    "}",
  ];

  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-callback-typedef-"));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  function transpile(
    home: readonly string[],
    later: readonly string[],
  ): Promise<ITranspilerResult> {
    writeFileSync(join(dir, "drum.cnx"), home.join("\n") + "\n");
    writeFileSync(join(dir, "crank.cnx"), later.join("\n") + "\n");
    writeFileSync(
      join(dir, "entry.cnx"),
      '#include "drum.cnx"\n#include "crank.cnx"\nu32 run() { return 0; }\n',
    );
    return new Transpiler(
      {
        input: join(dir, "entry.cnx"),
        outDir: dir,
        noCache: true,
        target: "host",
      },
      NodeFileSystem.instance,
    ).transpile({ kind: "files" });
  }

  /** The C of `name`, once the run wrote it without an error */
  function codeOf(result: ITranspilerResult, name: string): string {
    expect(result.errors).toEqual([]);
    const file = result.files.find((each) => each.sourcePath.endsWith(name));
    expect(file, `${name} has a result`).toBeDefined();
    return file?.code ?? "";
  }

  const typedefsIn = (code: string): number => code.split(TYPEDEF).length - 1;

  it("writes the typedef once in the home's C when the home and a later part both name the type", async () => {
    const result = await transpile(
      [
        ...HOME.slice(0, -1),
        "    public u32 viaHome() {",
        "        tally handler <- tally;",
        "        return handler(1);",
        "    }",
        "}",
      ],
      LATER_PART,
    );

    expect(typedefsIn(codeOf(result, "drum.cnx"))).toBe(1);
    expect(typedefsIn(codeOf(result, "crank.cnx"))).toBe(0);
  });

  it("writes the typedef in the home's C with the part that names it, above the part's function", async () => {
    const home = codeOf(await transpile(HOME, LATER_PART), "drum.cnx");

    expect(typedefsIn(home)).toBe(1);
    expect(home.indexOf(TYPEDEF)).toBeGreaterThan(
      home.indexOf("/* Scope: Reel */"),
    );
    expect(home.indexOf(TYPEDEF)).toBeLessThan(
      home.indexOf("uint32_t Reel__tally("),
    );
  });

  it.each([
    ["under", [...LATER_PART, ...OWN_FUNCTION]],
    ["above", [...OWN_FUNCTION, ...LATER_PART]],
  ])(
    "writes the typedef in both files when a function of the later file, %s the part, names the type too",
    async (_where, later) => {
      const result = await transpile(HOME, later);

      expect(typedefsIn(codeOf(result, "drum.cnx"))).toBe(1);
      const own = codeOf(result, "crank.cnx");
      expect(typedefsIn(own)).toBe(1);
      expect(own.indexOf(TYPEDEF)).toBeLessThan(
        own.indexOf("uint32_t crankFromFile(void)"),
      );
    },
  );

  it("writes the later file's typedef under the declarations above its first function, whatever the part beside them holds", async () => {
    const result = await transpile(HOME, [
      "u32 crankStart <- 3;",
      ...LATER_PART,
      ...OWN_FUNCTION,
    ]);

    const own = codeOf(result, "crank.cnx");
    expect(own.indexOf(TYPEDEF)).toBeGreaterThan(own.indexOf("crankStart"));
    expect(own.indexOf(TYPEDEF)).toBeLessThan(
      own.indexOf("uint32_t crankFromFile(void)"),
    );
  });

  it("writes no typedef in a file whose only declaration that names the type is in the home's C", async () => {
    const result = await transpile(HOME, [
      ...LATER_PART,
      "u32 crankFromFile() {",
      "    return Reel.wind();",
      "}",
    ]);

    expect(typedefsIn(codeOf(result, "crank.cnx"))).toBe(0);
    expect(typedefsIn(codeOf(result, "drum.cnx"))).toBe(1);
  });
});
