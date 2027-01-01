/**
 * #2151: the output places a project's own config names, read for a cnx file
 * of that project that another project's run generates.
 */
import { describe, expect, it } from "vitest";

import ProjectPlaces from "../ProjectPlaces";
import MockFileSystem from "./MockFileSystem";

describe("ProjectPlaces.of", () => {
  function library(config: Record<string, unknown> | null): MockFileSystem {
    const fs = new MockFileSystem().addFile("/lib/src/Lib.cnx", "");
    return config === null
      ? fs
      : fs.addFile("/lib/cnx.config.json", JSON.stringify(config));
  }

  it.each([
    {
      name: "a directory for each, from the config's own directory",
      config: { output: "build", headerOut: "include" },
      places: {
        root: "/lib",
        outDir: "/lib/build",
        headerOutDir: "/lib/include",
      },
    },
    {
      name: "a header directory alone",
      config: { headerOut: "include" },
      places: { root: "/lib", outDir: undefined, headerOutDir: "/lib/include" },
    },
    {
      name: "an output file, whose directory holds the project's other files",
      config: { output: "build/firmware.c" },
      places: { root: "/lib", outDir: "/lib/build", headerOutDir: undefined },
    },
    {
      name: "a C++ output file",
      config: { output: "build/firmware.cpp" },
      places: { root: "/lib", outDir: "/lib/build", headerOutDir: undefined },
    },
    {
      name: "a directory whose name ends as a source file's does not",
      config: { output: "out.cache" },
      places: {
        root: "/lib",
        outDir: "/lib/out.cache",
        headerOutDir: undefined,
      },
    },
    {
      name: "no place",
      config: {},
      places: { root: "/lib", outDir: undefined, headerOutDir: undefined },
    },
  ])("reads $name", ({ config, places }) => {
    expect(ProjectPlaces.of("/lib/src", library(config))).toEqual(places);
  });

  it("finds a project by another marker, which names no place", () => {
    const fs = library(null).addFile("/lib/platformio.ini", "");

    expect(ProjectPlaces.of("/lib/src", fs)).toEqual({
      root: "/lib",
      outDir: undefined,
      headerOutDir: undefined,
    });
  });

  it("finds no project where no marker is above the directory", () => {
    expect(ProjectPlaces.of("/lib/src", library(null))).toEqual({
      root: undefined,
      outDir: undefined,
      headerOutDir: undefined,
    });
  });
});
