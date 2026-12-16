/**
 * ADR-010: which file a compiler name is, decided once in 1.1, and whether
 * it sits where a compile database's compiler may run from
 */

import { describe, it, expect } from "vitest";
import CompilerLocation from "../CompilerLocation";
import ToolchainTree from "../__testUtils__/ToolchainTree";
import type IFileSystem from "../../../types/IFileSystem";

const PIO_S3 = `${ToolchainTree.HOME}/.platformio/packages/toolchain-xtensa-esp32s3/bin/xtensa-esp32s3-elf-g++`;
const ON_PATH = { PATH: "/usr/bin" };

/** Where `name`, spelled in `/proj`, is on `fs`, with `environment` */
function locate(
  name: string,
  fs: IFileSystem,
  environment: Record<string, string> = ON_PATH,
) {
  return CompilerLocation.of(
    name,
    "/proj",
    environment,
    fs,
    ToolchainTree.linux(),
  );
}

describe("CompilerLocation.of", () => {
  it("takes the PATH's compiler before a tool folder's", () => {
    const fs = ToolchainTree.of("/usr/bin/xtensa-esp32s3-elf-g++", PIO_S3);
    expect(locate("xtensa-esp32s3-elf-g++", fs)).toEqual({
      kind: "found",
      path: "/usr/bin/xtensa-esp32s3-elf-g++",
    });
  });

  it("takes the one tool folder's compiler when the PATH has none", () => {
    expect(locate("xtensa-esp32s3-elf-g++", ToolchainTree.of(PIO_S3))).toEqual({
      kind: "found",
      path: PIO_S3,
    });
  });

  it("chooses none when more than one tool folder holds it", () => {
    const pio = `${ToolchainTree.HOME}/.platformio/packages/toolchain-gccarmnoneeabi/bin/arm-none-eabi-gcc`;
    const idf = `${ToolchainTree.HOME}/.espressif/tools/arm/13/arm/bin/arm-none-eabi-gcc`;
    expect(locate("arm-none-eabi-gcc", ToolchainTree.of(pio, idf))).toEqual({
      kind: "unchosen",
      candidates: [
        { path: pio, tool: "PlatformIO" },
        { path: idf, tool: "ESP-IDF" },
      ],
    });
  });

  it("looks in no folder for a compiler named by its path", () => {
    expect(locate("/opt/bin/avr-gcc", ToolchainTree.of(PIO_S3))).toEqual({
      kind: "missing",
    });
  });

  it("takes a path from the directory it is spelled in, not the run's", () => {
    expect(locate("./tools/cc", ToolchainTree.of("/proj/tools/cc"))).toEqual({
      kind: "found",
      path: "/proj/tools/cc",
    });
  });

  it("searches no PATH directory that names wherever the run starts", () => {
    const fs = ToolchainTree.of("/proj/cc", "/proj/bin/cc");
    for (const PATH of ["", ":", ".", "bin", "./bin", ":bin:."]) {
      expect(locate("cc", fs, { PATH })).toEqual({ kind: "missing" });
    }
  });

  it("reads Path when PATH is unset", () => {
    expect(
      locate("cc", ToolchainTree.of("/usr/bin/cc"), { Path: "/usr/bin" }),
    ).toEqual({ kind: "found", path: "/usr/bin/cc" });
  });

  it("finds nothing for an empty name", () => {
    expect(locate("", ToolchainTree.of("/usr/bin/cc"))).toEqual({
      kind: "missing",
    });
  });
});

describe("CompilerLocation.isInKnownFolder", () => {
  /** Whether `path` is in a known folder on `fs`, with `/usr/bin` on PATH */
  function known(path: string, fs: IFileSystem): boolean {
    return CompilerLocation.isInKnownFolder(
      path,
      ON_PATH,
      fs,
      ToolchainTree.linux(),
    );
  }

  it("is a PATH directory's file", () => {
    expect(known("/usr/bin/cc", ToolchainTree.of("/usr/bin/cc"))).toBe(true);
  });

  it("is a build tool's toolchain folder's file", () => {
    expect(known(PIO_S3, ToolchainTree.of(PIO_S3))).toBe(true);
  });

  it("is not a file anywhere else", () => {
    expect(known("/proj/tools/cc", ToolchainTree.of("/proj/tools/cc"))).toBe(
      false,
    );
  });

  it("is a file in a folder that is a PATH directory however it is reached", () => {
    const fs = ToolchainTree.linked(
      { "/bin": "/usr/bin", "/usr/bin": "/usr/bin" },
      "/bin/cc",
      "/usr/bin/cc",
    );
    expect(known("/bin/cc", fs)).toBe(true);
  });

  it("is judged where it sits, not where a link in its folder leads", () => {
    const fs = ToolchainTree.linked(
      { "/proj/tools/cc": "/usr/bin/cc" },
      "/proj/tools/cc",
      "/usr/bin/cc",
    );
    expect(known("/proj/tools/cc", fs)).toBe(false);
  });
});
