import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import YAML from "yaml";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const workflows = join(repoRoot, ".github", "workflows");

/**
 * A workflow of this repository, as the tests that hold one to a rule read it.
 * Each test names the shape it reads. Where the workflows are and how one is
 * parsed is said here for every test; `scripts/gate-roster.ts`, which is no
 * test, reads `pr-checks.yml` for itself.
 */
class WorkflowFile {
  /** The parsed `.github/workflows/<fileName>` */
  static read<TWorkflow>(fileName: string): TWorkflow {
    return YAML.parse(WorkflowFile.text(fileName)) as TWorkflow;
  }

  /** The same file as it is written, comments included */
  static text(fileName: string): string {
    return readFileSync(join(workflows, fileName), "utf-8");
  }

  /** The file name of every workflow, in order */
  static names(): string[] {
    return readdirSync(workflows)
      .filter((name) => /\.ya?ml$/.test(name))
      .sort((left, right) => left.localeCompare(right));
  }
}

export default WorkflowFile;
