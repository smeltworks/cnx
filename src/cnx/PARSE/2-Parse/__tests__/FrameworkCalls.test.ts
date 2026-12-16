import { describe, expect, it } from "vitest";

import type ICompileSource from "../../1-Discover/types/ICompileSource";
import FrameworkCalls from "../FrameworkCalls";
import FrameworkFlows from "../FrameworkFlows";
import type IHeaderPreprocessor from "../preprocessor/types/IHeaderPreprocessor";
import type IHeaderServices from "../types/IHeaderServices";

/** What a file preprocesses to: its text, null for a failed run, and how long the run takes */
interface IUnit {
  readonly preprocessed: string | null;
  readonly milliseconds?: number;
}

/** A compiled file `name`.cpp, its text `text` */
function source(name: string, text = "", ...flags: string[]): ICompileSource {
  return {
    file: `/work/${name}.cpp`,
    directory: "/work",
    arguments: ["c++", ...flags, "-c", `${name}.cpp`],
    line: 1,
    text,
    driver: "c++",
  };
}

/** The host's services, its compiler running each file as `units` says, or no compiler */
function services(
  units: Record<string, IUnit>,
  available = true,
): {
  services: IHeaderServices;
  ran: string[];
  drivers: string[];
  keys: (readonly unknown[])[];
} {
  const ran: string[] = [];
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
      keys.push(unit.key);
      const known = units[file];
      return new Promise((resolve) =>
        setTimeout(
          () =>
            resolve(
              known.preprocessed === null ? null : read(known.preprocessed),
            ),
          known.milliseconds ?? 0,
        ),
      );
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
    drivers,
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

    const calls = await FrameworkCalls.read(
      [source("first"), source("second")],
      NAMES,
      host.services,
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

    const calls = await FrameworkCalls.read(
      [source("broom")],
      new Set(["finish"]),
      host.services,
    );

    expect(
      FrameworkFlows.calls(calls.callers[0].body).map((call) => call.callee),
    ).toEqual(["Broom__finish"]);
  });

  it("merges what every file unfollows, each name once, in order", async () => {
    const host = services({
      "one.cpp": preprocessed("one", "void x(void) { hook(setup, loop); }"),
      "two.cpp": preprocessed("two", "void y(void) { hook(loop); }"),
    });

    const calls = await FrameworkCalls.read(
      [source("one"), source("two")],
      NAMES,
      host.services,
    );

    expect(calls.unfollowed).toEqual(["loop", "setup"]);
  });

  it("unfollows each name an assembler's file uses, since the compiler prints nothing for it", async () => {
    const host = services({ "start.cpp": { preprocessed: "" } });

    const calls = await FrameworkCalls.read(
      [source("start", "  bl setup\n  b Vendor_loop\n  b other\n")],
      NAMES,
      host.services,
    );

    expect(calls).toEqual({
      callers: [],
      unfollowed: ["setup", "Vendor_loop"],
    });
  });

  it("says nothing when any file cannot be preprocessed, since that file may use any function", async () => {
    const host = services({
      "main.cpp": preprocessed("main", "int main() { setup(); loop(); }"),
      "broken.cpp": { preprocessed: null },
    });

    expect(
      await FrameworkCalls.read(
        [source("main"), source("broken")],
        NAMES,
        host.services,
      ),
    ).toBe(FrameworkCalls.NONE);
  });

  it("says nothing when a file cannot be read, and runs nothing for it", async () => {
    const host = services({
      "main.cpp": preprocessed("main", "int main() { setup(); }"),
    });
    const gone = { ...source("gone"), text: null };

    expect(
      await FrameworkCalls.read([source("main"), gone], NAMES, host.services),
    ).toBe(FrameworkCalls.NONE);
    expect(host.ran).not.toContain("gone.cpp");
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

  it("says nothing when the build compiles a file with a compiler it does not trust, and runs nothing for it", async () => {
    const host = services({
      "main.cpp": preprocessed("main", "int main() { setup(); }"),
    });
    const other = { ...source("other"), driver: null };

    expect(
      await FrameworkCalls.read([source("main"), other], NAMES, host.services),
    ).toBe(FrameworkCalls.NONE);
    expect(host.ran).not.toContain("other.cpp");
  });

  it("says nothing when a run prints something else than the file", async () => {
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
    ).toBe(FrameworkCalls.NONE);
  });

  it("says nothing when a file's command hides what it reads", async () => {
    const host = services({
      "main.cpp": preprocessed("main", "int main() { setup(); }"),
    });

    expect(
      await FrameworkCalls.read(
        [source("main", "", "@flags.rsp")],
        NAMES,
        host.services,
      ),
    ).toBe(FrameworkCalls.NONE);
    expect(host.ran).toEqual([]);
  });

  it("says nothing when the build's compiler is not installed", async () => {
    const host = services(
      { "main.cpp": preprocessed("main", "int main() { setup(); }") },
      false,
    );

    expect(
      await FrameworkCalls.read([source("main")], NAMES, host.services),
    ).toBe(FrameworkCalls.NONE);
  });

  it("runs nothing for a program with no function, or a build with no file", async () => {
    const host = services({});

    expect(
      await FrameworkCalls.read([source("main")], new Set(), host.services),
    ).toBe(FrameworkCalls.NONE);
    expect(await FrameworkCalls.read([], NAMES, host.services)).toBe(
      FrameworkCalls.NONE,
    );
    expect(host.ran).toEqual([]);
  });
});
