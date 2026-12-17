/**
 * A compiler a compile database names by its bare name, and that is not on
 * the PATH, is looked for in the folders build tools install compilers into.
 * Every case reads an in-memory tree under a home folder the test names, so
 * none reads this machine's own tool folders.
 */

import { describe, it, expect } from "vitest";
import ToolchainFolders from "../ToolchainFolders";
import ToolchainTree from "../__testUtils__/ToolchainTree";
import ToolchainFolderLayouts from "../../../utils/ToolchainFolderLayouts";

const PIO_S3 = `${ToolchainTree.HOME}/.platformio/packages/toolchain-xtensa-esp32s3/bin/xtensa-esp32s3-elf-g++`;

describe("ToolchainFolders.find", () => {
  it("finds a compiler in a PlatformIO package", () => {
    expect(
      ToolchainFolders.find(
        "xtensa-esp32s3-elf-g++",
        ToolchainTree.of(PIO_S3),
        ToolchainTree.linux(),
      ),
    ).toEqual([{ path: PIO_S3, tool: "PlatformIO" }]);
  });

  it("finds nothing where no tool folder holds the name", () => {
    expect(
      ToolchainFolders.find(
        "arm-none-eabi-gcc",
        ToolchainTree.of(PIO_S3),
        ToolchainTree.linux(),
      ),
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
      `${ToolchainTree.HOME}/.arduino15/packages/arduino/tools/arm-none-eabi-gcc/7-2017q4/bin/arm-none-eabi-gcc`,
      "Arduino",
    ],
    [
      "the Arduino tools on macOS",
      {},
      "darwin",
      `${ToolchainTree.HOME}/Library/Arduino15/packages/arduino/tools/arm-none-eabi-gcc/7-2017q4/bin/arm-none-eabi-gcc`,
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
      `${ToolchainTree.HOME}/.espressif/tools/xtensa-esp-elf/esp-13.2.0/xtensa-esp-elf/bin/arm-none-eabi-gcc`,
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
      ToolchainFolders.find("arm-none-eabi-gcc", ToolchainTree.of(path), {
        home: ToolchainTree.HOME,
        variables,
        platform,
      }),
    ).toEqual([{ path, tool }]);
  });

  it("lists every package that holds the name, in a fixed order", () => {
    const teensy = `${ToolchainTree.HOME}/.platformio/packages/toolchain-gccarmnoneeabi-teensy/bin/arm-none-eabi-gcc`;
    const plain = `${ToolchainTree.HOME}/.platformio/packages/toolchain-gccarmnoneeabi/bin/arm-none-eabi-gcc`;
    expect(
      ToolchainFolders.find(
        "arm-none-eabi-gcc",
        ToolchainTree.of(teensy, plain),
        ToolchainTree.linux(),
      ),
    ).toEqual([
      { path: plain, tool: "PlatformIO" },
      { path: teensy, tool: "PlatformIO" },
    ]);
  });

  it("names the command that writes a database where cnx reads one", () => {
    expect(ToolchainFolderLayouts.databaseCommand("PlatformIO")).toBe(
      "pio run -t compiledb",
    );
    // Arduino and ESP-IDF write theirs into a build folder, not the root
    expect(ToolchainFolderLayouts.databaseCommand("Arduino")).toBeNull();
    expect(ToolchainFolderLayouts.databaseCommand("ESP-IDF")).toBeNull();
  });

  it("names the folders it searches", () => {
    expect(ToolchainFolderLayouts.described()).toBe(
      "PlatformIO's, Arduino's or ESP-IDF's toolchain folders",
    );
  });
});
