import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import CompileFlags from "../../../1-Discover/CompileFlags";
import NodeFileSystem from "../../../1-Discover/NodeFileSystem";
import testPreprocessor from "./testPreprocessor";
import CompilerProcess from "../CompilerProcess";
import PreprocessCache from "../PreprocessCache";
import FrameworkCallsShape from "../../FrameworkCallsShape";
import Write from "../../../../WRITE/1-Write/Write";
import type IUnitRun from "../types/IUnitRun";
import type IFrameworkCalls from "../../types/IFrameworkCalls";
import type TUnitReading from "../../types/TUnitReading";

const available = testPreprocessor().isAvailable();

/** What a file's run printed, as `readUnit` hands it on: carried as the name of an unfollowed use */
const printed = (content: string): IFrameworkCalls => ({
  callers: [],
  unfollowed: [{ name: content, file: "printed" }],
  defined: [],
});

/** What a run read, or null when it read nothing */
const callsOf = (reading: TUnitReading): IFrameworkCalls | null =>
  reading.kind === "read" ? reading.calls : null;

/** ADR-015: a file the build compiles, preprocessed as the build's command does */
describe.skipIf(!available)("Preprocessor.readUnit", () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-preprocess-unit-"));
    mkdirSync(join(dir, "inc"));
    writeFileSync(join(dir, "inc", "where.h"), "#define WHERE here\n");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  });

  const unit = (...args: string[]): IUnitRun => ({
    args,
    directory: dir,
    file: join(dir, "main.c"),
    key: [],
    stop: new AbortController().signal,
  });

  it("runs the command's own arguments from the command's own directory", async () => {
    writeFileSync(join(dir, "main.c"), '#include "where.h"\nint WHERE;\n');

    const read = await testPreprocessor().readUnit(
      unit("-I", "inc", "main.c"),
      printed,
    );

    expect(callsOf(read)?.unfollowed[0].name).toContain("int here;");
  });

  // GCC searches the folders that CPATH names. It is set here long after the
  // module that starts the compiler was loaded.
  it("starts the compiler in the environment of that moment", async () => {
    vi.stubEnv("CPATH", join(dir, "inc"));
    writeFileSync(join(dir, "main.c"), '#include "where.h"\nint WHERE;\n');

    const read = await testPreprocessor().readUnit(unit("main.c"), printed);

    expect(callsOf(read)?.unfollowed[0].name).toContain("int here;");
  });

  it("stands nothing in for a header found nowhere, and names it (ADR-010)", async () => {
    writeFileSync(join(dir, "main.c"), '#include "gone.h"\nint x;\n');

    expect(await testPreprocessor().readUnit(unit("main.c"), printed)).toEqual({
      kind: "unread",
      why: "a header it includes, 'gone.h', is not found",
    });
  });

  it("says its compiler fails on a file that does not compile", async () => {
    writeFileSync(join(dir, "main.c"), "#error stop\n");

    expect(await testPreprocessor().readUnit(unit("main.c"), printed)).toEqual({
      kind: "unread",
      why: "its compiler fails on it: #error stop",
    });
  });

  it("says so with no compiler to run", async () => {
    writeFileSync(join(dir, "main.c"), "int x;\n");

    expect(
      await testPreprocessor(NodeFileSystem.instance, null).readUnit(
        unit("main.c"),
        printed,
      ),
    ).toEqual({ kind: "unread", why: "its compiler is not available" });
  });

  it("hands on why its reading makes nothing of the output", async () => {
    writeFileSync(join(dir, "main.c"), "int x;\n");

    expect(
      await testPreprocessor().readUnit(unit("main.c"), () => "not the file"),
    ).toEqual({ kind: "unread", why: "not the file" });
  });
});

/**
 * ADR-015: what a file's reading gave is kept, and a later run starts no
 * compiler while every file the run read is unchanged and none is added
 * ahead of one. Each run is a new cache over the same directory, as a new
 * process is; `read` is called once a run starts the compiler.
 */
describe.skipIf(!available)("Preprocessor.readUnit keeps what it read", () => {
  let dir: string;
  const fs = NodeFileSystem.instance;
  const writer = Write.cacheWriter(fs, tmpdir());

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-unit-cache-"));
    for (const folder of ["inc", "early", "deep"]) mkdirSync(join(dir, folder));
    writeFileSync(join(dir, "inc", "where.h"), '#include "deep.h"\n');
    writeFileSync(join(dir, "deep", "deep.h"), "int deep;\n");
    writeFileSync(join(dir, "main.c"), '#include "where.h"\nint x;\n');
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  const ARGS = ["-I", "early", "-I", "inc", "-I", "deep", "main.c"];

  /** One run: whether it started the compiler, and what it read */
  async function run(
    args: readonly string[] = ARGS,
    key: readonly unknown[] = [],
    reading: (content: string) => IFrameworkCalls | string = printed,
    file = args.at(-1) ?? "",
  ): Promise<{ started: boolean; read: IFrameworkCalls | null }> {
    const cache = new PreprocessCache(dir, fs, FrameworkCallsShape.KIND);
    let started = false;
    const read = await testPreprocessor(fs, undefined, null, cache).readUnit(
      {
        args,
        directory: dir,
        file: join(dir, file),
        key,
        stop: new AbortController().signal,
      },
      (content) => {
        started = true;
        return reading(content);
      },
    );
    cache.flush(writer);
    return { started, read: callsOf(read) };
  }

  /** `path` rewritten, with an mtime no run could have seen */
  function rewrite(path: string, content: string): void {
    writeFileSync(path, content);
    const later = new Date(Date.now() + 60_000);
    utimesSync(path, later, later);
  }

  it("starts no compiler while nothing it read has changed", async () => {
    const first = await run();
    const second = await run();

    expect(first.started).toBe(true);
    expect(second.started).toBe(false);
    expect(second.read).toEqual(first.read);
  });

  it("starts one when the file itself changed", async () => {
    await run();
    rewrite(join(dir, "main.c"), '#include "where.h"\nint y;\n');

    expect((await run()).started).toBe(true);
  });

  // An assembler's file prints no line marker naming it
  it("starts one when an assembler's file changed", async () => {
    writeFileSync(join(dir, "main.s"), "nop\n");
    const args = ["main.s"];
    const first = await run(args);
    rewrite(join(dir, "main.s"), "nop\n.align 4\n");

    expect(first.read?.unfollowed).toEqual([{ name: "", file: "printed" }]);
    expect((await run(args, [], printed, "main.s")).started).toBe(true);
  });

  it("starts one when a header it included changed", async () => {
    await run();
    rewrite(join(dir, "deep", "deep.h"), "int deeper;\n");

    expect((await run()).started).toBe(true);
  });

  it("starts one for other arguments", async () => {
    await run();

    expect((await run(["-D", "OTHER", ...ARGS])).started).toBe(true);
  });

  // No cache of runs here: what the command printed is not kept
  it("starts one for another key", async () => {
    await run();

    expect((await run(ARGS, ["other"])).started).toBe(true);
  });

  it("starts one once a header is added ahead on the search path", async () => {
    await run();
    writeFileSync(join(dir, "early", "where.h"), "int early;\n");

    expect((await run()).started).toBe(true);
  });

  it("starts one once a header is added beside the file that included it", async () => {
    // `side/hdr.h`, found beside main.c and on no search path, includes
    // "deep.h", found in deep/; a quoted include looks beside its includer
    // first
    mkdirSync(join(dir, "side"));
    writeFileSync(join(dir, "side", "hdr.h"), '#include "deep.h"\n');
    writeFileSync(join(dir, "main.c"), '#include "side/hdr.h"\nint x;\n');
    await run();
    writeFileSync(join(dir, "side", "deep.h"), "int beside;\n");

    expect((await run()).started).toBe(true);
  });

  it("keeps nothing of a run its reading made nothing of", async () => {
    await run(ARGS, [], () => "nothing");

    expect((await run()).started).toBe(true);
  });

  it("keeps nothing of a run that failed", async () => {
    writeFileSync(join(dir, "main.c"), '#include "gone.h"\n');
    const failed = await run();
    writeFileSync(join(dir, "gone.h"), "int found;\n");

    const next = await run();

    expect(failed.read).toBeNull();
    expect(next.started).toBe(true);
    expect(next.read?.unfollowed[0].name).toContain("int found;");
  });
});

/**
 * ADR-015: what a file's command printed is the same for every program, so it
 * is kept by the command alone, and another program's reading of the file
 * starts no compiler. It is kept when each file the run read was seen, before
 * the run began, with the mtime it has now. Each process is new caches over
 * the same directory.
 */
describe.skipIf(!available)(
  "Preprocessor.readUnit keeps what the command printed",
  () => {
    let dir: string;
    const fs = NodeFileSystem.instance;
    const writer = Write.cacheWriter(fs, tmpdir());
    /** How many times the compiler that preprocesses was started */
    let starts: number;
    /** Called when a start that passed is over, before its output is handed on */
    let over: (nth: number) => void | Promise<void>;

    beforeEach(() => {
      dir = mkdtempSync(join(tmpdir(), "cnx-unit-run-"));
      for (const folder of ["inc", "early"]) mkdirSync(join(dir, folder));
      writeFileSync(join(dir, "inc", "where.h"), "int where;\n");
      writeFileSync(join(dir, "main.c"), '#include "where.h"\nint x;\n');
      writeFileSync(join(dir, "other.c"), '#include "where.h"\nint y;\n');
      starts = 0;
      over = () => {};
      const run = CompilerProcess.run.bind(CompilerProcess);
      vi.spyOn(CompilerProcess, "run").mockImplementation(async (...call) => {
        if (!call[1].includes("-E")) return run(...call);
        starts += 1;
        const nth = starts;
        const done = await run(...call);
        await over(nth);
        return done;
      });
    });

    afterEach(() => {
      vi.restoreAllMocks();
      vi.unstubAllEnvs();
      rmSync(dir, { recursive: true, force: true });
    });

    /** `file` as `flags` and the include directory have its command compile it */
    const unitOf = (file: string): IUnitRun => ({
      args: ["-I", "inc", file],
      directory: dir,
      file: join(dir, file),
      key: [],
      stop: new AbortController().signal,
    });

    /** A header that reads one way with `opt.h` beside it and another without */
    const ASKING =
      '#if __has_include("opt.h")\nint with_opt;\n#else\nint without;\n#endif\n';

    /** One process, which reads `file` for the program `key` names and then ends */
    async function reading(
      key: string,
      file = "main.c",
      flags: readonly string[] = [],
      made: (content: string) => IFrameworkCalls | string = printed,
    ): Promise<{ started: number; read: IFrameworkCalls | null }> {
      const runs = new PreprocessCache(dir, fs, PreprocessCache.RUNS);
      const units = new PreprocessCache(dir, fs, FrameworkCallsShape.KIND);
      const before = starts;
      const read = await testPreprocessor(fs, undefined, runs, units).readUnit(
        {
          args: [...flags, "-I", "early", "-I", "inc", file],
          directory: dir,
          file: join(dir, file),
          key: [key],
          stop: new AbortController().signal,
        },
        made,
      );
      runs.flush(writer);
      units.flush(writer);
      return { started: starts - before, read: callsOf(read) };
    }

    /** `path` rewritten, with an mtime no run could have seen */
    function rewrite(path: string, content: string, minutes = 1): void {
      writeFileSync(path, content);
      const later = new Date(Date.now() + minutes * 60_000);
      utimesSync(path, later, later);
    }

    const text = (read: IFrameworkCalls | null): string =>
      read?.unfollowed[0].name ?? "";

    it("starts no compiler for another program's reading of the file", async () => {
      const first = await reading("one");
      const made = vi.fn(printed);

      const second = await reading("two", "main.c", [], made);

      expect(second.started).toBe(0);
      // Its reading is made anew, of what the first program's run printed
      expect(made).toHaveBeenCalledTimes(1);
      expect(second.read).toEqual(first.read);
      expect(text(second.read)).toContain("int where;");
    });

    it("starts none for the same program either, and makes no reading", async () => {
      await reading("one");
      const made = vi.fn(printed);

      expect((await reading("one", "main.c", [], made)).started).toBe(0);
      expect(made).not.toHaveBeenCalled();
    });

    // With `-fworking-directory`, which a run keeps of a build's command,
    // GCC says where it ran in a marker of its own: a directory, no file read
    it("keeps the run of a command that asks where the compiler ran", async () => {
      const flags = ["-fworking-directory"];
      const ofBuild = CompileFlags.preprocessing({
        file: join(dir, "main.c"),
        directory: dir,
        arguments: ["gcc", ...flags, "-c", "main.c"],
        entry: 0,
        line: 0,
        column: 0,
      });
      expect(ofBuild).toEqual({ kind: "kept", args: [...flags, "main.c"] });

      const first = await reading("one", "main.c", flags);

      const second = await reading("two", "main.c", flags);

      expect(text(first.read)).toContain(`"${dir}//"`);
      expect(second.started).toBe(0);
      expect(second.read).toEqual(first.read);
    });

    // The files are known once a start is over: those it sees for the first
    // time may have been saved after it read them
    it("starts the compiler twice for files it sees for the first time", async () => {
      expect((await reading("one")).started).toBe(2);
    });

    it("starts it once for a file whose headers it saw before: the file is known before the run", async () => {
      const runs = new PreprocessCache(dir, fs, PreprocessCache.RUNS);
      const preprocessor = testPreprocessor(fs, undefined, runs, null);
      await preprocessor.readUnit(unitOf("main.c"), printed);
      starts = 0;

      const other = await preprocessor.readUnit(unitOf("other.c"), printed);

      expect(starts).toBe(1);
      expect(text(callsOf(other))).toContain("int y;");
    });

    it("starts one when the file itself changed", async () => {
      await reading("one");
      rewrite(join(dir, "main.c"), '#include "where.h"\nint z;\n');

      const next = await reading("two");

      expect(next.started).toBeGreaterThan(0);
      expect(text(next.read)).toContain("int z;");
    });

    it("starts one when a header it included changed", async () => {
      await reading("one");
      rewrite(join(dir, "inc", "where.h"), "int elsewhere;\n");

      const next = await reading("two");

      expect(next.started).toBeGreaterThan(0);
      expect(text(next.read)).toContain("int elsewhere;");
    });

    it("starts one once a header is added ahead on the search path", async () => {
      await reading("one");
      writeFileSync(join(dir, "early", "where.h"), "int early;\n");

      const next = await reading("two");

      expect(next.started).toBeGreaterThan(0);
      expect(text(next.read)).toContain("int early;");
    });

    // GCC looks for a header a command forces in where the run ran, before
    // the search list, and enters it from the command line and from no file
    it.each(["-include", "-imacros"])(
      "starts one once a header %s forces in is added where the run ran",
      async (option) => {
        writeFileSync(join(dir, "inc", "forced.h"), "#define FORCED found\n");
        writeFileSync(join(dir, "forced.c"), "int FORCED;\n");
        const flags = [option, "forced.h"];
        await reading("one", "forced.c", flags);
        const kept = await reading("two", "forced.c", flags);
        writeFileSync(join(dir, "forced.h"), "#define FORCED local\n");

        const next = await reading("three", "forced.c", flags);

        expect(kept.started).toBe(0);
        expect(text(kept.read)).toContain("int found;");
        expect(next.started).toBeGreaterThan(0);
        expect(text(next.read)).toContain("int local;");
      },
    );

    it("starts one for other arguments", async () => {
      await reading("one");

      expect(
        (await reading("one", "main.c", ["-D", "OTHER"])).started,
      ).toBeGreaterThan(0);
    });

    it("starts one for another file with the same arguments", async () => {
      // The file is an argument, and is in the key by itself too
      await reading("one");

      const other = await reading("one", "other.c");

      expect(other.started).toBeGreaterThan(0);
      expect(text(other.read)).toContain("int y;");
    });

    it("starts one for another file, though the arguments are the same", async () => {
      // The file is stat'ed by its own name: an assembler's run names no file
      const named = (file: string): IUnitRun => ({
        args: ["-I", "inc", "main.c"],
        directory: dir,
        file: join(dir, file),
        key: [],
        stop: new AbortController().signal,
      });
      const runs = new PreprocessCache(dir, fs, PreprocessCache.RUNS);
      const preprocessor = testPreprocessor(fs, undefined, runs, null);
      await preprocessor.readUnit(named("main.c"), printed);
      starts = 0;

      await preprocessor.readUnit(named("other.c"), printed);

      expect(starts).toBeGreaterThan(0);
    });

    // The second program's reading starts no compiler, and is kept with the
    // files of the run it was made of
    it("starts one for a program whose reading was made of a kept run, once a file changed", async () => {
      await reading("one");
      await reading("two");
      rewrite(join(dir, "inc", "where.h"), "int elsewhere;\n");

      const next = await reading("two");

      expect(next.started).toBeGreaterThan(0);
      expect(text(next.read)).toContain("int elsewhere;");
    });

    // `--no-cache`: with nowhere to keep a run, nothing says what keeps it true
    it("starts the compiler once, and looks at no file, where nothing is kept", async () => {
      writeFileSync(join(dir, "inc", "where.h"), ASKING);
      const preprocessor = testPreprocessor(fs);
      const readFile = vi.spyOn(fs, "readFile");
      const stat = vi.spyOn(fs, "stat");
      const exists = vi.spyOn(fs, "exists");

      const read = await preprocessor.readUnit(unitOf("main.c"), printed);

      expect(starts).toBe(1);
      expect(text(callsOf(read))).toContain("int without;");
      expect(readFile).not.toHaveBeenCalled();
      expect(stat).not.toHaveBeenCalled();
      expect(exists).not.toHaveBeenCalled();
    });

    it("says why a run failed where nothing is kept, from one start", async () => {
      writeFileSync(join(dir, "main.c"), '#include "nowhere.h"\n');

      const read = await testPreprocessor(fs).readUnit(
        unitOf("main.c"),
        printed,
      );

      expect(starts).toBe(1);
      expect(read).toEqual({
        kind: "unread",
        why: expect.stringContaining("nowhere.h"),
      });
    });

    // The runs of one preprocessor overlap (`AT_ONCE` files of the build). What
    // a run that began later saw of a file is no word on what this one read.
    it("does not keep a start for what a run that began after it saw", async () => {
      writeFileSync(join(dir, "third.c"), '#include "where.h"\nint z;\n');
      const runs = new PreprocessCache(dir, fs, PreprocessCache.RUNS);
      const preprocessor = testPreprocessor(fs, undefined, runs, null);
      await preprocessor.readUnit(unitOf("other.c"), printed);
      starts = 0;
      let release = (): void => {};
      const held = new Promise<void>((resolve) => {
        release = resolve;
      });
      let ran = (): void => {};
      const hasRun = new Promise<void>((resolve) => {
        ran = resolve;
      });
      over = async (nth) => {
        if (nth !== 1) return;
        ran();
        await held;
      };

      const earlier = preprocessor.readUnit(unitOf("main.c"), printed);
      await hasRun;
      rewrite(join(dir, "inc", "where.h"), "int saved;\n");
      const between = await preprocessor.readUnit(unitOf("third.c"), printed);
      release();
      const read = await earlier;

      expect(text(callsOf(between))).toContain("int saved;");
      expect(text(callsOf(read))).toContain("int saved;");
      // The earlier run's first start read the header as it was: started again
      expect(starts).toBe(4);
    });

    // GCC searches the folders CPATH names, and no argument says so
    it("starts one once the environment has the compiler search elsewhere", async () => {
      mkdirSync(join(dir, "sdk"));
      writeFileSync(join(dir, "sdk", "board.h"), "int board;\n");
      writeFileSync(join(dir, "main.c"), "#include <board.h>\n");
      vi.stubEnv("CPATH", join(dir, "sdk"));
      const found = await reading("one");
      vi.unstubAllEnvs();

      const other = await reading("two");
      const same = await reading("one");

      expect(text(found.read)).toContain("int board;");
      expect(other.started).toBeGreaterThan(0);
      expect(other.read).toBeNull();
      expect(same.started).toBeGreaterThan(0);
      expect(same.read).toBeNull();
    });

    // GCC leaves a directory that does not exist out of its search list
    it("starts one once a directory its command names comes to exist", async () => {
      mkdirSync(join(dir, "defaults"));
      writeFileSync(join(dir, "defaults", "board.h"), "int by_default;\n");
      writeFileSync(join(dir, "main.c"), "#include <board.h>\n");
      const flags = ["-I", "generated", "-I", "defaults"];
      const first = await reading("one", "main.c", flags);
      mkdirSync(join(dir, "generated"));
      writeFileSync(join(dir, "generated", "board.h"), "int generated;\n");

      const other = await reading("two", "main.c", flags);
      const same = await reading("one", "main.c", flags);

      expect(text(first.read)).toContain("int by_default;");
      expect(other.started).toBeGreaterThan(0);
      expect(text(other.read)).toContain("int generated;");
      // The first program's reading went stale with the run; it reads the new one
      expect(same.started).toBe(0);
      expect(text(same.read)).toContain("int generated;");
    });

    // A header asked about and not there leaves no line in what the run prints
    it("starts one once a header a file asks about is added", async () => {
      writeFileSync(join(dir, "inc", "where.h"), ASKING);
      const first = await reading("one");
      writeFileSync(join(dir, "inc", "opt.h"), "\n");

      const other = await reading("two");
      const same = await reading("one");

      expect(text(first.read)).toContain("int without;");
      expect(other.started).toBeGreaterThan(0);
      expect(text(other.read)).toContain("int with_opt;");
      expect(same.started).toBe(0);
      expect(text(same.read)).toContain("int with_opt;");
    });

    it("starts one once a header asked about in brackets is added where the command searches", async () => {
      writeFileSync(
        join(dir, "inc", "where.h"),
        "#if __has_include(<sdk/opt.h>)\nint with_opt;\n#else\nint without;\n#endif\n",
      );
      const first = await reading("one");
      mkdirSync(join(dir, "early", "sdk"));
      writeFileSync(join(dir, "early", "sdk", "opt.h"), "\n");

      const other = await reading("two");

      expect(text(first.read)).toContain("int without;");
      expect(other.started).toBeGreaterThan(0);
      expect(text(other.read)).toContain("int with_opt;");
    });

    // Asked about and there, yet never included: the run does not name it
    it("starts one once a header a file asks about is gone", async () => {
      writeFileSync(join(dir, "inc", "where.h"), ASKING);
      writeFileSync(join(dir, "inc", "opt.h"), "\n");
      const first = await reading("one");
      rmSync(join(dir, "inc", "opt.h"));

      const other = await reading("two");

      expect(text(first.read)).toContain("int with_opt;");
      expect(other.started).toBeGreaterThan(0);
      expect(text(other.read)).toContain("int without;");
    });

    // Between the look for it and the read of its mtime
    it("keeps neither the run nor its reading when a header asked about is gone as it is looked at", async () => {
      writeFileSync(join(dir, "inc", "where.h"), ASKING);
      const exists = fs.exists.bind(fs);
      const seen = vi
        .spyOn(fs, "exists")
        .mockImplementation(
          (path) => path === join(dir, "inc", "opt.h") || exists(path),
        );
      await reading("one");
      seen.mockRestore();

      // A kept run would have its own program read it again with no start
      expect((await reading("one")).started).toBeGreaterThan(0);
    });

    it("keeps a header that is asked about and then included as one file", async () => {
      writeFileSync(
        join(dir, "inc", "where.h"),
        '#if __has_include("opt.h")\n#include "opt.h"\n#endif\n',
      );
      writeFileSync(join(dir, "inc", "opt.h"), "int opt;\n");
      await reading("one");

      const kept = join(dir, ".cnx", "cache", PreprocessCache.RUNS.name);
      const [entry] = readdirSync(kept);
      const files = (
        JSON.parse(readFileSync(join(kept, entry), "utf8")) as {
          run: { deps: [string, number][] };
        }
      ).run.deps.map(([path]) => path);
      expect(readdirSync(kept)).toHaveLength(1);
      expect(files.filter((path) => path.endsWith("opt.h"))).toEqual([
        join(dir, "inc", "opt.h"),
      ]);
    });

    // The compiler joins the lines and takes the comment for a blank
    it("keeps the run of a file whose ask runs over two lines and a comment, until the header is added", async () => {
      writeFileSync(
        join(dir, "inc", "where.h"),
        '#if __has_include( \\\n  /* optional */ "opt.h")\nint with_opt;\n#else\nint without;\n#endif\n',
      );
      const first = await reading("one");
      const other = await reading("two");
      writeFileSync(join(dir, "inc", "opt.h"), "\n");

      const later = await reading("six");

      expect(text(first.read)).toContain("int without;");
      expect(other.started).toBe(0);
      expect(later.started).toBeGreaterThan(0);
      expect(text(later.read)).toContain("int with_opt;");
    });

    // GCC takes a macro that stands for the operator: nothing says what it asks about
    it("keeps no run of a file that asks through a macro for the operator", async () => {
      writeFileSync(
        join(dir, "inc", "where.h"),
        '#define HAS __has_include\n#if HAS("opt.h")\nint with_opt;\n#else\nint without;\n#endif\n',
      );
      const first = await reading("one");
      writeFileSync(join(dir, "inc", "opt.h"), "\n");

      const same = await reading("one");

      expect(text(first.read)).toContain("int without;");
      expect(same.started).toBeGreaterThan(0);
      expect(text(same.read)).toContain("int with_opt;");
    });

    // Review of #2884: a quoted ask is answered beside the file that uses the macro
    it("starts one once a header a macro asks about is added beside the file that uses the macro", async () => {
      writeFileSync(
        join(dir, "inc", "where.h"),
        '#define HAS_OPT __has_include("opt.h")\n',
      );
      writeFileSync(
        join(dir, "main.c"),
        '#include "where.h"\n#if HAS_OPT\nint with_opt;\n#else\nint without;\n#endif\n',
      );
      const first = await reading("one");
      writeFileSync(join(dir, "opt.h"), "\n");

      const other = await reading("two");

      expect(text(first.read)).toContain("int without;");
      expect(other.started).toBeGreaterThan(0);
      expect(text(other.read)).toContain("int with_opt;");
    });

    // The file that uses the macro is neither the one the command compiles
    // nor the one that defines it
    it("starts one once a header a macro asks about is added beside a header that uses the macro", async () => {
      mkdirSync(join(dir, "apart"));
      writeFileSync(
        join(dir, "inc", "where.h"),
        '#define HAS_OPT __has_include("opt.h")\n',
      );
      writeFileSync(
        join(dir, "apart", "user.h"),
        "#if HAS_OPT\nint with_opt;\n#else\nint without;\n#endif\n",
      );
      writeFileSync(
        join(dir, "main.c"),
        '#include "where.h"\n#include "apart/user.h"\n',
      );
      const first = await reading("one");
      const same = await reading("two");
      writeFileSync(join(dir, "apart", "opt.h"), "\n");

      const other = await reading("three");

      expect(text(first.read)).toContain("int without;");
      expect(same.started).toBe(0);
      expect(other.started).toBeGreaterThan(0);
      expect(text(other.read)).toContain("int with_opt;");
    });

    // Review of #2884: no file's text holds this ask
    it("keeps no run of a command that defines a macro which asks", async () => {
      writeFileSync(
        join(dir, "main.c"),
        "#if HAS_OPT\nint with_opt;\n#else\nint without;\n#endif\n",
      );
      const flags = ["-D", "HAS_OPT=__has_include(<opt.h>)"];
      const first = await reading("one", "main.c", flags);
      writeFileSync(join(dir, "inc", "opt.h"), "\n");

      const same = await reading("one", "main.c", flags);

      expect(text(first.read)).toContain("int without;");
      expect(same.started).toBeGreaterThan(0);
      expect(text(same.read)).toContain("int with_opt;");
    });

    it("keeps the run of a file that asks about a header", async () => {
      writeFileSync(join(dir, "inc", "where.h"), ASKING);
      await reading("one");

      expect((await reading("two")).started).toBe(0);
    });

    // A C library defines it as 0 for a compiler that has none
    it("keeps the run of a file that only defines what asks", async () => {
      writeFileSync(
        join(dir, "inc", "where.h"),
        "#ifndef __has_include\n#define __has_include(x) 0\n#endif\nint where;\n",
      );
      await reading("one");

      expect((await reading("two")).started).toBe(0);
    });

    // Which header a macro names is not known, so nothing says when the run ends
    it("keeps neither the run nor its reading of a file that asks about a header it does not name", async () => {
      writeFileSync(
        join(dir, "inc", "where.h"),
        '#define OPTIONAL "opt.h"\n#if __has_include(OPTIONAL)\nint with_opt;\n#else\nint without;\n#endif\n',
      );
      const first = await reading("one");
      writeFileSync(join(dir, "inc", "opt.h"), "\n");

      const other = await reading("two");
      const same = await reading("one");

      expect(text(first.read)).toContain("int without;");
      expect(other.started).toBeGreaterThan(0);
      expect(text(other.read)).toContain("int with_opt;");
      expect(same.started).toBeGreaterThan(0);
      expect(text(same.read)).toContain("int with_opt;");
    });

    it("keeps no run of a file whose text cannot be read", async () => {
      const readFile = fs.readFile.bind(fs);
      const unreadable = vi.spyOn(fs, "readFile").mockImplementation((path) => {
        if (path === join(dir, "inc", "where.h")) throw new Error("EACCES");
        return readFile(path);
      });
      await reading("one");
      unreadable.mockRestore();

      expect((await reading("two")).started).toBeGreaterThan(0);
    });

    it("reads a file for what it asks once, for the mtime it has", async () => {
      const preprocessor = testPreprocessor(
        fs,
        undefined,
        new PreprocessCache(dir, fs, PreprocessCache.RUNS),
        null,
      );
      const readFile = vi.spyOn(fs, "readFile");
      await preprocessor.readUnit(unitOf("main.c"), printed);
      await preprocessor.readUnit(unitOf("other.c"), printed);

      expect(
        readFile.mock.calls.filter(
          ([path]) => path === join(dir, "inc", "where.h"),
        ),
      ).toHaveLength(1);
    });

    it("looks once at a place two files ask about", async () => {
      writeFileSync(join(dir, "inc", "where.h"), ASKING);
      writeFileSync(join(dir, "inc", "again.h"), ASKING);
      writeFileSync(
        join(dir, "main.c"),
        '#include "where.h"\n#include "again.h"\n',
      );
      const exists = vi.spyOn(fs, "exists");
      // Two starts, the first of files not seen before: one look for each
      await reading("one");

      expect(
        exists.mock.calls.filter(
          ([path]) => path === join(dir, "early", "opt.h"),
        ),
      ).toHaveLength(2);
    });

    it("reads a file again for what it asks once it is saved", async () => {
      const runs = new PreprocessCache(dir, fs, PreprocessCache.RUNS);
      const preprocessor = testPreprocessor(fs, undefined, runs, null);
      await preprocessor.readUnit(unitOf("main.c"), printed);
      rewrite(join(dir, "inc", "where.h"), ASKING);
      await preprocessor.readUnit(unitOf("main.c"), printed);
      runs.flush(writer);
      writeFileSync(join(dir, "inc", "opt.h"), "\n");
      const later = testPreprocessor(
        fs,
        undefined,
        new PreprocessCache(dir, fs, PreprocessCache.RUNS),
        null,
      );
      starts = 0;

      const read = await later.readUnit(unitOf("main.c"), printed);

      expect(starts).toBeGreaterThan(0);
      expect(text(callsOf(read))).toContain("int with_opt;");
    });

    it("keeps the run though the reading made nothing of it", async () => {
      await reading("one", "main.c", [], () => "nothing");

      const next = await reading("one");

      expect(next.started).toBe(0);
      expect(text(next.read)).toContain("int where;");
    });

    it("keeps nothing of a run that failed", async () => {
      writeFileSync(join(dir, "main.c"), '#include "gone.h"\n');
      const failed = await reading("one");
      writeFileSync(join(dir, "gone.h"), "int found;\n");

      const next = await reading("one");

      expect(failed.read).toBeNull();
      expect(failed.started).toBe(1);
      expect(next.started).toBeGreaterThan(0);
      expect(text(next.read)).toContain("int found;");
    });

    it("says its compiler fails on a file that is gone, and keeps nothing of it", async () => {
      const first = await reading("one", "gone.c");
      writeFileSync(join(dir, "gone.c"), "int back;\n");

      const next = await reading("one", "gone.c");

      expect(first.read).toBeNull();
      expect(first.started).toBe(1);
      expect(next.started).toBeGreaterThan(0);
      expect(text(next.read)).toContain("int back;");
    });

    it("says why a run that is to be kept failed", async () => {
      writeFileSync(join(dir, "main.c"), "#error stop\n");
      const runs = new PreprocessCache(dir, fs, PreprocessCache.RUNS);

      const read = await testPreprocessor(fs, undefined, runs).readUnit(
        unitOf("main.c"),
        printed,
      );

      expect(read).toEqual({
        kind: "unread",
        why: "its compiler fails on it: #error stop",
      });
    });

    // The header is saved once the first start has read it. Its mtime is the
    // new one by the time the files are stat'ed, and the output is the old one.
    it("does not keep a start during which a file it read was saved", async () => {
      await reading("one", "other.c");
      over = (nth) => {
        if (nth === 1) rewrite(join(dir, "inc", "where.h"), "int saved;\n");
      };
      starts = 0;

      const first = await reading("one");
      over = () => {};
      const later = await reading("two");

      expect(first.started).toBe(2);
      expect(text(first.read)).toContain("int saved;");
      expect(later.started).toBe(0);
      expect(text(later.read)).toContain("int saved;");
    });

    it("keeps neither the run nor the reading when a file is saved during both starts", async () => {
      over = (nth) =>
        rewrite(join(dir, "inc", "where.h"), `int saved_${nth};\n`, nth);

      const first = await reading("one");
      over = () => {};
      const same = await reading("one");

      expect(first.started).toBe(2);
      expect(text(first.read)).toContain("int saved_1;");
      expect(same.started).toBeGreaterThan(0);
      expect(text(same.read)).toContain("int saved_2;");
    });

    it("keeps neither when a file it read cannot be stat'ed", async () => {
      const stat = fs.stat.bind(fs);
      const gone = vi.spyOn(fs, "stat").mockImplementation((path) => {
        if (path === join(dir, "inc", "where.h")) {
          throw new Error("ENOENT: no such file or directory");
        }
        return stat(path);
      });

      const first = await reading("one");
      gone.mockRestore();
      const same = await reading("one");

      expect(first.started).toBe(1);
      expect(text(first.read)).toContain("int where;");
      expect(same.started).toBeGreaterThan(0);
    });
  },
);

/**
 * A process that exits without reading its input closes the pipe before the
 * input is written. That write's failure is not the run's: it used to be an
 * unhandled error event, which ended the process.
 */
describe("Preprocessor's input to a process that does not read it", () => {
  it("leaves the run's answer to how the process exited", async () => {
    const exitsAtOnce = {
      name: "true",
      cc: "/bin/true",
      cxx: "/bin/true",
      cpp: "/bin/true",
      isCrossCompiler: false,
    };
    const preprocessor = testPreprocessor(NodeFileSystem.instance, exitsAtOnce);

    const result = await preprocessor.preprocessString(
      "int x;\n".repeat(1 << 20),
      "input.c",
    );

    expect(result.success).toBe(true);
    expect(result.content).toBe("");
  });
});
