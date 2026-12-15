/**
 * A compiler a compile database names by its bare name, and that is not on
 * the PATH, is looked for in the folders build tools install compilers into.
 * Every case reads an in-memory tree under a home folder the test names, so
 * none reads this machine's own tool folders.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { posix } from "node:path";
import ToolchainFolders from "../ToolchainFolders";
import ToolchainDetector from "../ToolchainDetector";
import TestFileSystem from "../../../../types/__testUtils__/TestFileSystem";
import type IFileSystem from "../../../../types/IFileSystem";
import type IToolchainSearch from "../types/IToolchainSearch";

vi.mock("node:child_process", () => ({
  execFileSync: vi.fn(() => {
    throw new Error("not run");
  }),
  spawnSync: vi.fn(),
}));

const HOME = "/home/user";

/** A search from `HOME` on Linux, with `variables` set */
function linux(variables: Record<string, string> = {}): IToolchainSearch {
  return { home: HOME, variables, platform: "linux" };
}

/**
 * A filesystem holding exactly these executables, and the folders above
 * them: `readdir` lists a folder's children, and is never asked about a file
 */
function tree(...executables: string[]): IFileSystem {
  const folders = new Map<string, Set<string>>();
  for (const file of executables) {
    let child = file;
    let parent = posix.dirname(child);
    while (child !== parent) {
      const children = folders.get(parent) ?? new Set<string>();
      children.add(posix.basename(child));
      folders.set(parent, children);
      child = parent;
      parent = posix.dirname(child);
    }
  }
  const files = new Set(executables);
  return TestFileSystem.with({
    isDirectory: (path) => folders.has(path),
    isExecutable: (path) => files.has(path),
    exists: (path) => files.has(path) || folders.has(path),
    readdir: (path) => {
      const children = folders.get(path);
      if (children === undefined) throw new Error(`not a folder: ${path}`);
      return [...children];
    },
  });
}

const PIO_S3 = `${HOME}/.platformio/packages/toolchain-xtensa-esp32s3/bin/xtensa-esp32s3-elf-g++`;

describe("ToolchainFolders.find", () => {
  it("finds a compiler in a PlatformIO package", () => {
    expect(
      ToolchainFolders.find("xtensa-esp32s3-elf-g++", tree(PIO_S3), linux()),
    ).toEqual([{ path: PIO_S3, tool: "PlatformIO" }]);
  });

  it("finds nothing where no tool folder holds the name", () => {
    expect(
      ToolchainFolders.find("arm-none-eabi-gcc", tree(PIO_S3), linux()),
    ).toEqual([]);
  });

  it.each([
    [
      "PlatformIO, moved by PLATFORMIO_CORE_DIR",
      { PLATFORMIO_CORE_DIR: "/opt/pio" },
      "linux",
      "/opt/pio/packages/toolchain-gccarmnoneeabi/bin/arm-none-eabi-gcc",
      "PlatformIO",
    ],
    [
      "the Arduino tools on Linux",
      {},
      "linux",
      `${HOME}/.arduino15/packages/arduino/tools/arm-none-eabi-gcc/7-2017q4/bin/arm-none-eabi-gcc`,
      "Arduino",
    ],
    [
      "the Arduino tools on macOS",
      {},
      "darwin",
      `${HOME}/Library/Arduino15/packages/arduino/tools/arm-none-eabi-gcc/7-2017q4/bin/arm-none-eabi-gcc`,
      "Arduino",
    ],
    [
      "the Arduino tools on Windows",
      { LOCALAPPDATA: "/c/Users/user/AppData/Local" },
      "win32",
      "/c/Users/user/AppData/Local/Arduino15/packages/arduino/tools/arm-none-eabi-gcc/7-2017q4/bin/arm-none-eabi-gcc",
      "Arduino",
    ],
    [
      "the Arduino tools, moved by ARDUINO_DIRECTORIES_DATA",
      { ARDUINO_DIRECTORIES_DATA: "/data/arduino" },
      "linux",
      "/data/arduino/packages/arduino/tools/arm-none-eabi-gcc/7-2017q4/bin/arm-none-eabi-gcc",
      "Arduino",
    ],
    [
      "ESP-IDF",
      {},
      "linux",
      `${HOME}/.espressif/tools/xtensa-esp-elf/esp-13.2.0/xtensa-esp-elf/bin/arm-none-eabi-gcc`,
      "ESP-IDF",
    ],
    [
      "ESP-IDF, moved by IDF_TOOLS_PATH",
      { IDF_TOOLS_PATH: "/opt/idf" },
      "linux",
      "/opt/idf/tools/xtensa-esp-elf/esp-13.2.0/xtensa-esp-elf/bin/arm-none-eabi-gcc",
      "ESP-IDF",
    ],
  ])("finds it in %s", (_where, variables, platform, path, tool) => {
    expect(
      ToolchainFolders.find("arm-none-eabi-gcc", tree(path), {
        home: HOME,
        variables,
        platform,
      }),
    ).toEqual([{ path, tool }]);
  });

  it("lists every package that holds the name, in a fixed order", () => {
    const teensy = `${HOME}/.platformio/packages/toolchain-gccarmnoneeabi-teensy/bin/arm-none-eabi-gcc`;
    const plain = `${HOME}/.platformio/packages/toolchain-gccarmnoneeabi/bin/arm-none-eabi-gcc`;
    expect(
      ToolchainFolders.find("arm-none-eabi-gcc", tree(teensy, plain), linux()),
    ).toEqual([
      { path: plain, tool: "PlatformIO" },
      { path: teensy, tool: "PlatformIO" },
    ]);
  });

  it("names the command that writes a database where cnx reads one", () => {
    expect(ToolchainFolders.databaseCommand("PlatformIO")).toBe(
      "pio run -t compiledb",
    );
    // Arduino and ESP-IDF write theirs into a build folder, not the root
    expect(ToolchainFolders.databaseCommand("Arduino")).toBeNull();
    expect(ToolchainFolders.databaseCommand("ESP-IDF")).toBeNull();
  });

  it("names the folders it searches", () => {
    expect(ToolchainFolders.described()).toBe(
      "PlatformIO's, Arduino's or ESP-IDF's toolchain folders",
    );
  });
});

describe("ToolchainDetector.locate", () => {
  const originalPath = process.env.PATH;

  beforeEach(() => {
    process.env.PATH = "/usr/bin";
  });

  afterEach(() => {
    process.env.PATH = originalPath;
  });

  it("takes the PATH's compiler before a tool folder's", () => {
    const fs = tree("/usr/bin/xtensa-esp32s3-elf-g++", PIO_S3);
    expect(
      ToolchainDetector.locate("xtensa-esp32s3-elf-g++", fs, linux()),
    ).toEqual({ path: "/usr/bin/xtensa-esp32s3-elf-g++", inFolders: [] });
  });

  it("takes the one tool folder's compiler when the PATH has none", () => {
    expect(
      ToolchainDetector.locate("xtensa-esp32s3-elf-g++", tree(PIO_S3), linux()),
    ).toEqual({
      path: PIO_S3,
      inFolders: [{ path: PIO_S3, tool: "PlatformIO" }],
    });
    expect(
      ToolchainDetector.fromPath(
        "xtensa-esp32s3-elf-g++",
        tree(PIO_S3),
        linux(),
      )?.cc,
    ).toBe(PIO_S3);
  });

  it("chooses none when more than one tool folder holds it", () => {
    const pio = `${HOME}/.platformio/packages/toolchain-gccarmnoneeabi/bin/arm-none-eabi-gcc`;
    const idf = `${HOME}/.espressif/tools/arm/13/arm/bin/arm-none-eabi-gcc`;
    const fs = tree(pio, idf);
    expect(ToolchainDetector.locate("arm-none-eabi-gcc", fs, linux())).toEqual({
      path: null,
      inFolders: [
        { path: pio, tool: "PlatformIO" },
        { path: idf, tool: "ESP-IDF" },
      ],
    });
    expect(
      ToolchainDetector.fromPath("arm-none-eabi-gcc", fs, linux()),
    ).toBeNull();
  });

  it("looks in no folder for a compiler named by its path", () => {
    expect(
      ToolchainDetector.locate("/opt/bin/avr-gcc", tree(PIO_S3), linux()),
    ).toEqual({ path: null, inFolders: [] });
  });
});
