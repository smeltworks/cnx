import { existsSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";

import SourceModule from "../utils/SourceModule";

/**
 * Where the tests are: a root folder, and what is at a fixed path below it.
 * The runner is given one, and reads and writes nothing of the tests outside
 * it. A script that a person starts takes the one of the project that it is
 * run in (`ofProject`). A unit test makes one of a temp folder.
 */
class TestPlace {
  /** The tests of cnx itself, for code that is about no others */
  static readonly REPOSITORY = new TestPlace(SourceModule.rootDir);

  /** The tests, each a `.test.cnx` at any depth */
  readonly folder: string;
  /** The headers that any test may include */
  readonly sharedInclude: string;
  /** The tests that are each a program of their own, each with the reason */
  readonly aloneList: string;
  /** All that a run generates, in one folder for each program */
  readonly output: string;
  /** The generated files of the last run of every test (`WrittenFiles`) */
  readonly writtenList: string;

  /** @param root - cnx names a file in an error as it is seen from here */
  constructor(readonly root: string) {
    this.folder = join(root, "tests");
    this.sharedInclude = join(this.folder, "include");
    this.aloneList = join(this.folder, "alone.txt");
    this.output = join(root, ".cnx", "tests");
    this.writtenList = join(this.output, "written.txt");
  }

  /**
   * The tests of the project that a script is run in. Its root is the nearest
   * folder at or above the working folder that has a `package.json`: npm
   * starts a script there, and cnx finds the root of a project so.
   */
  static ofProject(workingFolder: string): TestPlace {
    let folder = workingFolder;
    while (!existsSync(join(folder, "package.json"))) {
      const above = dirname(folder);
      if (above === folder) {
        throw new Error(
          `There is no package.json at or above ${workingFolder}, so no project whose tests these are`,
        );
      }
      folder = above;
    }
    return new TestPlace(folder);
  }

  /** How a message names a file: its path from the root */
  nameOf(path: string): string {
    return relative(this.root, path).replaceAll("\\", "/");
  }

  /** Where a program's folder has what is generated for a path. */
  mirrorOf(folder: string, path: string): string {
    return join(folder, relative(this.root, path));
  }

  /** The `.cnx` file that a generated file of any program is of. */
  sourceOf(written: string): string {
    const [, ...below] = relative(this.output, written).split(sep);
    return join(this.root, ...below).replace(/\.\w+$/, ".cnx");
  }

  /**
   * Where a compiler finds what a generated file includes, besides the file's
   * own folder: the hand-written headers beside its `.cnx` and those that any
   * test may include, and what cnx generated beside each. A hand-written header
   * can include a generated one.
   *
   * @param folder - its program's
   * @param output - where its program's cnx wrote
   * @param source - its `.cnx`
   */
  includeFolders(folder: string, output: string, source: string): string[] {
    const beside = dirname(source);
    return [
      output,
      this.mirrorOf(folder, beside),
      beside,
      this.mirrorOf(folder, this.sharedInclude),
      this.sharedInclude,
    ];
  }
}

export default TestPlace;
