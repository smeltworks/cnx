/**
 * Compilers that log each question they are asked. They are scripts, run for
 * real, so a test that counts questions counts the processes started rather
 * than the calls of a mock.
 */
import {
  chmodSync,
  existsSync,
  readFileSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

class StubCompilers {
  /** The question which directories a compiler searches */
  static readonly SEARCH_LIST = "-E -Wp,-v -";

  /** The question asked before a header whose own include is found nowhere is read */
  static readonly OPENED_PATHS = "-fno-canonical-system-headers -E -x c -";

  /** The `PATH` before any test put a stub on it */
  private static readonly machinePath = process.env.PATH ?? "";

  private readonly log: string;

  constructor(directory: string) {
    this.log = join(directory, "asked.log");
  }

  /** An executable script at `path`, last modified at `modified` seconds */
  static script(
    path: string,
    lines: readonly string[],
    modified = 1_000,
  ): void {
    writeFileSync(path, ["#!/bin/sh", ...lines, ""].join("\n"));
    chmodSync(path, 0o755);
    utimesSync(path, modified, modified);
  }

  /** A compiler that is `version` and searches `/<version>/include`, and does nothing else */
  answering(path: string, version: string, modified?: number): void {
    StubCompilers.script(
      path,
      [
        `echo "$*" >> "${this.log}"`,
        `if [ "$1" = "--version" ]; then echo "${version}"; exit 0; fi`,
        'echo "#include <...> search starts here:" >&2',
        `echo " /${version}/include" >&2`,
        'echo "End of search list." >&2',
      ],
      modified,
    );
  }

  /**
   * The machine's gcc, calling itself `version` and logging only what it is
   * asked about itself.
   *
   * It runs `gcc` with the machine's own `PATH`. On a machine whose gcc is a
   * ccache link, ccache looks for `gcc` on the `PATH` it is given, so with this
   * stub first there it would run the stub again, without end, inside a
   * synchronous spawn no test timeout can interrupt. The marker makes that a
   * failure instead.
   *
   * It fails on the question `refused`, if there is one.
   */
  aroundGcc(
    path: string,
    version: string,
    modified?: number,
    refused?: string,
  ): void {
    StubCompilers.script(
      path,
      [
        'if [ -n "$CNX_STUB_GCC" ]; then echo "the stub gcc ran itself" >&2; exit 1; fi',
        "export CNX_STUB_GCC=1",
        `case "$*" in *--version*|*-Wp,-v*|"${StubCompilers.OPENED_PATHS}") echo "$*" >> "${this.log}";; esac`,
        ...(refused === undefined
          ? []
          : [`if [ "$*" = "${refused}" ]; then exit 1; fi`]),
        `if [ "$1" = "--version" ]; then echo "${version}"; exit 0; fi`,
        `PATH="${StubCompilers.machinePath}" exec gcc "$@"`,
      ],
      modified,
    );
  }

  /** Each question asked so far, in order */
  asked(): string[] {
    return existsSync(this.log)
      ? readFileSync(this.log, "utf-8").trimEnd().split("\n")
      : [];
  }
}

export default StubCompilers;
