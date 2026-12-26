import { describe, expect, it } from "vitest";

import type IFrameworkCalls from "../types/IFrameworkCalls";
import type TFrameworkReading from "../types/TFrameworkReading";
import type TUnitReading from "../types/TUnitReading";
import type ICompileSource from "../../1-Discover/types/ICompileSource";
import FrameworkCalls from "../FrameworkCalls";
import FrameworkFlows from "../FrameworkFlows";
import type IHeaderPreprocessor from "../preprocessor/types/IHeaderPreprocessor";
import type IHeaderServices from "../types/IHeaderServices";

/**
 * What a file preprocesses to: its text, null for a failed run, and how long
 * the run takes; one that never ends runs until it is stopped
 */
interface IUnit {
  readonly preprocessed: string | null;
  readonly milliseconds?: number;
  readonly neverEnds?: boolean;
}

/** A compiled file `name`.cpp, its text `text` */
function source(name: string, text = "", ...flags: string[]): ICompileSource {
  return {
    file: `/work/${name}.cpp`,
    directory: "/work",
    arguments: ["c++", ...flags, "-c", `${name}.cpp`],
    entry: 1,
    line: 1,
    column: 0,
    text,
    driver: "c++",
    args: [...flags, `${name}.cpp`],
  };
}

class FrameworkCallsTest {
  /** What the fake compiler's run of `unit` gives `read`: a null output is a run that fails */
  static reading(
    unit: IUnit,
    read: (content: string) => IFrameworkCalls | string,
  ): TUnitReading {
    if (unit.preprocessed === null) {
      return { kind: "unread", why: "its compiler fails on it" };
    }
    const calls = read(unit.preprocessed);
    return typeof calls === "string"
      ? { kind: "unread", why: calls }
      : { kind: "read", calls };
  }

  /** What the files call, failing the test when one could not be read */
  static callsOf(reading: TFrameworkReading): IFrameworkCalls {
    if (reading.kind === "unread") {
      throw new Error(`${reading.source.file}: ${reading.why}`);
    }
    return reading.calls;
  }
}

/** The host's services, its compiler running each file as `units` says, or no compiler */
function services(
  units: Record<string, IUnit>,
  available = true,
): {
  services: IHeaderServices;
  ran: string[];
  stopped: string[];
  drivers: string[];
  args: (readonly string[])[];
  keys: (readonly unknown[])[];
} {
  const ran: string[] = [];
  const stopped: string[] = [];
  const args: (readonly string[])[] = [];
  const drivers: string[] = [];
  const keys: (readonly unknown[])[] = [];
  const preprocessor: IHeaderPreprocessor = {
    isAvailable: () => available,
    compilerPath: () => "/usr/bin/c++",
    compilersFound: () => [],
    preprocess: () => Promise.reject(new Error("not used")),
    preprocessString: () => Promise.reject(new Error("not used")),
    missingIncludes: () => Promise.reject(new Error("not used")),
    readUnit: (unit, read) => {
      const file = unit.args.at(-1) ?? "";
      ran.push(file);
      args.push(unit.args);
      keys.push(unit.key);
      const known = units[file];
      return new Promise((resolve) => {
        unit.stop.addEventListener("abort", () => {
          stopped.push(file);
          resolve({ kind: "unread", why: "stopped" });
        });
        if (known.neverEnds) return;
        setTimeout(
          () => resolve(FrameworkCallsTest.reading(known, read)),
          known.milliseconds ?? 0,
        );
      });
    },
  };
  return {
    services: {
      preprocessorFor: (compiler) => {
        drivers.push(compiler.driver);
        return preprocessor;
      },
      headerCache: null,
    },
    ran,
    stopped,
    drivers,
    args,
    keys,
  };
}

/** `text` as the compiler prints it, with the line marker naming its file */
function preprocessed(name: string, text: string): IUnit {
  return { preprocessed: `# 1 "${name}.cpp"\n${text}\n` };
}

const NAMES = new Set(["setup", "loop"]);

describe("FrameworkCalls.read", () => {
  // A file's reading is kept under this key, so what it depends on is in it
  it("keys each file's reading on the names, in one order, and its compiler", async () => {
    const host = services({
      "first.cpp": preprocessed("first", "void a(void) { setup(); }"),
    });

    await FrameworkCalls.read(
      [source("first")],
      new Set(["setup", "loop"]),
      host.services,
    );
    await FrameworkCalls.read(
      [source("first")],
      new Set(["loop", "setup"]),
      host.services,
    );
    await FrameworkCalls.read(
      [source("first")],
      new Set(["setup"]),
      host.services,
    );

    expect(host.keys[0]).toEqual(host.keys[1]);
    expect(host.keys[0]).not.toEqual(host.keys[2]);
    expect(host.keys[0]).toContain("c++");
  });

  it("reads every file, each caller in the build's order whichever run ends first", async () => {
    const host = services({
      "first.cpp": {
        ...preprocessed("first", "void a(void) { setup(); }"),
        milliseconds: 20,
      },
      "second.cpp": preprocessed("second", "void b(void) { loop(); }"),
    });

    const calls = FrameworkCallsTest.callsOf(
      await FrameworkCalls.read(
        [source("first"), source("second")],
        NAMES,
        host.services,
      ),
    );

    expect(calls.callers.map((caller) => caller.name)).toEqual(["a", "b"]);
  });

  it("reads a scope function's C name, which ends with the name it is declared by", async () => {
    const host = services({
      "broom.cpp": preprocessed(
        "broom",
        "void broomEntry(void) { Broom__finish(); }",
      ),
    });

    const calls = FrameworkCallsTest.callsOf(
      await FrameworkCalls.read(
        [source("broom")],
        new Set(["finish"]),
        host.services,
      ),
    );

    expect(
      FrameworkFlows.calls(calls.callers[0].body).map((call) => call.callee),
    ).toEqual(["Broom__finish"]);
  });

  it("lists each file that defines one of the program's functions itself, at its entry's line (ADR-010)", async () => {
    const host = services({
      "main.cpp": preprocessed("main", "int main() { setup(); loop(); }"),
      "old.cpp": preprocessed(
        "old",
        "void loop() { }\nvoid helper() { }\nvoid setup() { }",
      ),
    });

    const reading = await FrameworkCalls.read(
      [source("main"), { ...source("old"), line: 7 }],
      NAMES,
      host.services,
    );

    expect(reading).toMatchObject({
      kind: "read",
      calls: { defined: ["loop", "setup"] },
      definitions: [
        { name: "loop", file: "/work/old.cpp", line: 7 },
        { name: "setup", file: "/work/old.cpp", line: 7 },
      ],
    });
  });

  it("finds nothing in a file that names none of the program's functions", async () => {
    const host = services({
      "quiet.cpp": preprocessed("quiet", "void a(void) { other(); }"),
    });

    const calls = FrameworkCallsTest.callsOf(
      await FrameworkCalls.read([source("quiet")], NAMES, host.services),
    );

    expect(calls).toEqual({ callers: [], unfollowed: [], defined: [] });
  });

  it("merges what every file unfollows, each name once, in order, with the first file in the database's order that does", async () => {
    const host = services({
      "one.cpp": preprocessed("one", "void x(void) { hook(setup, loop); }"),
      "two.cpp": preprocessed("two", "void y(void) { hook(loop); }"),
    });

    const calls = FrameworkCallsTest.callsOf(
      await FrameworkCalls.read(
        [source("one"), source("two")],
        NAMES,
        host.services,
      ),
    );

    expect(calls.unfollowed).toEqual([
      { name: "loop", file: "one.cpp" },
      { name: "setup", file: "one.cpp" },
    ]);
  });

  it("unfollows each name an assembler's file uses, since the compiler prints nothing for it", async () => {
    const host = services({ "start.cpp": { preprocessed: "" } });

    const calls = FrameworkCallsTest.callsOf(
      await FrameworkCalls.read(
        [source("start", "  bl setup\n  b Vendor_loop\n  b other\n")],
        NAMES,
        host.services,
      ),
    );

    expect(calls).toEqual({
      callers: [],
      unfollowed: [
        { name: "setup", file: "/work/start.cpp" },
        { name: "Vendor_loop", file: "/work/start.cpp" },
      ],
      defined: [],
    });
  });

  it("names the first file that cannot be preprocessed, in the database's order, since it may use any function (ADR-010)", async () => {
    const host = services({
      "main.cpp": preprocessed("main", "int main() { setup(); loop(); }"),
      "broken.cpp": { preprocessed: null, milliseconds: 20 },
      "later.cpp": { preprocessed: "#define SETUP setup\n" },
    });

    const reading = await FrameworkCalls.read(
      [source("main"), source("broken"), source("later")],
      NAMES,
      host.services,
    );

    expect(reading).toMatchObject({
      kind: "unread",
      source: { file: "/work/broken.cpp" },
      why: "its compiler fails on it",
    });
  });

  it("stops what still runs behind the first file that cannot be read, and starts no more", async () => {
    const behind = Array.from({ length: 9 }, (_, index) => `behind${index}`);
    const host = services({
      "main.cpp": preprocessed("main", "int main() { setup(); }"),
      "broken.cpp": { preprocessed: null },
      ...Object.fromEntries(
        behind.map((name) => [
          `${name}.cpp`,
          { preprocessed: null, neverEnds: true },
        ]),
      ),
    });

    const reading = await FrameworkCalls.read(
      ["main", "broken", ...behind].map((name) => source(name)),
      NAMES,
      host.services,
    );

    expect(reading).toMatchObject({
      kind: "unread",
      source: { file: "/work/broken.cpp" },
      why: "its compiler fails on it",
    });
    expect(host.stopped).toEqual(host.ran.slice(2));
    expect(host.ran).not.toContain("behind8.cpp");
  });

  it("waits for each file before one that cannot be read, since it may be the first", async () => {
    const host = services({
      "slow.cpp": { preprocessed: null, milliseconds: 30 },
      "broken.cpp": { preprocessed: "#define SETUP setup\n" },
    });

    const reading = await FrameworkCalls.read(
      [source("slow"), source("broken")],
      NAMES,
      host.services,
    );

    expect(reading).toMatchObject({
      kind: "unread",
      source: { file: "/work/slow.cpp" },
      why: "its compiler fails on it",
    });
    expect(host.stopped).not.toContain("slow.cpp");
  });

  it("runs the compiler 1.1 trusts for a file, never the one its command names", async () => {
    const host = services({
      "main.cpp": preprocessed("main", "int main() { setup(); }"),
    });
    const named = {
      ...source("main"),
      arguments: ["./tools/other-c++", "-c", "main.cpp"],
      driver: "/usr/bin/c++",
    };

    await FrameworkCalls.read([named], NAMES, host.services);

    expect(host.drivers).toEqual(["/usr/bin/c++"]);
  });

  it("names a file whose run prints something other than the file preprocessed", async () => {
    const host = services({
      "main.cpp": preprocessed("main", "int main() { setup(); }"),
      "macros.cpp": { preprocessed: "#define SETUP setup\n" },
    });

    expect(
      await FrameworkCalls.read(
        [source("main"), source("macros")],
        NAMES,
        host.services,
      ),
    ).toMatchObject({
      kind: "unread",
      source: { file: "/work/macros.cpp" },
      why: "what its compiler prints for it is not the file preprocessed",
    });
  });

  it("runs each file with the arguments 1.1 judged, and only them (ADR-010)", async () => {
    const host = services({
      "main.cpp": preprocessed("main", "int main() { setup(); }"),
    });
    const judged = { ...source("main"), args: ["-D", "JUDGED", "main.cpp"] };

    await FrameworkCalls.read([judged], NAMES, host.services);

    expect(host.args).toEqual([["-D", "JUDGED", "main.cpp"]]);
  });

  it("names the file when the build's compiler is not installed", async () => {
    const host = services(
      { "main.cpp": preprocessed("main", "int main() { setup(); }") },
      false,
    );

    expect(
      await FrameworkCalls.read([source("main")], NAMES, host.services),
    ).toMatchObject({
      kind: "unread",
      source: { file: "/work/main.cpp" },
      why: "its compiler is not available",
    });
    expect(host.ran).toEqual([]);
  });

  it("runs nothing for a program with no function, or a build with no file", async () => {
    const host = services({});

    expect(
      await FrameworkCalls.read([source("main")], new Set(), host.services),
    ).toEqual({ kind: "read", calls: FrameworkCalls.NONE, definitions: [] });
    expect(await FrameworkCalls.read([], NAMES, host.services)).toEqual({
      kind: "read",
      calls: FrameworkCalls.NONE,
      definitions: [],
    });
    expect(host.ran).toEqual([]);
  });
});
