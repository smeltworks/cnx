/**
 * #2861: the port changes nothing through a symbolic link that leads outside
 * the tree a path belongs to. On the real filesystem, since a link is what is
 * tested: `tree/` holds one link to `outside/`, and one to its own `real/`.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import NodeFileSystem from "../NodeFileSystem";

describe("NodeFileSystem and symbolic links (#2861)", () => {
  const fs = NodeFileSystem.instance;
  let base: string;
  let tree: string;
  let outside: string;

  beforeEach(() => {
    base = mkdtempSync(join(tmpdir(), "cnx-port-"));
    tree = join(base, "tree");
    outside = join(base, "outside");
    mkdirSync(join(tree, "real"), { recursive: true });
    mkdirSync(outside);
    writeFileSync(join(outside, "kept.txt"), "kept\n");
    writeFileSync(join(tree, "real", "own.txt"), "own\n");
    symlinkSync(outside, join(tree, "out"), "dir");
    symlinkSync(join(tree, "real"), join(tree, "in"), "dir");
    symlinkSync(join(outside, "kept.txt"), join(tree, "file-out"));
    symlinkSync(join(base, "nothing"), join(tree, "dangling"));
  });

  afterEach(() => {
    rmSync(base, { recursive: true, force: true });
  });

  const kept = (): string => readFileSync(join(outside, "kept.txt"), "utf-8");
  const outsideNames = (): string[] => readdirSync(outside);

  const REFUSED: { name: string; change: () => void }[] = [
    {
      name: "writeFile through a directory link",
      change: () => fs.writeFile(join(tree, "out", "new.txt"), "x", tree),
    },
    {
      name: "writeFile onto a file link",
      change: () => fs.writeFile(join(tree, "file-out"), "x", tree),
    },
    {
      name: "writeFile onto a link that names nothing",
      change: () => fs.writeFile(join(tree, "dangling"), "x", tree),
    },
    {
      name: "writeFiles through a directory link",
      change: () =>
        fs.writeFiles([
          { path: join(tree, "out", "new.txt"), content: "x", within: tree },
        ]),
    },
    {
      name: "mkdir through a directory link",
      change: () =>
        fs.mkdir(join(tree, "out", "made"), { recursive: true, within: tree }),
    },
    {
      name: "unlink through a directory link",
      change: () => fs.unlink(join(tree, "out", "kept.txt"), tree),
    },
    {
      name: "rename to a path through a directory link",
      change: () =>
        fs.rename(
          join(tree, "real", "own.txt"),
          join(tree, "out", "kept.txt"),
          tree,
        ),
    },
  ];

  it.each(REFUSED)("refuses $name", ({ change }) => {
    expect(change).toThrow("error[E0984]");

    expect(kept()).toBe("kept\n");
    expect(outsideNames()).toEqual(["kept.txt"]);
    expect(readFileSync(join(tree, "real", "own.txt"), "utf-8")).toBe("own\n");
  });

  it("removeDirectory leaves what a directory link leads to", () => {
    mkdirSync(join(outside, "held"));

    expect(() => fs.removeDirectory(join(tree, "out", "held"), tree)).toThrow(
      "error[E0984]",
    );

    expect(existsSync(join(outside, "held"))).toBe(true);
  });

  it("writeFiles writes no file when one of them is refused", () => {
    expect(() =>
      fs.writeFiles([
        { path: join(tree, "made", "first.txt"), content: "1", within: tree },
        { path: join(tree, "out", "second.txt"), content: "2", within: tree },
      ]),
    ).toThrow("error[E0984]");

    expect(existsSync(join(tree, "made"))).toBe(false);
    expect(outsideNames()).toEqual(["kept.txt"]);
  });

  describe("controls", () => {
    it("writeFiles creates each file's directory and writes it", () => {
      fs.writeFiles([
        { path: join(tree, "made", "a.txt"), content: "a", within: tree },
        { path: join(tree, "real", "b.txt"), content: "b", within: tree },
      ]);

      expect(readFileSync(join(tree, "made", "a.txt"), "utf-8")).toBe("a");
      expect(readFileSync(join(tree, "real", "b.txt"), "utf-8")).toBe("b");
    });

    it("follows a link that stays inside the tree", () => {
      fs.writeFile(join(tree, "in", "new.txt"), "x", tree);
      fs.unlink(join(tree, "in", "own.txt"), tree);

      expect(readdirSync(join(tree, "real"))).toEqual(["new.txt"]);
    });

    it("follows a link at the tree itself", () => {
      const alias = join(base, "alias");
      symlinkSync(outside, alias, "dir");

      fs.writeFile(join(alias, "new.txt"), "x", alias);

      expect(readFileSync(join(outside, "new.txt"), "utf-8")).toBe("x");
    });

    it("unlink deletes a link, and not what it names", () => {
      fs.unlink(join(tree, "file-out"), tree);

      expect(existsSync(join(tree, "file-out"))).toBe(false);
      expect(kept()).toBe("kept\n");
    });

    it("removeDirectory deletes a link, and not what it names", () => {
      fs.removeDirectory(join(tree, "out"), tree);

      expect(existsSync(join(tree, "out"))).toBe(false);
      expect(kept()).toBe("kept\n");
    });

    it("rename replaces a link, and not what it names", () => {
      fs.rename(join(tree, "real", "own.txt"), join(tree, "file-out"), tree);

      expect(readFileSync(join(tree, "file-out"), "utf-8")).toBe("own\n");
      expect(kept()).toBe("kept\n");
    });
  });
});
