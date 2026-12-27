/**
 * A compile runs in the developer's own home folder. A launch of cnx gets
 * another one, so that it does not search the developer's Arduino libraries
 * for a test's headers (`transpiler-environment.test.ts`). A compiler keeps
 * the real one, for ccache has its cache and settings there.
 */

import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";

import TranslationUnit from "../utils/TranslationUnit";

describe("a developer's home folder", () => {
  let home: string;
  let fixtures: string;

  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), "cnx-developer-home-"));
    fixtures = mkdtempSync(join(tmpdir(), "cnx-developer-fixtures-"));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(home, { recursive: true, force: true });
    rmSync(fixtures, { recursive: true, force: true });
  });

  it("stays that of a compile, for ccache has its cache and settings there", () => {
    const unit = join(fixtures, "unit.c");
    const compiler = join(fixtures, "stand-in-gcc");
    writeFileSync(unit, "");
    writeFileSync(
      compiler,
      '#!/bin/sh\necho "unit.c:1:1: error: at home in $HOME" >&2\nexit 1\n',
    );
    chmodSync(compiler, 0o755);
    vi.stubEnv("PATH", `${fixtures}${delimiter}${process.env.PATH}`);
    vi.stubEnv("HOME", home);

    const compiled = TranslationUnit.compile(
      unit,
      fixtures,
      "c",
      { driverPrefix: "stand-in-", archFlags: [], cmsisCore: false },
      false,
    );

    expect(compiled.message).toContain(`error: at home in ${home}`);
  });
});
