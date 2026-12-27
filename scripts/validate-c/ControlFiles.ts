import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Writes a file into the folder of a control, and gives its path. */
type TWrite = (name: string, text: string) => string;

/**
 * The files of a control. A control gives a tool a file with a known fault, by
 * the same way as the generated files, because a tool that says nothing about
 * that file says nothing about the others either.
 */
class ControlFiles {
  /** They are there for as long as `use` takes. */
  static async during<TResult>(
    use: (write: TWrite) => Promise<TResult>,
  ): Promise<TResult> {
    const dir = mkdtempSync(join(tmpdir(), "cnx-validate-c-control-"));
    try {
      return await use((name, text) => {
        const path = join(dir, name);
        writeFileSync(path, text, "utf-8");
        return path;
      });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
}

export default ControlFiles;
