/**
 * Unit tests for CompilerEnvironment: the environment in which GCC reads the
 * project's own files.
 */
import { describe, expect, it } from "vitest";

import CompilerEnvironment from "../utils/CompilerEnvironment";

describe("CompilerEnvironment.variables", () => {
  const from = {
    CPATH: "/a/developer/headers",
    C_INCLUDE_PATH: "/a/developer/c",
    CPLUS_INCLUDE_PATH: "/a/developer/cpp",
    HOME: "/a/home",
    LANG: "de_DE.UTF-8",
    LC_ALL: "de_DE.UTF-8",
  };

  it("has GCC speak English, and search no folder that a developer names", () => {
    expect(CompilerEnvironment.variables(from)).toEqual({
      HOME: "/a/home",
      LANG: "de_DE.UTF-8",
      LC_ALL: "C",
    });
  });

  it("leaves the environment that it is made of as it was", () => {
    CompilerEnvironment.variables(from);
    expect(from.LC_ALL).toBe("de_DE.UTF-8");
    expect(from.CPATH).toBe("/a/developer/headers");
  });

  it("is made of this process's environment when it is given none", () => {
    expect(CompilerEnvironment.variables()).toEqual({
      ...Object.fromEntries(
        Object.entries(process.env).filter(
          ([name]) => !CompilerEnvironment.SEARCHED.includes(name),
        ),
      ),
      LC_ALL: "C",
    });
  });
});
