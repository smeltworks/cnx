/**
 * One table says which standard generated code is written to. A shell script
 * cannot read it, so this holds the script to it.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import LANGUAGE_STANDARDS from "../utils/LANGUAGE_STANDARDS";
import SourceModule from "../utils/SourceModule";

describe("LANGUAGE_STANDARDS", () => {
  it("is what static-analysis.sh passes to cppcheck", () => {
    const script = readFileSync(
      join(SourceModule.rootDir, "scripts/static-analysis.sh"),
      "utf-8",
    );
    expect([...script.matchAll(/--std=[\w+]+/g)].map(String)).toEqual([
      `--std=${LANGUAGE_STANDARDS.c}`,
    ]);
  });
});
