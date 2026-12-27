/**
 * Issue #1241: one transpile of a fixture, read for where its ADRs' rules fired.
 *
 * The matrix resolves a fixture's cell by walking the parse tree at a POSITION.
 * Diagnostic positions come from `.expected.error`, which is why an ADR about
 * resolution SUCCEEDING had no way in: ADR-057's fixtures assert generated C and
 * emit no diagnostic, so eleven of them occupied nothing and seventeen declared
 * cells sat `warn` with no path to green.
 *
 * Transpiling the fixture and reading `result.adrSites` supplies the missing
 * positions from the transpiler's own behavior. Occupancy stays DERIVED -- the
 * fixture still declares nothing, and a cell is credited only where the rule
 * demonstrably fired.
 *
 * #1402: the run is a files run over the fixture, as the harness's own CLI
 * transpile is (`transpileViaCli`, with the same include directory and the
 * same environment), so every
 * `.cnx` file the fixture reaches is transpiled too and a rule firing in one
 * is recorded at that file. A source run transpiled the fixture alone and read
 * its includes for symbols only, so every site carried the fixture's own path.
 */

import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import Transpiler from "../../src/cli/Transpiler";
import TestMarkers from "../TestMarkers";
import ProgramTarget from "../ProgramTarget";
import type ToolchainProbes from "../../src/cli/ToolchainProbes";
import TranspilerEnvironment from "../utils/TranspilerEnvironment";
import IncludeHops from "./IncludeHops";
import NodeFileSystem from "../../src/cnx/PARSE/1-Discover/NodeFileSystem";
import type IFixtureRun from "../types/IFixtureRun";

/** Throwaway output directory, removed after the run; the matrix cares about provenance, not files. */
function scratchDir(): string {
  return mkdtempSync(join(tmpdir(), "cnx-matrix-"));
}

/**
 * Transpile `fixturePath` and everything it includes. `probes` is the check's,
 * so each compiler is asked about itself once however many fixtures it reads.
 *
 * Returns null when the transpiler throws. A run that did not happen is not
 * evidence of anything, and inventing occupancy from it is the same error as
 * trusting a synthetic 1:0 position.
 */
async function of(
  fixturePath: string,
  includeDirs: readonly string[],
  probes: ToolchainProbes,
): Promise<IFixtureRun | null> {
  const fixture = resolve(fixturePath);
  const outDir = scratchDir();
  TranspilerEnvironment.enter();
  try {
    const source = readFileSync(fixture, "utf-8");
    const transpiler = new Transpiler(
      {
        input: fixture,
        outDir,
        includeDirs: [...includeDirs],
        target: ProgramTarget.givenTo(source),
        // #1844 review: the mode of the harness's first run of this fixture,
        // so provenance comes from a run the harness performs
        cppRequired: !TestMarkers.modesOf(source).includes("c"),
      },
      NodeFileSystem.instance,
      probes,
    );
    const result = await transpiler.transpile({ kind: "files" });
    // cnx writes a file that the fixture includes from another folder beside
    // that file's source, whatever the output folder is. No generated file
    // stays under `tests/`.
    for (const written of result.outputFiles) {
      if (!resolve(written).startsWith(outDir))
        rmSync(written, { force: true });
    }
    return {
      sites: result.adrSites ?? [],
      errors: result.errors,
      hops: IncludeHops.from(fixture, result.includes ?? new Map()),
      includesForeignHeader:
        result.includesForeignHeader?.has(fixture) ?? false,
    };
  } catch {
    return null;
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
}

class FixtureRun {
  static of = of;
}

export default FixtureRun;
