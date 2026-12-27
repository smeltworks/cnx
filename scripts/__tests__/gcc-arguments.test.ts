/** Unit tests for GccArguments: how a test's generated files are compiled. */

import GccArguments from "../utils/GccArguments";

const HOST = { driverPrefix: "", archFlags: [], cmsisCore: false };
const AVR = {
  driverPrefix: "avr-",
  archFlags: ["-mmcu=atmega328p"],
  cmsisCore: false,
};
const ARM = { driverPrefix: "arm-none-eabi-", archFlags: [], cmsisCore: true };
const NULL_POINTER = "-Wzero-as-null-pointer-constant";

describe("GccArguments", () => {
  it.each([
    [HOST, "c", "gcc"],
    [HOST, "cpp", "g++"],
    [AVR, "c", "avr-gcc"],
    [ARM, "cpp", "arm-none-eabi-g++"],
  ] as const)("has one compiler for %j and %s", (toolchain, mode, name) => {
    expect(GccArguments.compiler(toolchain, mode)).toBe(name);
  });

  it.each([
    ["c", "-std=c99"],
    ["cpp", "-std=c++14"],
  ] as const)("has one standard for %s", (mode, standard) => {
    expect(GccArguments.compile(HOST, mode, false)).toContain(standard);
  });

  it("makes every warning an error, on every target", () => {
    expect(GccArguments.compile(AVR, "c", false)).toEqual([
      "-mmcu=atmega328p",
      "-std=c99",
      "-Werror",
    ]);
  });

  it("optimizes a strict test, or later warnings could not fire (#1143)", () => {
    expect(GccArguments.compile(HOST, "c", true)).toEqual([
      "-O3",
      "-std=c99",
      "-Wall",
      "-Wextra",
      "-Werror",
    ]);
  });

  // #1610, and #2327 for AVR
  it.each([
    ["host C++", HOST, "cpp", true],
    ["Cortex-M C++", ARM, "cpp", true],
    ["C, where the option does not exist", HOST, "c", false],
    ["avr-g++ 7.3, which misfires", AVR, "cpp", false],
  ] as const)(
    "asks about a literal 0 as a null pointer: %s",
    (_, toolchain, mode, isAsked) => {
      expect(
        GccArguments.compile(toolchain, mode, false).includes(NULL_POINTER),
      ).toBe(isAsked);
    },
  );
});
