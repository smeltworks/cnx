/**
 * How a compile check runs a compiler that ccache stands before. ccache keeps
 * no result that goes to /dev/null, and finds that out by compiling a second
 * time, so the object that nobody reads goes to a file.
 */

import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";

import TestPlace from "../runner/TestPlace";
import TranslationUnit from "../utils/TranslationUnit";

describe("a compile check", () => {
  let folder: string;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "cnx-compile-output-"));
    vi.stubEnv("PATH", `${folder}${delimiter}${process.env.PATH}`);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(folder, { recursive: true, force: true });
  });

  /** Checks one unit with a compiler that runs `script`; true if it passes */
  function check(script: string): boolean {
    const compiler = join(folder, "stand-in-gcc");
    writeFileSync(compiler, `#!/bin/sh\n${script}\n`);
    chmodSync(compiler, 0o755);
    return TranslationUnit.compile(
      join(folder, "unit.test.c"),
      folder,
      "c",
      { driverPrefix: "stand-in-", archFlags: [], cmsisCore: false },
      false,
    ).valid;
  }

  // #1553: a compile that spelled its own folders lacked the source root, so
  // a generated header that included another as <name.h> was not found
  it("searches the shared headers, the source root and the project's folders", () => {
    writeFileSync(join(folder, "cnx.config.json"), '{ "include": ["vendor"] }');
    mkdirSync(join(folder, "vendor"));

    expect(check(`printf '%s\\n' "$@" > "${folder}/arguments"`)).toBe(true);

    const given = readFileSync(join(folder, "arguments"), "utf-8").split("\n");
    expect(given.filter((_, index) => given[index - 1] === "-I")).toEqual([
      TestPlace.REPOSITORY.sharedInclude,
      folder,
      join(folder, "vendor"),
    ]);
    expect(existsSync(TestPlace.REPOSITORY.sharedInclude)).toBe(true);
  });

  it.each([
    { passes: true, status: 0 },
    { passes: false, status: 1 },
  ])(
    "writes its object to a file of its own, and removes it (passes: $passes)",
    ({ passes, status }) => {
      const notesItsObject = `for argument in "$@"; do
  [ "$option" = "-o" ] && object=$argument
  option=$argument
done
echo object > "$object"
[ -f "$object" ] && echo "$object" >> "${folder}/objects"
exit ${status}`;

      expect(check(notesItsObject)).toBe(passes);
      expect(check(notesItsObject)).toBe(passes);

      const notes = readFileSync(join(folder, "objects"), "utf-8");
      const objects = notes.trimEnd().split("\n");
      expect(objects.map((path) => dirname(path))).toEqual([
        tmpdir(),
        tmpdir(),
      ]);
      expect(new Set(objects).size).toBe(2);
      expect(objects.filter((path) => existsSync(path))).toEqual([]);
    },
  );
});
