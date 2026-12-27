/** Unit tests for FileKinds: which files a tool gets the same arguments for. */
import { describe, expect, it } from "vitest";

import FileKinds from "../validate-c/FileKinds";
import StandIns from "./StandIns";

describe("FileKinds", () => {
  it("splits files by their target and their language", () => {
    const kinds = FileKinds.split([
      StandIns.file("/a.test.c", "one"),
      StandIns.file("/a.test.cpp", "one"),
      StandIns.file("/b.test.c", "other"),
      StandIns.file("/c.test.c", "one"),
    ]);
    const named = kinds.map((kind) => [
      FileKinds.nameOf(kind[0]!),
      kind.map((file) => file.path),
    ]);
    expect(named).toEqual([
      ["C for one", ["/a.test.c", "/c.test.c"]],
      ["C++ for one", ["/a.test.cpp"]],
      ["C for other", ["/b.test.c"]],
    ]);
  });

  it("splits files by the project include folders they need", () => {
    const kinds = FileKinds.split([
      StandIns.file("/a.test.c", "one"),
      StandIns.file("/b.test.c", "one", { includeDirs: ["/vendor"] }),
      StandIns.file("/c.test.c", "one", { includeDirs: ["/vendor"] }),
    ]);
    expect(kinds.map((kind) => kind.map((file) => file.path))).toEqual([
      ["/a.test.c"],
      ["/b.test.c", "/c.test.c"],
    ]);
  });
});
