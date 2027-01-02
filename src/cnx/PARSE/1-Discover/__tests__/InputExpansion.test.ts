/**
 * Unit tests for InputExpansion: what kind of file a run's entry is
 */

import { describe, it, expect } from "vitest";
import InputExpansion from "../InputExpansion";

describe("InputExpansion", () => {
  describe("isCppEntryPoint", () => {
    it("returns true for .c files", () => {
      expect(InputExpansion.isCppEntryPoint("/path/to/main.c")).toBe(true);
    });

    it("returns true for .cpp files", () => {
      expect(InputExpansion.isCppEntryPoint("/path/to/main.cpp")).toBe(true);
    });

    it("returns true for .cc files", () => {
      expect(InputExpansion.isCppEntryPoint("/path/to/main.cc")).toBe(true);
    });

    it("returns true for .cxx files", () => {
      expect(InputExpansion.isCppEntryPoint("/path/to/main.cxx")).toBe(true);
    });

    it("returns true for .c++ files", () => {
      expect(InputExpansion.isCppEntryPoint("/path/to/main.c++")).toBe(true);
    });

    it("returns false for .cnx files", () => {
      expect(InputExpansion.isCppEntryPoint("/path/to/file.cnx")).toBe(false);
    });
  });
});
