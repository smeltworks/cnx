import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, sep } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import NodeFileSystem from "../../../1-Discover/NodeFileSystem";
import PreprocessCache from "../PreprocessCache";
import type IPreprocessCacheEntry from "../types/IPreprocessCacheEntry";
import Write from "../../../../WRITE/1-Write/Write";
import type ICacheWriter from "../types/ICacheWriter";
import type IToolchain from "../types/IToolchain";
import testPreprocessor from "./testPreprocessor";
import TestToolchain from "./testToolchain";

const available = testPreprocessor().isAvailable();
const avr = TestToolchain.find("avr-gcc", NodeFileSystem.instance).toolchain;
/** A compiler that lists each header as it opened it, and has no flag to ask */
const clang = TestToolchain.clang();

/**
 * Owner decision 1 (2026-12-14): a missing include inside a C/C++ header is
 * ignored -- read as an empty file -- while one in the cnx program itself is
 * an error (E0972). A name the program needs that nothing then declares is an
 * undefined error like any other, which the fixtures under tests/include/
 * show; these pin the preprocessor's half.
 */
describe.skipIf(!available)(
  "an include a header makes that is found nowhere",
  () => {
    let dir: string;
    let cache: PreprocessCache<IPreprocessCacheEntry>;
    const fs = NodeFileSystem.instance;

    beforeEach(() => {
      dir = mkdtempSync(join(tmpdir(), "cnx-ignoring-missing-"));
      cache = new PreprocessCache(dir, fs, PreprocessCache.RUNS);
    });

    afterEach(() => {
      vi.restoreAllMocks();
      vi.unstubAllEnvs();
      rmSync(dir, { recursive: true, force: true });
    });

    const header = (name: string, text: string): string => {
      const path = join(dir, name);
      writeFileSync(path, text);
      return path;
    };
    const writer: ICacheWriter = {
      file: (file, content) => Write.file(fs, file, content),
      remove: (file) => Write.remove(fs, file),
    };
    const preprocessor = (cached: boolean) =>
      testPreprocessor(fs, undefined, cached ? cache : null);

    it.each([
      ["without a cache", false],
      ["with a cache", true],
    ])("is read as an empty file, %s", async (_, cached) => {
      const path = header(
        "h.h",
        '#include "gone_inner.h"\n#include <Gone.h>\n#include <gone/Deep.h>\n' +
          "int helper(void);\n",
      );

      const result = await preprocessor(cached).preprocess(path);

      expect(result.success).toBe(true);
      expect(result.content).toContain("int helper(void);");
    });

    it.each([
      ["without a cache", false],
      ["with a cache", true],
    ])(
      "is read as an empty file when the directory cpp runs in holds the name, %s",
      async (_, cached) => {
        // A header given by a relative path, from a directory holding a file
        // of the missing name that no search reaches: it is not the include
        const lib = join(dir, "lib");
        const elsewhere = join(dir, "elsewhere");
        mkdirSync(lib);
        mkdirSync(elsewhere);
        writeFileSync(
          join(lib, "h.h"),
          '#include "gone_inner.h"\nint helper(void);\n',
        );
        writeFileSync(
          join(elsewhere, "gone_inner.h"),
          '#error "no search reaches this file"\n',
        );
        const cwd = process.cwd();
        process.chdir(elsewhere);
        try {
          const result = await preprocessor(cached).preprocess(
            join("..", "lib", "h.h"),
          );

          expect(result.success).toBe(true);
          expect(result.content).toContain("int helper(void);");
        } finally {
          process.chdir(cwd);
        }
      },
    );

    it("is read as an empty file two headers deep", async () => {
      header("g.h", "#include <Gone.h>\nint from_g(void);\n");
      const path = header("h.h", '#include "g.h"\nint helper(void);\n');

      const result = await preprocessor(false).preprocess(path);

      expect(result.success).toBe(true);
      expect(result.content).toContain("int from_g(void);");
    });

    it("stays an error when the run's own text includes it", async () => {
      // The program's own include: E0972 reports it, and nothing reads it empty
      header("h.h", "#include <Gone.h>\nint helper(void);\n");

      const own = await preprocessor(false).preprocessString(
        "#include <GoneOwn.h>\n",
        "unit.c",
        { includePaths: [dir] },
      );
      const throughHeader = await preprocessor(false).preprocessString(
        '#include "h.h"\n',
        "unit.c",
        { includePaths: [dir] },
      );

      expect(own.success).toBe(false);
      expect(throughHeader.success).toBe(true);
    });

    it.each([
      ["without a cache", false],
      ["with a cache", true],
    ])(
      "is read as an empty file when its name climbs with .., %s",
      async (_, cached) => {
        mkdirSync(join(dir, "sub/deeper"), { recursive: true });
        const path = header(
          "sub/deeper/h.h",
          '#include "../gone_parent.h"\n#include "../../a/../gone_grandparent.h"\nint x;\n',
        );

        const result = await preprocessor(cached).preprocess(path);

        expect(result.success).toBe(true);
        expect(result.content).toContain("int x;");
      },
    );

    it("stays an error for an absolute name (#2754)", async () => {
      const path = header(
        "h.h",
        '#include "/cnx-no-such-directory/gone.h"\nint x;\n',
      );

      expect((await preprocessor(false).preprocess(path)).success).toBe(false);
    });

    it("searches every name's root as deep as the furthest climb", async () => {
      // The empty files' directory and `dir` are both in the temporary one.
      // A root searched for `near_gone.h` alone would sit three levels below
      // it, so the far name, three levels up from there, would name this
      // real file; from the header's own directory it names nothing.
      const escaped = header("escaped.h", "int escaped;\n");
      mkdirSync(join(dir, "a/b/c"), { recursive: true });
      const far = `../../../${basename(dir)}/${basename(escaped)}`;
      const path = header(
        "a/b/c/h.h",
        `#include <near_gone.h>\n#include "${far}"\nint x;\n`,
      );

      const result = await preprocessor(false).preprocess(path);

      expect(result.success).toBe(true);
      expect(result.content).toContain("int x;");
      expect(result.content).not.toContain("int escaped;");
    });

    it.for<[string, IToolchain | null | undefined]>([
      ["gcc", undefined],
      ["clang", clang],
    ])(
      "reads no real file through a root placed before a name climbing further (%s)",
      async ([, toolchain], ctx) => {
        if (toolchain === null) ctx.skip();
        // The far name is reached only once near_gone.h is read empty, so it is
        // first searched in a root placed for near_gone.h alone
        const escaped = header("escaped.h", "int escaped;\n");
        mkdirSync(join(dir, "a/b/c"), { recursive: true });
        const far = `../../../${basename(dir)}/${basename(escaped)}`;
        const path = header(
          "a/b/c/h.h",
          `#include <near_gone.h>\n#if __has_include(<near_gone.h>)\n#include "${far}"\n#endif\nint x;\n`,
        );

        const result = await testPreprocessor(fs, toolchain).preprocess(path);

        expect(result.success).toBe(true);
        expect(result.content).toContain("int x;");
        expect(result.content).not.toContain("int escaped;");
      },
    );

    it("stays an error for a name too long to write below the directory made", async () => {
      // The directory made sits deep enough that only its paths pass the
      // system's 4096-byte limit; every directory the compiler searches,
      // the header's own and its own system ones, is shorter
      const deep = join(dir, "t".repeat(200), "t".repeat(200));
      mkdirSync(deep, { recursive: true });
      vi.stubEnv("TMPDIR", deep);
      const made = vi.spyOn(fs, "makeTemporaryDirectory");
      const length = 4094 - Math.max(dir.length, 200) - 10;
      const name = `${"d/".repeat(Math.floor((length - 3) / 2))}z.h`;
      const path = header("h.h", `#include "${name}"\nint x;\n`);

      const result = await preprocessor(false).preprocess(path);

      expect(result.success).toBe(false);
      expect(made).toHaveBeenCalledTimes(1);
      expect(existsSync(made.mock.results[0].value as string)).toBe(false);
    });

    it("is read as an empty file however far its name climbs", async () => {
      const path = header(
        "h.h",
        `#include "${"../".repeat(12)}cnx-gone-far.h"\n#include "../gone_near.h"\nint x;\n`,
      );

      const result = await preprocessor(false).preprocess(path);

      expect(result.success).toBe(true);
      expect(result.content).toContain("int x;");
    });

    it("reaches a miss only an empty file's __has_include leads to", async () => {
      const path = header(
        "h.h",
        "#include <A.h>\n#if __has_include(<A.h>)\n#include <B.h>\n#endif\n" +
          "int helper(void);\n",
      );

      const result = await preprocessor(false).preprocess(path);

      expect(result.success).toBe(true);
      expect(result.content).toContain("int helper(void);");
    });

    it.each([
      ["without a cache", false],
      ["with a cache", true],
    ])("keeps the #error a header reaches, %s", async (_, cached) => {
      const path = header(
        "h.h",
        '#include <Gone.h>\n#error "needs what Gone.h would define"\n',
      );

      const result = await preprocessor(cached).preprocess(path);

      expect(result.success).toBe(false);
      expect(result.diagnostics).toContain("needs what Gone.h would define");
    });

    it.each([
      // An included header is read from a string, in a directory without headers
      { read: "through an include", refusedHere: false },
      { read: "as the main file", refusedHere: true },
    ])(
      "reaches it $read, with a compiler that takes gcc's flag only there",
      async ({ refusedHere }) => {
        // A wrapper that chooses gcc or clang by the directory it is started in
        const gcc = TestToolchain.find("gcc", fs).toolchain!;
        const wrapper = join(dir, "wrapped-gcc");
        writeFileSync(
          wrapper,
          [
            "#!/bin/sh",
            `here=false; [ "$(pwd -P)" = "${realpathSync(process.cwd())}" ] && here=true`,
            'for argument in "$@"; do',
            `  if [ "$argument" = -fno-canonical-system-headers ] && [ $here = ${refusedHere} ]; then`,
            `    echo "clang: error: unknown argument: '$argument'" >&2; exit 1`,
            "  fi",
            "done",
            `exec "${gcc.cpp}" "$@"`,
            "",
          ].join("\n"),
        );
        chmodSync(wrapper, 0o755);
        const path = header(
          "h.h",
          "#include <Gone.h>\n#if __has_include(<Gone.h>)\n" +
            "#include <Second.h>\n#endif\nint helper(void);\n",
        );
        const wrapped = testPreprocessor(fs, { ...gcc, cpp: wrapper });

        const result = refusedHere
          ? await wrapped.preprocess(path)
          : await wrapped.preprocessString(`#include "${path}"\n`, "unit.h");

        expect(result.success).toBe(true);
        expect(result.content).toContain("int helper(void);");
      },
    );

    it("turns __has_include true for the name in the same run", async () => {
      // The empty file is found, so a header asking about it in the run that
      // needed it sees it. Pinned, since the alternative is no file at all.
      const path = header(
        "h.h",
        "#include <Flip.h>\n#if __has_include(<Flip.h>)\nint flipped;\n" +
          "#else\nint not_flipped;\n#endif\n",
      );

      const result = await preprocessor(false).preprocess(path);

      expect(result.content).toContain("int flipped;");
    });

    it("removes the directory of empty files once the run is over", async () => {
      const made = vi.spyOn(fs, "makeTemporaryDirectory");
      const path = header("h.h", "#include <Gone.h>\nint helper(void);\n");

      await preprocessor(false).preprocess(path);

      const directories = made.mock.results.map((result) => result.value);
      expect(directories).toHaveLength(1);
      expect(directories.filter((directory) => existsSync(directory))).toEqual(
        [],
      );
    });

    it.skipIf(sep === "\\")(
      "writes nothing outside the directory made for a name with a backslash",
      async () => {
        // On this platform `a\b\c\d\e\f\g\h` is one directory, not eight,
        // so the sixteen `..` after it climb fifteen levels: from the root,
        // they name `dir`'s own victim.h. Its empty file is inside its root
        const victim = header("victim.h", "int keep;\n");
        mkdirSync(join(dir, "sub"));
        const oneDirectory = String.raw`a\b\c\d\e\f\g\h`;
        const name = `${oneDirectory}/${"../".repeat(16)}${dir.slice(1)}/victim.h`;
        const path = header("sub/h.h", `#include "${name}"\nint x;\n`);

        const result = await preprocessor(false).preprocess(path);

        expect(result.success).toBe(true);
        expect(readFileSync(victim, "utf8")).toBe("int keep;\n");
      },
    );

    it.each([
      ["in one listing", "#include <Gone>\n#include <Gone/Inner.h>\n"],
      [
        "in one listing, the directory first",
        "#include <Gone/Inner.h>\n#include <Gone>\n",
      ],
      [
        "a round apart",
        "#include <Gone>\n#if __has_include(<Gone>)\n#include <Gone/Inner.h>\n#endif\n",
      ],
    ])(
      "is read when one name needs a file where another needs a directory, %s",
      async (_, includes) => {
        const path = header("h.h", `${includes}int x;\n`);

        const result = await preprocessor(false).preprocess(path);

        expect(result.success).toBe(true);
        expect(result.content).toContain("int x;");
      },
    );

    it.each([
      ["names the directory it is searched from", "."],
      ["ends with a separator", "Gone/"],
      ["climbs back to a directory it needs", "a/.."],
    ])(
      "stays an error, leaving nothing behind, for a name that %s",
      async (_, name) => {
        const made = vi.spyOn(fs, "makeTemporaryDirectory");
        const path = header("h.h", `#include <${name}>\nint x;\n`);

        const result = await preprocessor(false).preprocess(path);

        expect(result.success).toBe(false);
        expect(
          made.mock.results
            .map((each) => each.value as string)
            .filter((directory) => existsSync(directory)),
        ).toEqual([]);
      },
    );

    it("removes the directory of empty files when writing one fails", async () => {
      const made = vi.spyOn(fs, "makeTemporaryDirectory");
      vi.spyOn(fs, "writeFile").mockImplementation(() => {
        throw new Error("no space left on the device");
      });
      const path = header("h.h", "#include <Gone.h>\nint x;\n");

      // A failure of the system's own is not the header's, so it is thrown
      await expect(preprocessor(false).preprocess(path)).rejects.toThrow(
        "no space left on the device",
      );

      const directories = made.mock.results.map((each) => each.value as string);
      expect(directories).toHaveLength(1);
      expect(directories.filter((directory) => existsSync(directory))).toEqual(
        [],
      );
    });

    /** `path` preprocessed twice, each with its own cache, `between` run between */
    const twice = async (path: string, between: () => void) => {
      const run = async () => {
        const runCache = new PreprocessCache(dir, fs, PreprocessCache.RUNS);
        const result = await testPreprocessor(
          fs,
          undefined,
          runCache,
        ).preprocess(path);
        runCache.flush(writer);
        return result;
      };

      const before = await run();
      between();
      return { before, after: await run() };
    };

    it("does not keep a run it could not read empty", async () => {
      // An absolute name (#2754): where it would be found is not recorded
      const path = header(
        "h.h",
        `#include "${join(dir, "gone_parent.h")}"\nint x;\n`,
      );

      const { before, after } = await twice(path, () =>
        header("gone_parent.h", "int parent;\n"),
      );

      expect(before.success).toBe(false);
      expect(after.success).toBe(true);
    });

    it("finds a far-climbing name once it is added, on a warm run", async () => {
      // From `sub`, twelve levels up is the root: the name is `dir`'s own
      mkdirSync(join(dir, "sub"));
      const name = `${"../".repeat(12)}${dir.slice(1)}/gone_parent.h`;
      const path = header("sub/h.h", `#include "${name}"\nint x;\n`);

      const { before, after } = await twice(path, () =>
        header("gone_parent.h", "int parent;\n"),
      );

      expect(before.success).toBe(true);
      expect(before.content).not.toContain("int parent;");
      expect(after.content).toContain("int parent;");
    });

    it.skipIf(avr === null)(
      "keeps the #error on a compiler that stops listing at it (avr-gcc)",
      async () => {
        const path = header(
          "h.h",
          '#include <Gone.h>\n#error "needs what Gone.h would define"\n',
        );

        const result = await testPreprocessor(fs, avr).preprocess(path);

        expect(result.success).toBe(false);
        expect(result.diagnostics).toContain("needs what Gone.h would define");
      },
    );

    it.skipIf(avr === null)(
      "records the system headers a run with empty files reads as a run without them does",
      async () => {
        // avr-gcc spells its own directories with `..`, and keeps the `..`
        // in a listing that keeps it for the directories of empty files
        const record = vi.spyOn(cache, "record");
        const run = (folder: string, text: string) => {
          mkdirSync(join(dir, folder));
          return testPreprocessor(fs, avr, cache).preprocess(
            header(join(folder, "h.h"), text),
          );
        };
        await run("plain", "#include <stdint.h>\n");
        await run("stood", "#include <Gone.h>\n#include <stdint.h>\n");
        const outside = (paths: readonly string[]) =>
          paths.filter((path) => !path.startsWith(tmpdir()));
        const gone = (path: string) => basename(path) === "Gone.h";

        const [plain, stood] = record.mock.calls.map((call) => call[1]);

        expect(outside(plain.deps.map((dep) => dep[0]))).not.toEqual([]);
        expect(outside(stood.deps.map((dep) => dep[0]))).toEqual(
          outside(plain.deps.map((dep) => dep[0])),
        );
        expect(outside(stood.absent).filter((path) => !gone(path))).toEqual(
          outside(plain.absent),
        );
        expect(outside(stood.absent).filter(gone)).not.toEqual([]);
      },
    );

    it("finds the header once it is added, on a warm run", async () => {
      const made = vi.spyOn(fs, "makeTemporaryDirectory");
      mkdirSync(join(dir, "include"));
      const path = header("h.h", '#include "inner.h"\nint helper(void);\n');
      const options = { includePaths: [join(dir, "include")] };

      // One cache a run, as the transpiler keeps one, flushed when it ends
      const run = async () => {
        const runCache = new PreprocessCache(dir, fs, PreprocessCache.RUNS);
        const result = await testPreprocessor(
          fs,
          undefined,
          runCache,
        ).preprocess(path, options);
        runCache.flush(writer);
        return result;
      };

      const cold = await run();
      const warm = await run();
      // The warm run is the cache's: it made no directory of its own
      const madeBeforeAdding = made.mock.calls.length;
      header("include/inner.h", "int inner_value(void);\n");
      const added = await run();

      expect(cold.content).not.toContain("inner_value");
      expect(warm.content).toBe(cold.content);
      expect(madeBeforeAdding).toBe(1);
      expect(added.content).toContain("int inner_value(void);");
    });
  },
);
