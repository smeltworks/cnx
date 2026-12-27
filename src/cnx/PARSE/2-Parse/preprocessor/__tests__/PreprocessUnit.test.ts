import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import NodeFileSystem from "../../../1-Discover/NodeFileSystem";
import testPreprocessor from "./testPreprocessor";
import PreprocessCache from "../PreprocessCache";
import FrameworkCallsShape from "../../FrameworkCallsShape";
import Write from "../../../../WRITE/1-Write/Write";
import type ICacheWriter from "../types/ICacheWriter";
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
  const writer: ICacheWriter = {
    file: (path, content) => Write.file(fs, path, content),
    remove: (path) => Write.remove(fs, path),
  };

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
