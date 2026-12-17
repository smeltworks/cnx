/**
 * Unit tests for CompileCommandsReader.
 *
 * cnx must resolve external C/C++ headers exactly as the compiler will. Every
 * build system (CMake, PlatformIO, Meson, Zephyr, bear-wrapped Make) converges
 * on the same artifact — a `compile_commands.json` compilation database listing,
 * per translation unit, the compiler binary and its `-I` / `-D` flags. Reading
 * that database is how clangd/clang-tidy stay build-system-agnostic; cnx reads
 * it for the same reason. This is the pure parse layer (no filesystem): a DB
 * string in, `{ includePaths, defines, compiler }` out.
 */
import { describe, it, expect } from "vitest";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import CompileCommandsReader from "../CompileCommandsReader";
import NodeFileSystem from "../../NodeFileSystem";
import type ICompileCommandsResult from "../types/ICompileCommandsResult";
import type TCompileDatabase from "../types/TCompileDatabase";

/** What a usable database `json` says of the build */
function parsed(json: string, directory: string): ICompileCommandsResult {
  const read = CompileCommandsReader.read(json, directory);
  if (read.kind !== "read") {
    expect.unreachable(`a usable database, not ${JSON.stringify(read)}`);
  }
  return read.result;
}

/** Why `json` is not used, and where */
function refusal(json: string): Exclude<TCompileDatabase, { kind: "read" }> {
  const read = CompileCommandsReader.read(json, "/db");
  if (read.kind === "read") expect.unreachable("an unusable database");
  return read;
}

describe("CompileCommandsReader.read", () => {
  it("extracts include paths from -I arguments, resolving relative to the entry directory", () => {
    const db = JSON.stringify([
      {
        directory: "/project/build",
        file: "/project/src/main.cpp",
        arguments: [
          "xtensa-esp32s3-elf-g++",
          "-I/abs/include",
          "-I../rel/include",
          "-c",
          "/project/src/main.cpp",
        ],
      },
    ]);

    const result = parsed(db, "/db");

    // Absolute -I kept verbatim.
    expect(result.includePaths).toContain("/abs/include");
    // Relative -I resolved against the entry's `directory` (/project/build).
    expect(result.includePaths).toContain("/project/rel/include");
  });

  it("handles space-separated -I and -isystem forms", () => {
    const db = JSON.stringify([
      {
        directory: "/project",
        file: "/project/src/main.cpp",
        arguments: [
          "g++",
          "-I",
          "sep/include",
          "-isystem",
          "/opt/toolchain/include",
          "-isystem/attached/system",
          "-c",
          "main.cpp",
        ],
      },
    ]);

    const result = parsed(db, "/db");

    expect(result.includePaths).toContain("/project/sep/include"); // -I <path>
    expect(result.includePaths).toContain("/opt/toolchain/include"); // -isystem <path>
    expect(result.includePaths).toContain("/attached/system"); // -isystem<path>
  });

  it("extracts defines: KEY=VAL, bare KEY, and space-separated forms", () => {
    const db = JSON.stringify([
      {
        directory: "/project",
        file: "/project/src/main.cpp",
        arguments: [
          "g++",
          "-DARDUINO=10812",
          "-DCORE_DEBUG_LEVEL",
          "-D",
          "F_CPU=240000000L",
          "-c",
          "main.cpp",
        ],
      },
    ]);

    const result = parsed(db, "/db");

    expect(result.defines.ARDUINO).toBe("10812"); // -DKEY=VAL
    expect(result.defines.CORE_DEBUG_LEVEL).toBe(true); // bare -DKEY
    expect(result.defines.F_CPU).toBe("240000000L"); // -D KEY=VAL (separated)
  });

  it("parses the `command` string form with POSIX word-splitting", () => {
    // PlatformIO emits a `command` string (not `arguments`). Word-splitting must
    // match the shell the compiler was actually invoked through: real quotes are
    // syntax (consumed), backslash-escaped quotes are literal (kept), and spaces
    // inside quotes are preserved. The ARDUINO_BOARD case is the real gnarly one
    // — outer real quotes wrapping backslash-escaped inner quotes, with spaces.
    const db = JSON.stringify([
      {
        directory: "/project",
        file: "/project/src/main.cpp",
        command:
          "xtensa-esp32s3-elf-g++ -Iinclude -I/abs/inc -DARDUINO=10812 " +
          '-DARDUINO_BOARD="\\"Espressif ESP32-S3 (8 MB QD, No PSRAM)\\"" ' +
          "'-DSINGLE=a b' -c main.cpp",
      },
    ]);

    const result = parsed(db, "/db");

    expect(result.compiler).toBe("xtensa-esp32s3-elf-g++"); // argv[0]
    expect(result.includePaths).toContain("/project/include"); // -Iinclude, rel
    expect(result.includePaths).toContain("/abs/inc");
    expect(result.defines.ARDUINO).toBe("10812");
    // Escaped inner quotes kept, spaces preserved inside the real outer quotes.
    expect(result.defines.ARDUINO_BOARD).toBe(
      '"Espressif ESP32-S3 (8 MB QD, No PSRAM)"',
    );
    // Single-quoted operand: literal, spaces preserved, quotes consumed.
    expect(result.defines.SINGLE).toBe("a b");
  });

  it("matches shlex on double-quote escapes and escaped whitespace", () => {
    // Verified against `shlex.split`: inside "" only \" and \\ are escapes, so a
    // backslash is KEPT before other characters (e.g. $); \<space> outside quotes
    // is a literal space that joins one token.
    const command = String.raw`cc -DA="x\\y" -DB="p\$q" -DD="lit\z" -DE=v\ w -c f.c`;
    const db = JSON.stringify([{ directory: "/p", file: "/p/f.c", command }]);

    const result = parsed(db, "/db");

    expect(result.defines.A).toBe("x\\y"); // "\\" -> one literal backslash
    expect(result.defines.B).toBe("p\\$q"); // "\$" -> backslash kept
    expect(result.defines.D).toBe("lit\\z"); // "\z" -> backslash kept
    expect(result.defines.E).toBe("v w"); // v\ w -> single token "v w"
  });

  it("ignores trailing -I / -D flags that have no operand", () => {
    const dbI = JSON.stringify([
      { directory: "/p", file: "a.c", arguments: ["cc", "-I"] },
    ]);
    const dbD = JSON.stringify([
      { directory: "/p", file: "a.c", arguments: ["cc", "-D"] },
    ]);

    expect(parsed(dbI, "/db").includePaths).toEqual([]);
    expect(parsed(dbD, "/db").defines).toEqual({});
  });

  it("drops a trailing backslash without crashing", () => {
    const db = JSON.stringify([
      { directory: "/p", file: "/p/f.c", command: "cc -DA=1 -c f.c\\" },
    ]);

    const result = parsed(db, "/db");

    expect(result.defines.A).toBe("1");
    expect(result.compiler).toBe("cc");
  });

  it("refuses an entry with neither command nor arguments", () => {
    const db = JSON.stringify([{ directory: "/p", file: "/p/a.c" }]);

    expect(refusal(db)).toEqual({
      kind: "unusable",
      line: 1,
      column: 1,
      what: "entry 1 has no 'command' or 'arguments' naming its compiler",
    });
  });

  // #1542 ruling 10: the probe of a configured compiler measures
  // `__CHAR_UNSIGNED__`, which this flag -- not the compiler's machine
  // default -- decides. The flag must survive the parse in its own spelling:
  // it is carried to the probe's argv.
  it("collects the plain-char signedness flag, last write winning", () => {
    const db = JSON.stringify([
      {
        directory: "/p",
        file: "/p/a.c",
        command: "gcc -fsigned-char -c a.c",
      },
      {
        directory: "/p",
        file: "/p/b.c",
        arguments: ["gcc", "-funsigned-char", "-c", "b.c"],
      },
    ]);

    expect(parsed(db, "/db").charFlag).toBe("-funsigned-char");
  });

  it("keeps a later flag of one entry over an earlier one", () => {
    const db = JSON.stringify([
      {
        directory: "/p",
        file: "/p/a.c",
        command: "gcc -funsigned-char -fsigned-char -c a.c",
      },
    ]);

    expect(parsed(db, "/db").charFlag).toBe("-fsigned-char");
  });

  // GCC honors the LAST signedness option on a line, negated spellings
  // included (measured on this unsigned-by-default box: `-fno-unsigned-char`
  // removes `__CHAR_UNSIGNED__`, and so does `-funsigned-char` followed by
  // it). A missed negated spelling leaves the earlier one in force, and the
  // probe rejects a build whose actual signedness matches the target.
  it("normalizes a negated spelling to the option it selects", () => {
    const db = JSON.stringify([
      {
        directory: "/p",
        file: "/p/a.c",
        command: "gcc -fno-unsigned-char -c a.c",
      },
      {
        directory: "/p",
        file: "/p/b.c",
        command: "gcc -fno-signed-char -c b.c",
      },
    ]);

    // Last entry wins: -fno-signed-char selects unsigned.
    expect(parsed(db, "/db").charFlag).toBe("-funsigned-char");
    // And the first entry alone selects signed.
    const one = JSON.stringify([
      {
        directory: "/p",
        file: "/p/a.c",
        command: "gcc -fno-unsigned-char -c a.c",
      },
    ]);
    expect(parsed(one, "/db").charFlag).toBe("-fsigned-char");
  });

  it("a negated spelling overrides the positive one before it", () => {
    const db = JSON.stringify([
      {
        directory: "/p",
        file: "/p/a.c",
        command: "gcc -funsigned-char -fno-unsigned-char -c a.c",
      },
    ]);

    expect(parsed(db, "/db").charFlag).toBe("-fsigned-char");
  });

  // A build tool that puts its toolchain on the PATH can write one command's
  // compiler by its bare name and another's by the full path to it, as
  // PlatformIO's ESP32 databases do. The path is the compiler the build ran.
  it("reads a bare driver as the one path the database also spells it as", () => {
    const path =
      "/home/u/.platformio/packages/toolchain-xtensa-esp32s3/bin/xtensa-esp32s3-elf-g++";
    const db = JSON.stringify([
      {
        directory: "/p",
        file: "/p/Esp.cpp",
        command: "xtensa-esp32s3-elf-g++ -funsigned-char -c Esp.cpp",
      },
      { directory: "/p", file: "/p/main.cpp", command: `${path} -c main.cpp` },
    ]);

    const result = parsed(db, "/db");
    expect(result.compiler).toBe(path);
    // The bare-named command's flag is the path's: one driver, two spellings
    expect(result.charFlag).toBe("-funsigned-char");
  });

  it("leaves a bare driver as written when the database spells it as two paths", () => {
    const db = JSON.stringify([
      { directory: "/p", file: "/p/a.c", command: "arm-none-eabi-gcc -c a.c" },
      {
        directory: "/p",
        file: "/p/b.c",
        command: "/opt/a/bin/arm-none-eabi-gcc -c b.c",
      },
      {
        directory: "/p",
        file: "/p/c.c",
        command: "/opt/b/bin/arm-none-eabi-gcc -c c.c",
      },
    ]);

    expect(parsed(db, "/db").compiler).toBe("arm-none-eabi-gcc");
  });

  // A mixed-driver database (one build's C and C++ commands) runs the probe
  // with ONE driver -- the first entry's argv[0]. Binding the flag globally
  // lets a later command from another driver answer for it, so the probe
  // measures a flag the probing compiler never ran; each flag must stay
  // with the driver whose command supplied it.
  it("binds each flag to the driver of the command that supplied it", () => {
    const db = JSON.stringify([
      {
        directory: "/p",
        file: "/p/a.c",
        command: "gcc -funsigned-char -c a.c",
      },
      {
        directory: "/p",
        file: "/p/b.cpp",
        command: "g++ -fsigned-char -c b.cpp",
      },
    ]);

    const result = parsed(db, "/db");
    expect(result.compiler).toBe("gcc"); // the first entry with args wins
    // gcc's own command set unsigned; g++'s opposite flag is no answer for it.
    expect(result.charFlag).toBe("-funsigned-char");

    // Reversed: g++ is the selected driver and only its own flag counts,
    // so a later gcc flag cannot become the answer.
    const reversed = JSON.stringify([
      {
        directory: "/p",
        file: "/p/b.cpp",
        command: "g++ -fsigned-char -c b.cpp",
      },
      {
        directory: "/p",
        file: "/p/a.c",
        command: "gcc -funsigned-char -c a.c",
      },
    ]);

    const flipped = parsed(reversed, "/db");
    expect(flipped.compiler).toBe("g++");
    expect(flipped.charFlag).toBe("-fsigned-char");
  });
});

describe("CompileCommandsReader.load", () => {
  it("reads and parses a compile_commands.json file from disk", () => {
    const dir = mkdtempSync(join(tmpdir(), "cnx-cc-"));
    try {
      writeFileSync(
        join(dir, "compile_commands.json"),
        JSON.stringify([
          {
            directory: dir,
            file: "a.cpp",
            command: "g++ -I/x/inc -DFOO=1 -c a.cpp",
          },
        ]),
      );

      const result = CompileCommandsReader.load(
        join(dir, "compile_commands.json"),
        NodeFileSystem.instance,
      );

      if (result.kind !== "read") expect.unreachable("a read database");
      expect(result.result.includePaths).toContain("/x/inc");
      expect(result.result.defines.FOO).toBe("1");
      expect(result.result.compiler).toBe("g++");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("is absent for a missing file (the run's own search paths alone)", () => {
    expect(
      CompileCommandsReader.load(
        "/no/such/dir/compile_commands.json",
        NodeFileSystem.instance,
      ),
    ).toEqual({ kind: "absent" });
  });

  it("is unusable, where it goes wrong, for malformed JSON", () => {
    const dir = mkdtempSync(join(tmpdir(), "cnx-cc-"));
    try {
      writeFileSync(
        join(dir, "compile_commands.json"),
        '[\n  { "file": "a.c", "command": "cc -c a.c" },\n]\n',
      );
      expect(
        CompileCommandsReader.load(
          join(dir, "compile_commands.json"),
          NodeFileSystem.instance,
        ),
      ).toEqual({
        kind: "unusable",
        line: 2,
        column: 43,
        what: "a trailing comma before ']'",
      });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("CompileCommandsReader: an entry's directory", () => {
  const includesOf = (directory: string | undefined): string[] =>
    parsed(
      JSON.stringify([
        {
          ...(directory === undefined ? {} : { directory }),
          file: "core/main.cpp",
          arguments: ["g++", "-I", "core", "-c", "core/main.cpp"],
        },
      ]),
      "/db",
    ).includePaths;

  it("keeps an absolute directory", () => {
    expect(includesOf("/build")).toEqual(["/build/core"]);
  });

  it("reads a relative directory as relative to the database", () => {
    expect(includesOf(".")).toEqual(["/db/core"]);
    expect(includesOf("out")).toEqual(["/db/out/core"]);
  });

  it("reads a missing directory as the database's", () => {
    expect(includesOf(undefined)).toEqual(["/db/core"]);
  });

  it("loads a database relative to its own folder, not the process's", () => {
    const dir = mkdtempSync(join(tmpdir(), "cnx-compile-database-dir-"));
    try {
      const path = join(dir, "compile_commands.json");
      writeFileSync(
        path,
        JSON.stringify([
          {
            directory: ".",
            file: "core/main.cpp",
            command: "g++ -I core -c x",
          },
        ]),
      );
      expect(
        CompileCommandsReader.load(path, NodeFileSystem.instance),
      ).toMatchObject({
        kind: "read",
        result: { includePaths: [join(dir, "core")] },
      });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("CompileCommandsReader: each file the build compiles", () => {
  it("keeps each entry's file, directory and command, the file read from its directory", () => {
    const db = JSON.stringify([
      {
        directory: "build",
        file: "../core/main.cpp",
        arguments: ["c++", "-I", "core", "-c", "../core/main.cpp"],
      },
      {
        directory: "/abs",
        file: "/abs/task.c",
        command: "cc -c task.c",
      },
    ]);

    expect(parsed(db, "/project").commands).toEqual([
      {
        file: "/project/core/main.cpp",
        directory: "/project/build",
        arguments: ["c++", "-I", "core", "-c", "../core/main.cpp"],
        entry: 1,
        line: 1,
        column: 1,
      },
      {
        file: "/abs/task.c",
        directory: "/abs",
        arguments: ["cc", "-c", "task.c"],
        entry: 2,
        line: 1,
        column: 105,
      },
    ]);
  });

  it("names the driver as the one path the database spells it as", () => {
    const db = JSON.stringify([
      {
        directory: "/p",
        file: "a.c",
        arguments: ["/opt/bin/gcc", "-c", "a.c"],
      },
      { directory: "/p", file: "b.c", arguments: ["gcc", "-c", "b.c"] },
    ]);

    const commands = parsed(db, "/p").commands;

    expect(commands.map((command) => command.arguments[0])).toEqual([
      "/opt/bin/gcc",
      "/opt/bin/gcc",
    ]);
  });

  it.each([
    [
      "no file",
      { directory: "/p", arguments: ["gcc", "-c", "a.c"] },
      "has no 'file'",
    ],
    ["an empty file", { file: "", command: "gcc -c a.c" }, "has no 'file'"],
    [
      "no command",
      { directory: "/p", file: "b.c" },
      "has no 'command' or 'arguments' naming its compiler",
    ],
    [
      "empty arguments and no command",
      { file: "c.c", arguments: [] },
      "has no 'command' or 'arguments' naming its compiler",
    ],
    [
      "a blank command",
      { file: "c.c", command: "  " },
      "has no 'command' or 'arguments' naming its compiler",
    ],
    [
      "arguments that are not strings",
      { file: "c.c", arguments: ["gcc", 3] },
      "has 'arguments' that are not a list of strings",
    ],
    [
      "a command that is not a string",
      { file: "c.c", command: ["gcc"] },
      "has a 'command' that is not a string",
    ],
    [
      "a directory that is not a string",
      { file: "c.c", directory: 7, command: "gcc -c c.c" },
      "has a 'directory' that is not a string",
    ],
    ["an entry that is not an object", "gcc -c c.c", "is not an object"],
  ])("refuses an entry with %s, at its line", (_what, entry, reason) => {
    const good = { directory: "/p", file: "a.c", command: "gcc -c a.c" };
    const db = JSON.stringify([good, entry], null, 2);

    expect(refusal(db)).toEqual({
      kind: "unusable",
      // `[`, then the first entry's five lines: the second starts on the seventh
      line: 7,
      column: 2,
      what: `entry 2 ${reason}`,
    });
  });

  it("reads past a leading byte order mark, which RFC 8259 lets a reader ignore", () => {
    const db = `\uFEFF${JSON.stringify([{ file: "a.c", command: "gcc -DA=1 -c a.c" }])}`;

    expect(parsed(db, "/p").defines.A).toBe("1");
  });

  it("uses arguments over a command, as clang does, when both are given", () => {
    const db = JSON.stringify([
      { file: "a.c", arguments: ["gcc", "-DA", "-c", "a.c"], command: "x" },
    ]);

    expect(parsed(db, "/p").commands[0].arguments).toEqual([
      "gcc",
      "-DA",
      "-c",
      "a.c",
    ]);
  });
});
