import { describe, expect, it } from "vitest";

import CompilerCounterpart from "../CompilerCounterpart";

describe("CompilerCounterpart.of", () => {
  it.each([
    ["gcc", "g++"],
    ["g++", "gcc"],
    ["clang", "clang++"],
    ["clang++", "clang"],
    ["cc", "c++"],
    ["c++", "cc"],
    ["xtensa-esp32s3-elf-g++", "xtensa-esp32s3-elf-gcc"],
    ["arm-none-eabi-gcc-13.2", "arm-none-eabi-g++-13.2"],
    ["/opt/avr/bin/avr-gcc.exe", "/opt/avr/bin/avr-g++.exe"],
    ["/usr/bin/x86_64-linux-gnu-g++-13", "/usr/bin/x86_64-linux-gnu-gcc-13"],
  ])("names %s's counterpart %s, in the same directory", (driver, expected) => {
    expect(CompilerCounterpart.of(driver)).toBe(expected);
  });

  it.each([["ccache"], ["/usr/bin/cpp"], ["icx"], ["gcc/bin/tool"]])(
    "is null for %s, whose name ends with no driver's word",
    (driver) => {
      expect(CompilerCounterpart.of(driver)).toBeNull();
    },
  );
});

describe("CompilerCounterpart.cxxOf", () => {
  it("is the C++ driver for a C one, and a C++ driver itself", () => {
    expect(CompilerCounterpart.cxxOf("/usr/bin/gcc")).toBe("/usr/bin/g++");
    expect(CompilerCounterpart.cxxOf("clang")).toBe("clang++");
    expect(CompilerCounterpart.cxxOf("avr-g++")).toBe("avr-g++");
    expect(CompilerCounterpart.cxxOf("ccache")).toBe("ccache");
  });
});
