/**
 * #1668 (T4): which GCC compiles for a target, read from the real catalog
 * rows, so a catalog change that moves a row's toolchain shows up here.
 */
import { describe, expect, it } from "vitest";
import TargetToolchain from "../../../../cnx/utils/TargetToolchain";
import TargetCatalogFile from "../../../TargetCatalogFile";
import type ITargetDescription from "../../../../cnx/types/ITargetDescription";
import NodeFileSystem from "../../../../cnx/PARSE/1-Discover/NodeFileSystem";

function row(name: string): ITargetDescription {
  const description = TargetCatalogFile.targets(NodeFileSystem.instance).get(
    name,
  );
  expect(description).toBeDefined();
  return description!;
}

describe("TargetToolchain.gccFor", () => {
  it.each([
    ["cortex-m4", ["-mthumb", "-mcpu=cortex-m4"]],
    ["cortex-m7", ["-mthumb", "-mcpu=cortex-m7"]],
    ["cortex-m0+", ["-mthumb", "-mcpu=cortex-m0plus"]],
    ["cortex-m23", ["-mthumb", "-mcpu=cortex-m23"]],
    ["teensy41", ["-mthumb", "-mcpu=cortex-m7"]],
  ])(
    "compiles %s with the ARM cross GCC and the CMSIS intrinsics",
    (name, archFlags) => {
      expect(TargetToolchain.gccFor(row(name), false)).toEqual({
        driverPrefix: "arm-none-eabi-",
        archFlags,
        cmsisCore: true,
      });
    },
  );

  it.each(["atmega328p", "avr", "arduino-uno"])(
    "compiles %s with avr-gcc for the ATmega328P",
    (name) => {
      expect(TargetToolchain.gccFor(row(name), false)).toEqual({
        driverPrefix: "avr-",
        archFlags: ["-mmcu=atmega328p"],
        cmsisCore: false,
      });
    },
  );

  // Which row `host` denotes is the runner's fact, and on a machine the
  // catalog has no row for there is no host row; the toolchain question is
  // the row plus the Boolean, so this names one fixed row, not `host`.
  it("compiles a build machine's row with that machine's own gcc", () => {
    expect(TargetToolchain.gccFor(row("linux-x86_64"), true)).toEqual({
      driverPrefix: "",
      archFlags: [],
      cmsisCore: false,
    });
  });

  // ADR-049: only the row `host` names here is the build machine. Another
  // machine's row names a triple but no cpu, so it has no cross toolchain
  it.each(["linux-x86_64", "linux-aarch64"])(
    "gives %s no toolchain when it is not this machine",
    (name) => {
      expect(TargetToolchain.gccFor(row(name), false)).toBe(
        `target '${name}' names no toolchain`,
      );
    },
  );

  it("says why a row that names no toolchain has none", () => {
    expect(TargetToolchain.gccFor(row("esp32"), false)).toBe(
      "target 'esp32' names no toolchain",
    );
  });

  it("says why an architecture with no GCC driver here has none", () => {
    const riscv: ITargetDescription = {
      ...row("cortex-m4"),
      name: "riscv-part",
      toolchain_triple: "riscv32-unknown-elf",
      toolchain_cpu: "rv32imac",
    };
    expect(TargetToolchain.gccFor(riscv, false)).toBe(
      "no GCC toolchain for 'riscv32-unknown-elf' (target 'riscv-part'; see #1761)",
    );
  });
});
