import { describe, it, expect } from "vitest";
import FolderTree from "../FolderTree";
import ReadTimes from "../ReadTimes";
import TestFileSystem from "../../../types/__testUtils__/TestFileSystem";
import type IFileSystem from "../../../types/IFileSystem";
import type IRememberedFolder from "../types/IRememberedFolder";

/** A failed call into the system, as Node reports one: with its code */
function failed(code: string, message: string): Error {
  return Object.assign(new Error(`${code}: ${message}`), { code });
}

/** A tree of folders a test can change, which records each folder listed */
class Tree {
  /** Every folder `readdir` was asked for, in order */
  readonly listed: string[] = [];
  private readonly folders = new Map<
    string,
    { names: string[]; time: number; changed: number; fails: string | null }
  >();
  private readonly links = new Map<string, string>();

  /**
   * A folder with these entries, last written at `time`. `changed` is when
   * the system last saw it change, which no program can set back.
   */
  folder(path: string, names: string[], time = 1000, changed = time): this {
    this.folders.set(path, { names, time, changed, fails: null });
    return this;
  }

  /** A folder whose listing fails with this system code */
  failing(path: string, code: string): this {
    this.folders.set(path, {
      names: [],
      time: 1000,
      changed: 1000,
      fails: code,
    });
    return this;
  }

  /** `path` is a link to the folder `target` */
  link(path: string, target: string): this {
    this.links.set(path, target);
    return this;
  }

  remove(path: string): this {
    this.folders.delete(path);
    return this;
  }

  get fs(): IFileSystem {
    return TestFileSystem.with({
      readdir: (path) => {
        const folder = this.at(path);
        if (folder.fails !== null) {
          throw failed(folder.fails, `scandir '${path}'`);
        }
        this.listed.push(path);
        return [...folder.names];
      },
      isDirectory: (path) => this.folders.has(this.real(path)),
      stat: (path) => {
        const { time, changed } = this.at(path);
        return { mtimeMs: time, ctimeMs: changed };
      },
      realpath: (path) => {
        this.at(path);
        return this.real(path);
      },
    });
  }

  private at(path: string): {
    names: string[];
    time: number;
    changed: number;
    fails: string | null;
  } {
    const folder = this.folders.get(this.real(path));
    if (folder === undefined) {
      throw failed("ENOENT", `no such file or directory '${path}'`);
    }
    return folder;
  }

  /** `path` with each link in it followed */
  private real(path: string): string {
    let current = path;
    for (let followed = 0; followed < 40; followed += 1) {
      const link = [...this.links.keys()].find(
        (from) => current === from || current.startsWith(`${from}/`),
      );
      if (link === undefined) return current;
      current = `${this.links.get(link)}${current.slice(link.length)}`;
    }
    throw failed("ELOOP", `too many symbolic links '${path}'`);
  }
}

/** Long enough after a folder's time that its listing is trusted */
const LATER = 1000 + ReadTimes.TIMESTAMP_STEP_MS;

/** A walk that wants every file */
const every = (): boolean => true;

describe("FolderTree.below", () => {
  it("keeps of a folder's files the ones the walk wants", () => {
    const tree = new Tree()
      .folder("/w", ["main.cnx", "lib", "notes.txt"])
      .folder("/w/lib", ["motor.cnx", "motor.h"]);

    const walk = FolderTree.below("/w", tree.fs, (path) =>
      path.endsWith(".cnx"),
    );

    expect(walk.folders).toEqual([
      { folder: "/w", files: ["/w/main.cnx"] },
      { folder: "/w/lib", files: ["/w/lib/motor.cnx"] },
    ]);
  });

  it("lists a folder before the folders below it, each with its files", () => {
    const tree = new Tree()
      .folder("/w", ["main.cnx", "lib", "notes.txt"])
      .folder("/w/lib", ["motor.cnx", "deep"])
      .folder("/w/lib/deep", []);

    expect(FolderTree.below("/w", tree.fs, every)).toEqual({
      folders: [
        { folder: "/w", files: ["/w/main.cnx", "/w/notes.txt"] },
        { folder: "/w/lib", files: ["/w/lib/motor.cnx"] },
        { folder: "/w/lib/deep", files: [] },
      ],
      passedOver: [],
    });
  });

  it("walks a folder once, though a link in it leads back to it", () => {
    // One link, so a walk that follows it ends at the depth the system
    // allows and fails here, where two would have it run without end
    const tree = new Tree()
      .folder("/w", ["main.cnx", "again"])
      .link("/w/again", "/w");

    expect(FolderTree.below("/w", tree.fs, every).folders).toEqual([
      { folder: "/w", files: ["/w/main.cnx"] },
    ]);
  });

  it("passes over a folder it may not list, says so, and walks the rest", () => {
    const tree = new Tree()
      .folder("/w", ["private", "lib"])
      .failing("/w/private", "EACCES")
      .folder("/w/lib", ["motor.cnx"]);

    expect(FolderTree.below("/w", tree.fs, every)).toEqual({
      folders: [
        { folder: "/w", files: [] },
        { folder: "/w/lib", files: ["/w/lib/motor.cnx"] },
      ],
      passedOver: [
        { folder: "/w/private", reason: "EACCES: scandir '/w/private'" },
      ],
    });
  });

  it("does not pass over a folder whose listing fails another way", () => {
    const tree = new Tree()
      .folder("/w", ["many", "lib"])
      .failing("/w/many", "EMFILE")
      .folder("/w/lib", ["motor.cnx"]);

    expect(() => FolderTree.below("/w", tree.fs, every)).toThrow(
      "EMFILE: scandir '/w/many'",
    );
  });

  it("passes over a folder that went after its parent was listed", () => {
    const tree = new Tree()
      .folder("/w", ["gone", "lib"])
      .folder("/w/gone", [])
      .folder("/w/lib", ["motor.cnx"]);
    const fs = tree.fs;
    const listing = fs.readdir.bind(fs);
    // The parent is listed, and then the folder is removed
    fs.readdir = (path) => {
      const names = listing(path);
      if (path === "/w") tree.remove("/w/gone");
      return names;
    };
    // It was a folder when its parent's entries were sorted
    fs.isDirectory = (path) => path === "/w/gone" || path === "/w/lib";

    expect(FolderTree.below("/w", fs, every)).toEqual({
      folders: [
        { folder: "/w", files: [] },
        { folder: "/w/lib", files: ["/w/lib/motor.cnx"] },
      ],
      passedOver: [
        {
          folder: "/w/gone",
          reason: "ENOENT: no such file or directory '/w/gone'",
        },
      ],
    });
  });

  describe("with what an earlier walk read", () => {
    it("does not list a folder again while its times hold", () => {
      const tree = new Tree()
        .folder("/w", ["main.cnx", "lib"])
        .folder("/w/lib", ["motor.cnx"]);
      const remembered = new Map<string, IRememberedFolder>();
      const first = FolderTree.below("/w", tree.fs, every, remembered, LATER);
      tree.listed.length = 0;

      const second = FolderTree.below(
        "/w",
        tree.fs,
        every,
        remembered,
        LATER + 1,
      );

      expect(second).toEqual(first);
      expect(tree.listed).toEqual([]);
    });

    it("lists a folder again when its times changed, and only that one", () => {
      const tree = new Tree()
        .folder("/w", ["main.cnx", "lib"])
        .folder("/w/lib", ["motor.cnx"]);
      const remembered = new Map<string, IRememberedFolder>();
      FolderTree.below("/w", tree.fs, every, remembered, LATER);
      tree.listed.length = 0;
      tree.folder("/w/lib", ["motor.cnx", "drive.cnx"], 5000);

      const second = FolderTree.below("/w", tree.fs, every, remembered, 9000);

      expect(second.folders).toEqual([
        { folder: "/w", files: ["/w/main.cnx"] },
        { folder: "/w/lib", files: ["/w/lib/motor.cnx", "/w/lib/drive.cnx"] },
      ]);
      expect(tree.listed).toEqual(["/w/lib"]);
    });

    it("lists a folder again when only its written time moved", () => {
      const tree = new Tree().folder("/w", ["main.cnx"], 1000, 1000);
      const remembered = new Map<string, IRememberedFolder>();
      FolderTree.below("/w", tree.fs, every, remembered, LATER);
      tree.folder("/w", ["other.cnx"], 5000, 1000);

      const second = FolderTree.below("/w", tree.fs, every, remembered, 9000);

      expect(second.folders).toEqual([
        { folder: "/w", files: ["/w/other.cnx"] },
      ]);
    });

    it("lists a folder again when its written time was set back and only its changed time moved", () => {
      const tree = new Tree().folder("/w", ["main.cnx"], 1000, 1000);
      const remembered = new Map<string, IRememberedFolder>();
      FolderTree.below("/w", tree.fs, every, remembered, LATER);
      tree.folder("/w", ["other.cnx"], 1000, 5000);

      const second = FolderTree.below("/w", tree.fs, every, remembered, 9000);

      expect(second.folders).toEqual([
        { folder: "/w", files: ["/w/other.cnx"] },
      ]);
    });

    it("lists again a folder it listed sooner than a timestamp step after the folder changed", () => {
      // Listed 500 ms after it changed: a second change in the same step
      // would show the same times, so the listing is not trusted
      const tree = new Tree().folder("/w", ["main.cnx"], 1000);
      const remembered = new Map<string, IRememberedFolder>();
      FolderTree.below("/w", tree.fs, every, remembered, 1500);
      tree.listed.length = 0;
      tree.folder("/w", ["main.cnx", "late.cnx"], 1000);

      const second = FolderTree.below("/w", tree.fs, every, remembered, LATER);

      expect(second.folders).toEqual([
        { folder: "/w", files: ["/w/main.cnx", "/w/late.cnx"] },
      ]);
      // And that listing, made a step after the change, is trusted
      tree.listed.length = 0;
      FolderTree.below("/w", tree.fs, every, remembered, LATER + 1);
      expect(tree.listed).toEqual([]);
    });

    it("forgets a folder the walk no longer reaches", () => {
      const tree = new Tree()
        .folder("/w", ["old", "lib"])
        .folder("/w/old", [])
        .folder("/w/lib", []);
      const remembered = new Map<string, IRememberedFolder>();
      FolderTree.below("/w", tree.fs, every, remembered, LATER);
      expect([...remembered.keys()]).toEqual(["/w", "/w/old", "/w/lib"]);
      tree.remove("/w/old").folder("/w", ["lib"], 5000);

      FolderTree.below("/w", tree.fs, every, remembered, 9000);

      expect([...remembered.keys()]).toEqual(["/w", "/w/lib"]);
    });

    it("forgets a folder that went while its parent's times held", () => {
      const tree = new Tree().folder("/w", ["lib"]).folder("/w/lib", []);
      const remembered = new Map<string, IRememberedFolder>();
      FolderTree.below("/w", tree.fs, every, remembered, LATER);
      // A link's end can go without the folder that holds the link changing
      tree.remove("/w/lib");

      const second = FolderTree.below(
        "/w",
        tree.fs,
        every,
        remembered,
        LATER + 1,
      );

      expect(second.folders).toEqual([{ folder: "/w", files: [] }]);
      expect(second.passedOver.map((unread) => unread.folder)).toEqual([
        "/w/lib",
      ]);
      expect([...remembered.keys()]).toEqual(["/w"]);
    });

    it("keeps what it read of a folder reached a second way, and does not list it again", () => {
      const tree = new Tree()
        .folder("/w", ["lib", "alias"])
        .folder("/w/lib", ["motor.cnx"])
        .link("/w/alias", "/w/lib");
      const remembered = new Map<string, IRememberedFolder>();
      FolderTree.below("/w", tree.fs, every, remembered, LATER);
      tree.listed.length = 0;

      const second = FolderTree.below(
        "/w",
        tree.fs,
        every,
        remembered,
        LATER + 1,
      );

      expect(second.folders).toEqual([
        { folder: "/w", files: [] },
        { folder: "/w/lib", files: ["/w/lib/motor.cnx"] },
      ]);
      expect(tree.listed).toEqual([]);
    });
  });
});
