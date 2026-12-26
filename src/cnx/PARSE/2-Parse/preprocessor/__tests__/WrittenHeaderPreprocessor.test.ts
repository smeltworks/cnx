import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import testPreprocessor from "./testPreprocessor";
import LineMarkers from "../LineMarkers";
import TestToolchain from "./testToolchain";
import WrittenHeaderPreprocessor from "../WrittenHeaderPreprocessor";
import type IHeaderPreprocessor from "../types/IHeaderPreprocessor";
import type IPreprocessOptions from "../types/IPreprocessOptions";
import type IPreprocessResult from "../types/IPreprocessResult";
import type IUnitRun from "../types/IUnitRun";
import type ICompilerCandidate from "../../../../types/ICompilerCandidate";
import type IFrameworkCalls from "../../types/IFrameworkCalls";
import type TUnitReading from "../../types/TUnitReading";
import DirectiveLines from "../../../../utils/DirectiveLines";
import IncludeDirectiveText from "../../../../utils/IncludeDirectiveText";
import type IHeaderDirectives from "../../../1-Discover/types/IHeaderDirectives";
import NodeFileSystem from "../../../1-Discover/NodeFileSystem";

/** Each header's text, and the file each of its includes resolved to */
type THeaders = Record<
  string,
  { readonly text: string; readonly targets: Record<string, string> }
>;

/** The run's facts as 1.1 gives them */
/**
 * @param unit - What the unit's own directives resolve to
 * @param own - What one `.cnx` file's own includes resolve to
 */
function graphOf(
  headers: THeaders,
  written: readonly string[],
  unit: Record<string, string | null> = {},
  own: Record<string, string | null> = {},
) {
  const includers = new Map<string, IHeaderDirectives>();
  for (const [path, header] of Object.entries(headers)) {
    const directives = DirectiveLines.of(header.text);
    includers.set(path, {
      directives,
      includes: DirectiveLines.includes(directives).map((include) => ({
        ...include,
        target: header.targets[IncludeDirectiveText.specOf(include)] ?? null,
      })),
    });
  }
  const ownIncludes = new Map([
    ["/p/app.cnx", { resolutions: new Map(Object.entries(own)) }],
  ]);
  return {
    writtenHeaders: { paths: written, includers },
    headerTexts: new Map(
      Object.entries(headers).map(([path, header]) => [path, header.text]),
    ),
    headerUnit: {
      directives: Object.keys(unit),
      resolutions: new Map(Object.entries(unit)),
      sites: new Map(),
      unresolvedSystem: [],
      generatedHeaders: [],
      searchesSystemPath: false,
    },
    includes: { c: ownIncludes, cpp: ownIncludes },
  };
}

/** A compiler that records what it is handed and answers `output` */
class Recorder implements IHeaderPreprocessor {
  readonly strings: {
    content: string;
    filename: string;
    options: IPreprocessOptions;
  }[] = [];
  readonly files: { path: string; options: IPreprocessOptions }[] = [];

  constructor(private readonly output: string = "") {}

  isAvailable(): boolean {
    return true;
  }

  compilerPath(): string | null {
    return "/usr/bin/recorder";
  }

  readonly found: readonly ICompilerCandidate[] = [];

  compilersFound(): readonly ICompilerCandidate[] {
    return this.found;
  }

  readonly units: IUnitRun[] = [];

  async readUnit(
    unit: IUnitRun,
    read: (content: string) => IFrameworkCalls | string,
  ): Promise<TUnitReading> {
    this.units.push(unit);
    const calls = read(this.output);
    return typeof calls === "string"
      ? { kind: "unread", why: calls }
      : { kind: "read", calls };
  }

  readonly asked: string[][] = [];

  async missingIncludes(specs: readonly string[]): Promise<readonly string[]> {
    this.asked.push([...specs]);
    return specs.filter((spec) => spec.includes("gone"));
  }

  async preprocess(
    path: string,
    options: IPreprocessOptions = {},
  ): Promise<IPreprocessResult> {
    this.files.push({ path, options });
    return { content: this.output, success: true, originalFile: path };
  }

  async preprocessString(
    content: string,
    filename: string,
    options: IPreprocessOptions = {},
  ): Promise<IPreprocessResult> {
    this.strings.push({ content, filename, options });
    return { content: this.output, success: true, originalFile: filename };
  }
}

const HAND = {
  text: '#ifndef HAND_H\n#define HAND_H\n#include "lib.h"\n#define HAND_N 3\nint hand(void);\n#endif\n',
  targets: { '"lib.h"': "/p/lib.h" },
};

describe("WrittenHeaderPreprocessor", () => {
  describe("around", () => {
    it("is the compiler itself when no header includes one the run writes", () => {
      const inner = new Recorder();

      expect(
        WrittenHeaderPreprocessor.around(
          inner,
          graphOf(
            {},
            ["/p/lib.h"],
            { "#include <other.h>": "/q/other.h", "#include <stdint.h>": null },
            { "#include <other.h>": "/q/other.h" },
          ),
        ),
      ).toBe(inner);
    });

    it("leaves out a .cnx file's own include of one the run writes (#2745)", async () => {
      const inner = new Recorder();
      const reader = WrittenHeaderPreprocessor.around(
        inner,
        graphOf({}, ["/p/lib.h"], { "#include <lib.h>": "/p/lib.h" }),
      );

      await reader.preprocessString(
        "#include <lib.h>\n#include <other.h>\n",
        "tu.c",
        {
          includeResolutions: new Map([
            ["#include <lib.h>", "/p/lib.h"],
            ["#include <other.h>", "/q/other.h"],
          ]),
        },
      );

      expect(inner.strings.map((handed) => handed.content)).toEqual([
        "\n#include <other.h>\n",
      ]);
    });

    it("is not the compiler itself when one file's own include names one", () => {
      const inner = new Recorder();

      expect(
        WrittenHeaderPreprocessor.around(
          inner,
          graphOf({}, ["/p/lib.h"], {}, { '#include "lib.h"': "/p/lib.h" }),
        ),
      ).not.toBe(inner);
    });
  });

  describe("what the compiler is handed", () => {
    it("hands a unit that reaches no such header over unchanged", async () => {
      const inner = new Recorder();
      const reader = WrittenHeaderPreprocessor.around(
        inner,
        graphOf({ "/p/hand.h": HAND }, ["/p/lib.h"]),
      );

      await reader.preprocessString('#include "plain.h"\n', "tu.c", {
        includePaths: ["/inc"],
        includeResolutions: new Map([['#include "plain.h"', "/p/plain.h"]]),
      });

      expect(inner.strings).toEqual([
        {
          content: '#include "plain.h"\n',
          filename: "tu.c",
          options: { includePaths: ["/inc"] },
        },
      ]);
    });

    it("hands a header that includes one the run writes over as text", async () => {
      const inner = new Recorder();
      const reader = WrittenHeaderPreprocessor.around(
        inner,
        graphOf({ "/p/hand.h": HAND }, ["/p/lib.h"]),
      );

      const result = await reader.preprocess("/p/hand.h", {
        asIncluded: true,
        includePaths: ["/inc"],
      });

      expect(inner.files).toEqual([]);
      expect(inner.strings).toEqual([
        {
          content: expect.stringContaining('# 1 "/p/hand.h" 1\n'),
          filename: "cnx-include.h",
          options: { includePaths: ["/inc", "/p"] },
        },
      ]);
      expect(result.originalFile).toBe("/p/hand.h");
    });

    it("reads a unit's include where 1.1 resolved it", async () => {
      const inner = new Recorder();
      const reader = WrittenHeaderPreprocessor.around(
        inner,
        graphOf({ "/p/hand.h": HAND }, ["/p/lib.h"]),
      );

      await reader.preprocessString('#include "hand.h"\n', "tu.c", {
        includeResolutions: new Map([['#include "hand.h"', "/p/hand.h"]]),
      });

      expect(inner.strings[0].content).toContain('# 1 "/p/hand.h" 1\n');
    });

    it("reads -imacros of such a header from a region it cuts from the output", async () => {
      const inner = new Recorder(
        '# 1 "<stdin>"\n' +
          '# 1 "<cnx-imacros>" 1\n' +
          '# 1 "/p/hand.h" 1\nint hand(void);\n' +
          '# 2 "<cnx-imacros>" 2\n' +
          '# 1 "<stdin>" 2\n' +
          '# 1 "/p/target.h" 1\nint target[3];\n# 2 "<stdin>" 2\n',
      );
      const reader = WrittenHeaderPreprocessor.around(
        inner,
        graphOf({ "/p/hand.h": HAND }, ["/p/lib.h"]),
      );

      const result = await reader.preprocess("/p/target.h", {
        asIncluded: true,
        imacros: ["/p/early.h", "/p/hand.h"],
        keepLineDirectives: true,
      });

      expect(inner.strings[0].options.imacros).toBeUndefined();
      expect(inner.strings[0].content).toMatch(
        /^# 1 "<cnx-imacros>" 1\n#include "\/p\/early.h"\n# 1 "\/p\/hand.h" 1\n/,
      );
      expect(result.content).toBe(
        '# 1 "<stdin>"\n' +
          '# 1 "/p/target.h" 1\nint target[3];\n# 2 "<stdin>" 2\n',
      );
    });

    it("keeps -imacros when none of its files is handed over as text", async () => {
      const inner = new Recorder();
      const reader = WrittenHeaderPreprocessor.around(
        inner,
        graphOf({ "/p/hand.h": HAND }, ["/p/lib.h"]),
      );

      await reader.preprocess("/p/target.h", {
        asIncluded: true,
        imacros: ["/p/early.h"],
      });

      expect(inner.strings[0].options.imacros).toEqual(["/p/early.h"]);
    });

    it("strips the markers it kept for a region when the caller wants none", async () => {
      const inner = new Recorder(
        '# 1 "<cnx-imacros>" 1\nint hand(void);\n# 1 "<stdin>" 2\n' +
          '# 1 "/p/target.h" 1\nint target;\n',
      );
      const reader = WrittenHeaderPreprocessor.around(
        inner,
        graphOf({ "/p/hand.h": HAND }, ["/p/lib.h"]),
      );

      const result = await reader.preprocess("/p/target.h", {
        asIncluded: true,
        imacros: ["/p/hand.h"],
        keepLineDirectives: false,
      });

      expect(inner.strings[0].options.keepLineDirectives).toBe(true);
      expect(result.content).toBe("int target;\n");
    });
  });

  describe("what it leaves to the compiler", () => {
    // A file the build compiles and a `.cnx` file's header includes never
    // name a header the run writes, so the compiler answers them itself
    it("hands on the compilers found, a unit read and a missing-include check", async () => {
      const inner = new Recorder("int f(void);\n");
      const reader = WrittenHeaderPreprocessor.around(
        inner,
        graphOf({ "/p/hand.h": HAND }, ["/p/lib.h"]),
      );
      expect(reader).not.toBe(inner);
      const unit = {
        args: ["-c"],
        directory: "/p",
        file: "/p/a.c",
        key: [],
        stop: new AbortController().signal,
      };

      const reading = await reader.readUnit(unit, (content) => content);
      const missing = await reader.missingIncludes(["<gone.h>", "<stdio.h>"]);

      expect(reader.compilersFound()).toBe(inner.found);
      expect(inner.units).toEqual([unit]);
      expect(reading).toEqual({ kind: "unread", why: "int f(void);\n" });
      expect(inner.asked).toEqual([["<gone.h>", "<stdio.h>"]]);
      expect(missing).toEqual(["<gone.h>"]);
    });
  });

  describe("what the caller is given", () => {
    it("blanks the guard a #pragma once header's text defines", async () => {
      const inner = new Recorder(
        '# 1 "/p/once.h" 1\n#define __CNX_ONCE_0\n#define ONCE_N 2\n',
      );
      const reader = WrittenHeaderPreprocessor.around(
        inner,
        graphOf(
          {
            "/p/once.h": {
              text: '#pragma once\n#include "lib.h"\n#define ONCE_N 2\n',
              targets: { '"lib.h"': "/p/lib.h" },
            },
          },
          ["/p/lib.h"],
        ),
      );

      const result = await reader.preprocess("/p/once.h", {
        asIncluded: true,
        dumpDefines: true,
      });

      expect(result.content).toBe('# 1 "/p/once.h" 1\n\n#define ONCE_N 2\n');
    });

    it("fails a compile that read a header the run writes", async () => {
      const inner = new Recorder(
        '# 1 "/p/other.h" 1\n# 1 "/p/lib.h" 1\nint stale;\n',
      );
      const reader = WrittenHeaderPreprocessor.around(
        inner,
        graphOf({ "/p/hand.h": HAND }, ["/p/lib.h"]),
      );

      const result = await reader.preprocess("/p/other.h", {
        asIncluded: true,
      });

      expect(result.success).toBe(false);
      expect(result.content).toBe("");
      expect(result.error).toContain("/p/lib.h");
    });
  });

  // Measured on each target's compiler: what it makes of the text. The
  // markers it reads and writes are not the same in every version: with no
  // line after its last include, avr-gcc 7.3's marker back into the unit
  // names that include's own line, where gcc 13 names the next
  describe.each(["gcc", "arm-none-eabi-gcc", "avr-gcc"])(
    "as %s reads it",
    (compiler) => {
      let dir: string;

      beforeEach(() => {
        dir = mkdtempSync(join(tmpdir(), "cnx-written-"));
      });

      afterEach(() => {
        rmSync(dir, { recursive: true, force: true });
      });

      /** Each file `name` includes, by name */
      function includedBy(
        files: Record<string, string>,
        name: string,
      ): string[] {
        return DirectiveLines.includes(
          DirectiveLines.of(files[name] ?? ""),
        ).map((include) => include.path);
      }

      /** Whether `name`'s includes reach `lib.h`, at any depth */
      function reachesLib(
        files: Record<string, string>,
        name: string,
      ): boolean {
        const seen = new Set<string>();
        const pending = [name];
        for (
          let next = pending.pop();
          next !== undefined;
          next = pending.pop()
        ) {
          for (const included of includedBy(files, next)) {
            if (included === "lib.h") return true;
            if (seen.has(included)) continue;
            seen.add(included);
            pending.push(included);
          }
        }
        return false;
      }

      /** `files` on disk, and a reader that knows `lib.h` is the run's */
      function onDisk(files: Record<string, string>): {
        reader: IHeaderPreprocessor;
        path: (name: string) => string;
      } {
        const path = (name: string): string => join(dir, name);
        for (const [name, text] of Object.entries(files)) {
          writeFileSync(path(name), text);
        }
        const headers: THeaders = {};
        for (const [name, text] of Object.entries(files)) {
          if (!reachesLib(files, name)) continue;
          headers[path(name)] = {
            text,
            targets: Object.fromEntries(
              DirectiveLines.includes(DirectiveLines.of(text)).map(
                (include) => [
                  IncludeDirectiveText.specOf(include),
                  path(include.path),
                ],
              ),
            ),
          };
        }
        return {
          reader: WrittenHeaderPreprocessor.around(
            testPreprocessor(
              NodeFileSystem.instance,
              TestToolchain.find(compiler, NodeFileSystem.instance).toolchain,
            ),
            graphOf(headers, [path("lib.h")]),
          ),
          path,
        };
      }

      it("reads a header whose include of one the run writes has no file", async () => {
        const { reader, path } = onDisk({ "hand.h": HAND.text });

        const result = await reader.preprocess(path("hand.h"), {
          asIncluded: true,
        });

        expect(result.success).toBe(true);
        expect(LineMarkers.ownText(result.content, path("hand.h"))).toContain(
          "int hand(void);",
        );
      });

      it("never opens the header the run writes, though a stale one is there", async () => {
        const { reader, path } = onDisk({
          "hand.h": HAND.text,
          "lib.h": "#error stale\n",
        });

        const result = await reader.preprocess(path("hand.h"), {
          asIncluded: true,
        });

        expect(result.success).toBe(true);
        expect(LineMarkers.entered(result.content, path("hand.h")).size).toBe(
          0,
        );
      });

      it("keeps each line's number after a group it skips an inlined header in", async () => {
        const { reader, path } = onDisk({
          "a.h":
            '#ifdef NEVER\n#include "b.h"\n#else\nint on_four;\n#endif\nint on_six;\n',
          "b.h": '#include "lib.h"\nint b;\n',
        });

        const result = await reader.preprocess(path("a.h"), {
          asIncluded: true,
        });

        const own = LineMarkers.ownLinesInPlace(result.content, path("a.h"));
        expect(own?.split("\n")[3]).toBe("int on_four;");
        expect(own?.split("\n")[5]).toBe("int on_six;");
      });

      it("reads a #pragma once header once, wherever it is included again", async () => {
        const { reader, path } = onDisk({
          "once.h":
            '#pragma once\n#include "lib.h"\ntypedef struct { int x; } once_t;\n',
          "a.h": '#include "once.h"\n#include "once.h"\nonce_t a;\n',
        });

        const result = await reader.preprocess(path("a.h"), {
          asIncluded: true,
          dumpDefines: true,
        });

        expect(result.success).toBe(true);
        expect(result.content.match(/typedef struct/g)).toHaveLength(1);
        expect(result.content).not.toContain("__CNX_ONCE");
      });

      it("gives the macros -imacros of such a header would, and none of its text", async () => {
        const { reader, path } = onDisk({
          "hand.h": HAND.text,
          "target.h": "int target[HAND_N];\n",
        });

        const result = await reader.preprocess(path("target.h"), {
          asIncluded: true,
          imacros: [path("hand.h")],
        });

        expect(result.success).toBe(true);
        expect(LineMarkers.strip(result.content)).toContain("int target[3];");
        expect(result.content).not.toContain("int hand(void);");
      });
    },
  );
});
