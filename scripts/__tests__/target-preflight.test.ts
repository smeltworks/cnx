/**
 * Unit tests for TargetPreflight: a machine without a target's compiler is told
 * so, and how to install it. Stand-ins play the compilers.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import NodeFileSystem from "../../src/cnx/PARSE/1-Discover/NodeFileSystem";
import TargetMatrix from "../TargetMatrix";
import TargetPreflight from "../TargetPreflight";
import StandIns from "./StandIns";

const matrix = new TargetMatrix(NodeFileSystem.instance);

describe("TargetPreflight", () => {
  let dir: string;

  function install(...drivers: readonly string[]): void {
    for (const driver of drivers) {
      for (const name of ["gcc", "g++"]) {
        StandIns.program(dir, `${driver}${name}`, "exit 0");
      }
    }
  }

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-target-preflight-"));
    // Only what a test installs is there
    vi.stubEnv("PATH", dir);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  });

  it("finds no problem where every target's compiler works", () => {
    install("", "arm-none-eabi-", "avr-");
    expect(TargetPreflight.problem(matrix)).toBeNull();
  });

  it("names a target whose compiler is missing, and the command that installs it", () => {
    install("", "arm-none-eabi-");
    const lines = TargetPreflight.problem(matrix)!.split("\n");
    expect(lines[0]).toBe("the target matrix cannot compile for every target:");
    expect(lines).toContainEqual(
      expect.stringMatching(/^ {2}atmega328p \(c\): .*avr-gcc ENOENT/),
    );
    expect(lines.at(-1)).toMatch(
      /^Install the cross toolchains: sudo apt-get install .*\bgcc-avr\b/,
    );
    expect(lines.join("\n")).not.toContain("cortex-m7");
  });
});
