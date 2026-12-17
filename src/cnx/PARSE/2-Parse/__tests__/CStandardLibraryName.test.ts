import { describe, expect, it } from "vitest";
import CStandardLibraryName from "../CStandardLibraryName";

// cspell:ignore thrd wcstoimax inttypes

describe("CStandardLibraryName", () => {
  it.each([
    ["printf", "stdio.h"],
    ["errno", "errno.h"],
    ["thrd_create", "threads.h"],
    ["wcstoimax", "inttypes.h"],
  ])("names the header that declares %s", (name, header) => {
    expect(CStandardLibraryName.headerOf(name)).toBe(header);
  });

  it.each([
    ["a POSIX function", "stat"],
    ["a macro", "EOF"],
    ["a type", "size_t"],
    ["a name of no library", "blink"],
  ])("names no header for %s", (_, name) => {
    expect(CStandardLibraryName.headerOf(name)).toBeNull();
  });
});
