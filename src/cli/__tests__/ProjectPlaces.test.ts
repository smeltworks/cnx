/**
 * #2151: where another project's own run, started at one of its files, writes
 * what it generates: that project's config, read as that run reads it.
 */
import { describe, expect, it } from "vitest";

import ProjectPlaces from "../ProjectPlaces";
import MockFileSystem from "./MockFileSystem";

describe("ProjectPlaces.of", () => {
  const ENTRY = "/lib/src/Lib.cnx";

  function library(config: Record<string, unknown> | null): MockFileSystem {
    const fs = new MockFileSystem().addFile(ENTRY, "");
    return config === null
      ? fs
      : fs.addFile("/lib/cnx.config.json", JSON.stringify(config));
  }

  it.each([
    {
      name: "a directory for each, from the config's own directory",
      config: { output: "build", headerOut: "include" },
      places: { outDir: "/lib/build", headerOutDir: "/lib/include" },
    },
    {
      name: "a header directory alone: sources beside the entry",
      config: { headerOut: "include" },
      places: { outDir: "/lib/src", headerOutDir: "/lib/include" },
    },
    {
      name: "an output file, whose directory holds the run's other files",
      config: { output: "build/firmware.c" },
      places: {
        outDir: "/lib/build",
        headerOutDir: undefined,
        entryOutput: "/lib/build/firmware.c",
      },
    },
    {
      name: "a C++ output file",
      config: { output: "build/firmware.cpp" },
      places: {
        outDir: "/lib/build",
        headerOutDir: undefined,
        entryOutput: "/lib/build/firmware.cpp",
      },
    },
    {
      name: "a directory whose name ends as no source file's does",
      config: { output: "out.cache" },
      places: { outDir: "/lib/out.cache", headerOutDir: undefined },
    },
    {
      name: "no place: beside the entry",
      config: {},
      places: { outDir: "/lib/src", headerOutDir: undefined },
    },
  ])("reads $name", ({ config, places }) => {
    expect(ProjectPlaces.of(ENTRY, library(config))).toEqual(places);
  });

  it("names the entry's directory for a project with no config", () => {
    const fs = library(null).addFile("/lib/platformio.ini", "");

    expect(ProjectPlaces.of(ENTRY, fs)).toEqual({
      outDir: "/lib/src",
      headerOutDir: undefined,
    });
  });
});
