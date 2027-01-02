/**
 * Where a run of one entry writes its source files, from the `output` its
 * config or command line names: one derivation for the run's own project and
 * for another project whose files the run generates (#2151).
 */
import { describe, expect, it } from "vitest";

import OutputPlace from "../OutputPlace";
import MockFileSystem from "./MockFileSystem";

describe("OutputPlace.of", () => {
  const ENTRY = "/proj/src/main.cnx";
  const fs = new MockFileSystem()
    .addFile(ENTRY, "")
    .addDirectory("/proj/named.c");

  it.each([
    {
      name: "no output: the entry's directory",
      output: "",
      place: { outDir: "/proj/src", explicitOutputFile: null },
    },
    {
      name: "a directory that is not there yet",
      output: "/proj/build",
      place: { outDir: "/proj/build", explicitOutputFile: null },
    },
    {
      name: "a path that ends in a slash",
      output: "/proj/out.c/",
      place: { outDir: "/proj/out.c/", explicitOutputFile: null },
    },
    {
      name: "a directory that is there, named as a source file is",
      output: "/proj/named.c",
      place: { outDir: "/proj/named.c", explicitOutputFile: null },
    },
    {
      name: "a C file: its directory, and the file for the entry",
      output: "/proj/build/firmware.c",
      place: {
        outDir: "/proj/build",
        explicitOutputFile: "/proj/build/firmware.c",
      },
    },
    {
      name: "a C++ file",
      output: "/proj/build/firmware.cpp",
      place: {
        outDir: "/proj/build",
        explicitOutputFile: "/proj/build/firmware.cpp",
      },
    },
  ])("$name", ({ output, place }) => {
    expect(OutputPlace.of(output, ENTRY, fs)).toEqual(place);
  });
});
