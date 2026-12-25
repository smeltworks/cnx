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
});
