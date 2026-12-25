/**
 * The real harness on a machine whose developer has Arduino libraries. cnx
 * searches them for headers, before `tests/include`, which is right for a
 * sketch and wrong for a fixture: one program compiled or failed by what its
 * developer had installed.
 */

import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";

import TestUtils from "../test-utils";
import HarnessRun from "./HarnessRun";

describe("a developer's home folder", () => {
  let home: string;
  let fixtures: string;

  const library = (header: string, text: string): void => {
    const folder = join(home, "Arduino", "libraries", "Sensors");
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, header), text);
  };

  const run = (source: string): ReturnType<typeof HarnessRun.of> => {
    writeFileSync(join(fixtures, "one.test.cnx"), source);
    return HarnessRun.of([fixtures, "--transpile-only", "--update"], {
      HOME: home,
    });
  };

  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), "cnx-developer-home-"));
    fixtures = mkdtempSync(join(tmpdir(), "cnx-developer-fixtures-"));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(home, { recursive: true, force: true });
    rmSync(fixtures, { recursive: true, force: true });
  });

  it(
    "does not take the place of a header that a fixture includes",
    () => {
      library("stdint.h", '#error "the stdint.h of a library"\n');

      const result = run(
        "// test-c-only\n#include <stdint.h>\n\nu32 main() {\n    return 0;\n}\n",
      );

      expect(result.output).toContain("Passed:  1");
      expect(result.status).toBe(0);
    },
    HarnessRun.TIME_LIMIT,
  );

  it(
    "does not lend a fixture a header",
    () => {
      library("sensors.h", "typedef struct { int id; } Sensor;\n");

      const result = run(
        "// test-c-only\n#include <sensors.h>\n\nu32 main() {\n    Sensor sensor <- {id: 0};\n    return sensor.id;\n}\n",
      );

      expect(result.output).toContain("Included header not found: <sensors.h>");
      expect(result.status).toBe(1);
    },
    HarnessRun.TIME_LIMIT,
  );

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

    const compiled = TestUtils.compileTranslationUnit(
      unit,
      fixtures,
      HarnessRun.REPO_ROOT,
      "c",
      { driverPrefix: "stand-in-", archFlags: [], cmsisCore: false },
      false,
    );

    expect(compiled.message).toContain(`error: at home in ${home}`);
  });
});
