/**
 * A place of tests in a temp folder, for the tests of the test runner: a few
 * made-up tests that the real runner, the real cnx and the real compilers
 * run, where nothing is written into the repository.
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import TestPlace from "../runner/TestPlace";
import TestRun from "../runner/TestRun";
import type ITestRunEnd from "./ITestRunEnd";

class TempPlace {
  readonly place: TestPlace;

  /**
   * @param files - their text, by their path from the root. The place also
   *   has what every place needs: the marker of a project root, which cnx
   *   names include guards from, a list of the tests that are alone, with no
   *   test in it, and the folder of the headers that any test may include.
   */
  constructor(files: Readonly<Record<string, string>>) {
    const root = mkdtempSync(join(tmpdir(), "cnx-test-place-"));
    this.place = new TestPlace(root);
    mkdirSync(this.place.sharedInclude, { recursive: true });
    this.write({ "package.json": "{}\n", "tests/alone.txt": "", ...files });
  }

  /** The absolute path of a file that is named from the root. */
  at(name: string): string {
    return join(this.place.root, name);
  }

  write(files: Readonly<Record<string, string>>): void {
    for (const [name, text] of Object.entries(files)) {
      mkdirSync(dirname(this.at(name)), { recursive: true });
      writeFileSync(this.at(name), text, "utf-8");
    }
  }

  read(name: string): string {
    return readFileSync(this.at(name), "utf-8");
  }

  has(name: string): boolean {
    return existsSync(this.at(name));
  }

  delete(...names: readonly string[]): void {
    for (const name of names) rmSync(this.at(name), { recursive: true });
  }

  /** The names of what is in a folder, sorted. */
  namesIn(folder: string): string[] {
    return readdirSync(this.at(folder)).sort();
  }

  /** Every file below a folder, sorted, each by its path from the root. */
  filesBelow(folder: string): string[] {
    return readdirSync(this.at(folder), {
      recursive: true,
      withFileTypes: true,
    })
      .filter((entry) => entry.isFile())
      .map((entry) => this.place.nameOf(join(entry.parentPath, entry.name)))
      .sort();
  }

  /**
   * One run, as `npm test` does it in the repository.
   *
   * @param args - the options, and the folders or tests by their path from
   *   the root
   */
  async run(...args: readonly string[]): Promise<ITestRunEnd> {
    const log: string[] = [];
    const errors: string[] = [];
    const code = await TestRun.run(
      this.place,
      args.map((arg) => (arg.startsWith("--") ? arg : this.at(arg))),
      { log: (line) => log.push(line), error: (line) => errors.push(line) },
    );
    return { code, log, errors };
  }

  /**
   * Writes the `.expected` files as cnx has them today, so that a test of the
   * runner states none of what cnx generates. It returns what `run` does.
   */
  update(): Promise<ITestRunEnd> {
    return this.run("--update");
  }

  remove(): void {
    rmSync(this.place.root, { recursive: true, force: true });
  }
}

export default TempPlace;
