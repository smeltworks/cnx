import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import YAML from "yaml";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

/**
 * A workflow of this repository, as the tests that hold one to a rule read it.
 * Each test names the shape it reads; where the workflows are and how one is
 * parsed is said here alone.
 */
class WorkflowFile {
  /** The parsed `.github/workflows/<fileName>` */
  static read<TWorkflow>(fileName: string): TWorkflow {
    return YAML.parse(WorkflowFile.text(fileName)) as TWorkflow;
  }

  /** The same file as it is written, comments included */
  static text(fileName: string): string {
    return readFileSync(
      join(repoRoot, ".github", "workflows", fileName),
      "utf-8",
    );
  }
}

export default WorkflowFile;
