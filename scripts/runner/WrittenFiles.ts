import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

import type IWrittenFile from "../types/IWrittenFile";
import SourceModule from "../utils/SourceModule";
import Programs from "./Programs";
import TestList from "./TestList";
import type IProgram from "./types/IProgram";

const GENERATED = /\.(?:c|h|cpp|hpp)$/;
const TEST = /\.test\.cnx$/;

/**
 * The list of what the last run of every test generated, for the checks that
 * read generated files. Many programs generate the same file. The list has
 * each once: a test's files from the program that is its home, and the files
 * of what tests include from the first program that wrote them.
 *
 * A run of some tests removes the generated files of the others, and writes
 * no list. A check that read the files of such a run would pass with most of
 * the tests unread.
 */
class WrittenFiles {
  static readonly LIST = join(Programs.OUTPUT, "written.txt");

  static record(programs: readonly IProgram[]): void {
    const listed = new Map<string, string>();
    for (const program of programs) {
      for (const written of WrittenFiles.of(program)) {
        const source = Programs.sourceOf(written);
        if (source === program.entry && !Programs.isSingle(program)) continue;
        const test = program.tests.find((one) => one.path === source);
        const isHome =
          test === undefined
            ? !TEST.test(source)
            : Programs.isHomeOf(program, test);
        const name = relative(program.folder, written);
        if (isHome && !listed.has(name)) listed.set(name, written);
      }
    }
    const lines = [...listed.values()]
      .map((written) => `${relative(SourceModule.rootDir, written)}\n`)
      .sort();
    writeFileSync(WrittenFiles.LIST, lines.join(""));
  }

  /**
   * The listed files that have one of the extensions. There are none before
   * every test has run, and a check that reads them must then fail.
   */
  static read(...extensions: readonly string[]): IWrittenFile[] {
    if (!existsSync(WrittenFiles.LIST)) return [];
    return readFileSync(WrittenFiles.LIST, "utf-8")
      .split("\n")
      .filter((line) => extensions.some((one) => line.endsWith(one)))
      .map((line) => {
        const path = join(SourceModule.rootDir, line);
        const source = Programs.sourceOf(path);
        const [name] = relative(Programs.OUTPUT, path).split(sep);
        const folder = join(Programs.OUTPUT, name);
        // Its program wrote from `tests/`, or the file is of the program's test
        const output = Programs.mirrorOf(folder, TestList.FOLDER);
        const folders = Programs.includeFolders(folder, output, source);
        return { path, source, folders };
      });
  }

  private static of(program: IProgram): string[] {
    if (!existsSync(program.output)) return [];
    return readdirSync(program.output, { recursive: true })
      .map(String)
      .filter((name) => GENERATED.test(name))
      .map((name) => join(program.output, name));
  }
}

export default WrittenFiles;
